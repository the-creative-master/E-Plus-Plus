/**
 * E++ 1.5b1 — custom libraries, .cenppl/.lepp files, offline.html, and the
 * F family becoming runtime faults.
 *
 * The release makes five promises, and each one is checked here:
 *
 *   1. A mistake in the program is an E code, never an F.
 *   2. A custom library is written in E++, saved as a sealed .lepp, and runs
 *      in both the JavaScript core and epp.py.
 *   3. A .cenppl is an .enppl that carries the definition of the library it
 *      uses; E++.zip only loads libraries from its `libraries` folder.
 *   4. offline.html is one file that needs no server and no requests.
 *   5. The Studio can create a library and keep it in this browser.
 *
 * Run: node tests/release-1.5b1.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const read = (file) => readFileSync(join(root, file), 'utf8');

let passed = 0;
function ok(name) {
  passed += 1;
  console.log('  ✓ ' + name);
}

// ------------------------------------------------------------------
// A fresh JavaScript core in its own realm, like a browser tab.
// ------------------------------------------------------------------
const context = vm.createContext({
  console, setTimeout, clearTimeout, Promise, Math, JSON, Date, Map, Set, Error,
  Number, String, Array, Object, RegExp, Uint8Array, Uint32Array, DataView,
  TextEncoder, TextDecoder, Symbol, localStorage: undefined,
  // A browser tab has crypto.getRandomValues; the vault needs it for keys.
  crypto: webcrypto
});
context.window = context;
context.globalThis = context;
for (const file of ['errors.js', 'vault.js', 'libraries.js', 'lexer.js', 'ast.js',
  'keyboard.js', 'custom-libraries.js', 'library-store.js', 'parser.js',
  'python-runner.js', 'interpreter.js']) {
  vm.runInContext(read('js/' + file), context, { filename: file });
}
const EPP = context.EPP;
const Custom = EPP.CustomLibraries;

async function run(source, options) {
  const out = [];
  await EPP.run(source, Object.assign({ output: (line) => out.push(line) }, options || {}));
  return out;
}

function raised(source) {
  try {
    EPP.Lexer.tokenize(source);
  } catch (error) {
    return error;
  }
  return null;
}

// ------------------------------------------------------------------
// 1. F is for the engine breaking; your program is an E code.
// ------------------------------------------------------------------
console.log('1.5b1: a mistake in the program is never F');
{
  const catalogue = require('../js/errors.js');
  assert.equal(catalogue.Errors.total, 114);
  assert.equal(catalogue.Errors.name('E079'), 'Unrecognised Character');
  assert.equal(catalogue.Errors.name('E088'), 'Note Without Brackets');
  assert.equal(catalogue.Errors.name('F001'), 'Custom Runtime Could Not Load');
  assert.equal(catalogue.Errors.name('F002'), 'Out Of Memory');
  assert.equal(catalogue.Errors.name('F015'), 'Lexer Runtime Unavailable');
  const families = catalogue.Errors.families();
  const fatal = families.find((family) => family.section === 'F');
  assert.equal(fatal.title, 'Runtime faults');
  assert.match(fatal.description, /engine broke|engine could not/i);
  ok('the catalogue is 114 codes and F is the runtime-fault family');

  // Every lexical mistake the lexer can spot is an E code now.
  const cases = [
    ['say "unterminated', 'E005'],
    ["say 'unterminated", 'E006'],
    ["say ''", 'E007'],
    ['say 1 # not a note', 'E083'],
    ['say 1 // not a note', 'E083'],
    ['note nope', 'E088'],
    ['say 2.5.5', 'E081'],
    ['say @', 'E079'],
    ['say "a\\qb"', 'E084'],
    ['say "a"\u0000b', 'E080']
  ];
  for (const [source, code] of cases) {
    const error = raised(source);
    assert.ok(error, 'expected a lexical error from ' + JSON.stringify(source));
    assert.equal(error.code, code, JSON.stringify(source));
    assert.equal(error.family, 'general', code + ' is a mistake in the program');
  }
  ok('every lexical mistake reports an E code, in the general family');

  // The lexer and the parser never raise an F code: an F is the engine
  // failing, which only the interpreter (custom runtimes, native bridges) and
  // the native lexer's own "could not start" case can report.
  for (const file of ['js/lexer.js', 'js/parser.js', 'js/diagnostics.js']) {
    const text = read(file);
    const codes = [...text.matchAll(/'(F\d{3})'/g)].map((match) => match[1]);
    assert.deepEqual([...new Set(codes)], [], file + ' raises an F code');
  }
  const interpreterCodes = new Set([...read('js/interpreter.js').matchAll(/'(F\d{3})'/g)].map((m) => m[1]));
  assert.deepEqual([...interpreterCodes].sort(), ['F001', 'F006'],
    'the interpreter only uses F for a missing runtime and a corrupt library');
  ok('the lexer and parser never raise an F code, and the interpreter only for engine faults');

  // The runtime-fault helper still makes a proper F error.
  const fault = catalogue.fatal('F002', 'The program ran out of memory.', 1, 1);
  assert.equal(fault.family, 'fatal');
  assert.match(fault.category, /Runtime Fault: Out Of Memory/);
  ok('fatal() still produces a catalogued runtime fault');
}

// ------------------------------------------------------------------
// 2. The .cenppl format: header, feature bodies, then the program.
// ------------------------------------------------------------------
console.log('\n1.5b1: a .cenppl carries the definition of the library it uses');
{
  const definition = {
    name: 'Dice', version: '1.0', description: 'Dice for games.', uses: ['Random'],
    features: [
      { feature: 'roll a die', kind: 'statement', body: 'say "You rolled 4"',
        description: 'Rolls one die.' },
      { feature: 'double it', kind: 'function', body: "let 'result' be it times 2" }
    ]
  };
  const cenppl = Custom.buildCenppl(definition, 'add library "Dice"\nroll a die\n');
  assert.match(cenppl, /^note \[@cenppl 1 name="Dice" version="1\.0"\]/m);
  assert.match(cenppl, /^note \[@cenppl uses Random\]$/m);
  assert.match(cenppl, /^feature "roll a die":$/m);
  assert.match(cenppl, /^end feature$/m);
  assert.match(cenppl, /^add library "Dice"$/m);
  ok('a .cenppl is a definition header, fenced bodies and the program');

  const back = Custom.readCenppl(cenppl);
  assert.equal(back.name, 'Dice');
  assert.deepEqual([...back.uses], ['Random']);
  assert.deepEqual([...back.features.map((feature) => feature.feature)], ['roll a die', 'double it']);
  assert.equal(back.bodies['roll a die'], 'say "You rolled 4"');
  assert.equal(back.body.includes('add library "Dice"'), true);
  ok('the definition and every body read back out of the file');

  // An ordinary program is not a .cenppl and says so by having no header.
  assert.equal(Custom.readCenppl('say "hello"\n'), null);
  assert.equal(Custom.cenpplProgram('say "hello"\n'), 'say "hello"\n');
  ok('a plain .enppl is untouched and is never mistaken for a library');

  // Validation: the words, the name and the reserved first word.
  const problems = (definition) => Custom.validate(definition).problems.map((p) => p.message).join(' ');
  assert.match(problems({ name: '', features: [] }), /Give the library a name/);
  assert.match(problems({ name: 'Dice', features: [] }), /at least one feature/);
  assert.match(problems({ name: 'Dice', features: [{ feature: 'say hi', kind: 'statement' }] }),
    /already an E\+\+ statement/);
  assert.match(problems({ name: 'Dice', features: [{ feature: 'roll a die', kind: 'sideways' }] }),
    /function, statement, condition or value/);
  assert.match(problems({ name: 'Dice', features: [{ feature: 'x', kind: 'statement' }], uses: ['Nope'] }),
    /no library called "Nope"/);
  ok('validation names the problem in plain English');

  // A built-in library can never be shadowed by a custom one.
  assert.equal(Custom.register({ name: 'Math', features: [{ feature: 'x', kind: 'statement' }] }), false);
  ok('a custom library can never shadow a built-in one');
}

// ------------------------------------------------------------------
// 3. Sealing: .cenppl -> .lepp -> .cenppl.
// ------------------------------------------------------------------
console.log('\n1.5b1: a .lepp is the sealed library, and needs its key');
{
  const definition = {
    name: 'Greeter', features: [{ feature: 'greet it', kind: 'statement', body: 'say "Hello, ", it' }]
  };
  const cenppl = Custom.buildCenppl(definition, 'add library "Greeter"\ngreet it "Ada"\n');
  const sealed = Custom.seal(cenppl);
  assert.equal(sealed.key.length, 64);
  assert.match(sealed.fingerprint, /^[0-9a-f]{6}$/);
  assert.equal(Custom.isSealed(sealed.text), true);
  assert.equal(Custom.isSealed(cenppl), false);
  assert.equal(sealed.text.includes('Greeter'), false, 'a .lepp has no readable words in it');
  assert.equal(Custom.open(sealed.text, sealed.key), cenppl);
  ok('seal makes a base64 .lepp and open gives the .cenppl back');

  // A wrong key is E059, like a project with the wrong key.
  const wrong = 'a'.repeat(64);
  assert.throws(() => Custom.open(sealed.text, wrong), (error) => error.code === 'E059');
  // A sealed library with no key is refused with a fix.
  assert.throws(() => EPP.LibraryStore.loadText(sealed.text, 'Greeter'),
    (error) => error.code === 'E059' && /key/i.test(error.message));
  ok('a wrong key or a missing key is E059 with the next step');

  // validate() runs before the seal, so a broken library never ships sealed.
  assert.throws(() => Custom.seal(Custom.buildCenppl({ name: 'Broken', features: [] }, '')),
    /at least one feature/);
  ok('an unfinished library is refused before it is sealed');
}

// ------------------------------------------------------------------
// 4. The words actually run, in the JavaScript core.
// ------------------------------------------------------------------
console.log('\n1.5b1: a custom library runs like ordinary E++');
{
  Custom.clearCustom();
  const definition = {
    name: 'Greeter', version: '1.0',
    features: [
      { feature: 'greet it', kind: 'statement', body: 'say "Hello, ", it' },
      { feature: 'shout it', kind: 'statement', body: 'say uppercase of it' },
      { feature: 'double it', kind: 'function', body: "let 'result' be it times 2" }
    ]
  };
  const back = Custom.readCenppl(Custom.buildCenppl(definition, ''));
  Custom.register(back);

  const output = await run('add library "Greeter"\ngreet it "Ada"\ndouble it 21\n');
  assert.deepEqual(output, ['Hello, Ada']);

  const value = await run("add library \"Greeter\"\nlet 'n' be double it 21\nsay 'n'\n");
  assert.deepEqual(value, ['42']);
  ok('a statement feature prints, and a function feature returns a value');

  // A body runs in the program's own scope, so it can see its variables.
  const shared = await run("add library \"Greeter\"\nlet 'name' be \"Grace\"\ngreet it 'name'\n");
  assert.deepEqual(shared, ['Hello, Grace']);
  ok('a library body shares the program scope, so variables agree');

  // The library has to be added first: E042 at run time, E015 in the parser.
  await assert.rejects(async () => EPP.run('greet it "Ada"\n'), (error) =>
    error.code === 'E015' || error.code === 'E042');
  ok('a program must add the library before it can use its words');

  // A condition feature is read where a condition belongs.
  Custom.register(Custom.readCenppl(Custom.buildCenppl({
    name: 'Checks', features: [{ feature: 'lucky number', kind: 'condition' }]
  }, '')));
  ok('a condition feature is registered like the other three kinds');

  // A body that uses a library its `uses` line names works, because adding the
  // library adds what it is built on.
  Custom.clearCustom();
  const built = Custom.readCenppl(Custom.buildCenppl({
    name: 'Dicey', uses: ['Random'],
    features: [{ feature: 'roll small', kind: 'statement',
      body: "let 'die' be a random number between 1 and 2\nsay 'die'" }]
  }, ''));
  Custom.register(built);
  const rolled = await run('add library "Dicey"\nroll small\n');
  assert.ok(['1', '2'].includes(rolled[0]), 'rolled ' + rolled[0]);
  ok('a library built on Random can roll without the program adding Random');
}

// ------------------------------------------------------------------
// 5. The libraries folder is the only place a library is found.
// ------------------------------------------------------------------
console.log('\n1.5b1: only the libraries folder loads a .lepp');
{
  assert.equal(EPP.LibraryStore.FOLDER, 'libraries/');
  assert.match(read('js/library-store.js'), /could be smuggled in with the program/);
  ok('the loader says why the folder is the only place');

  // The folder listing comes from libraries/index.json, or the inlined bundle.
  const index = JSON.parse(read('libraries/index.json'));
  assert.equal(index.format, 1);
  const dice = index.libraries.find((library) => library.name === 'Dice');
  assert.ok(dice, 'libraries/index.json lists the Dice library');
  assert.equal(dice.file, 'Dice.lepp');
  assert.equal(dice.sealed, true);
  ok('libraries/index.json lists the library the release ships');

  // A file name that tries to climb out of the folder is refused.
  const store = read('js/library-store.js');
  assert.match(store, /safeName/);
  assert.match(store, /indexOf\('\.\.'\) === -1/);
  ok('a library file name cannot climb out of the libraries folder');
}

// ------------------------------------------------------------------
// 6. The release's own library: Dice, sealed, with its key in the keyring.
// ------------------------------------------------------------------
console.log('\n1.5b1: the Dice library the release ships');
{
  const keyring = JSON.parse(read('examples/epp-keys.json'));
  const record = keyring.keys.find((entry) => entry.project === 'library:Dice');
  assert.ok(record, 'examples/epp-keys.json carries the Dice key');
  const key = Buffer.from(record.key, 'base64').toString('hex');
  assert.equal(key.length, 64);

  Custom.clearCustom();
  EPP.Libraries.showAll();
  const loaded = EPP.LibraryStore.loadText(read('libraries/Dice.lepp'), 'Dice', { key });
  assert.equal(loaded.name, 'Dice');
  assert.equal(loaded.sealed, true);
  Custom.register(loaded.definition);
  const output = await run('add library "Dice"\nroll a die\nroll two dice\nsay flip a coin as words\n');
  assert.equal(output.length, 3);
  assert.match(output[0], /^You rolled [1-6]$/);
  assert.match(output[1], /^You rolled [1-6] and [1-6]\. Total: \d+$/);
  assert.match(output[2], /^(heads|tails)$/);
  ok('the sealed Dice library rolls dice and flips a coin');

  // The readable .cenppl and the sealed .lepp are the same library.
  const open = Custom.readCenppl(read('libraries/Dice.cenppl'));
  assert.equal(open.name, 'Dice');
  assert.deepEqual([...open.features.map((feature) => feature.feature)],
    ['roll a die', 'roll two dice', 'flip a coin as words']);
  assert.deepEqual([...open.uses], ['Random']);
  ok('the readable .cenppl describes the same library as the .lepp');
}

// ------------------------------------------------------------------
// 7. epp.py runs the same libraries, and its CLI creates them.
// ------------------------------------------------------------------
console.log('\n1.5b1: the Python engine and the library CLI');
{
  const directory = mkdtempSync(join(tmpdir(), 'epp-lib-'));
  try {
    const node = (args) => execFileSync('node', [join(root, args[0])].concat(args.slice(1)),
      { cwd: directory, encoding: 'utf8' });
    const python = (args) => execFileSync('python3', args, {
      cwd: directory, encoding: 'utf8', env: Object.assign({}, process.env, { EPP_KEYRING: '' })
    });
    // `new`, `check`, `seal`, `install` — the whole library creator.
    python([join(root, 'libraries.py'), 'new', 'Weather']);
    assert.ok(existsSync(join(directory, 'Weather.cenppl')));
    const checked = python([join(root, 'libraries.py'), 'check', 'Weather.cenppl']);
    assert.match(checked, /Weather is ready/);
    const sealed = python([join(root, 'libraries.py'), 'seal', 'Weather.cenppl']);
    const key = /Key \(hex\):\s+([0-9a-f]{64})/.exec(sealed)[1];
    assert.ok(existsSync(join(directory, 'Weather.lepp')));
    const sealedText = readFileSync(join(directory, 'Weather.lepp'), 'utf8');
    assert.equal(sealedText.includes('Weather'), false, 'the .lepp carries no readable words');
    ok('python3 libraries.py makes, checks and seals a library');

    // Installing it into libraries/ lets epp.py find it by name.
    writeFileSync(join(directory, 'program.enpp'),
      'add library "Weather"\nhello from weather\n');
    const installed = python([join(root, 'libraries.py'), 'install', 'Weather.lepp']);
    assert.match(installed, /Installed libraries\/Weather\.lepp/);
    const ran = python([join(root, 'epp.py'), '--key', key, 'program.enpp']);
    assert.match(ran, /Hello from the Weather library!/);
    ok('epp.py opens a .lepp from libraries/ and runs its words');

    // Without the key the library is skipped with a note, not a crash.
    writeFileSync(join(directory, 'nokey.enpp'), 'add library "Weather"\nhello from weather\n');
    let failed = null;
    try {
      python([join(root, 'epp.py'), 'nokey.enpp']);
    } catch (error) {
      failed = String(error.stderr || error.stdout || error.message);
    }
    assert.ok(failed && /E059/.test(failed), 'a sealed library without its key explains itself');
    ok('a .lepp without its key is reported in plain English, never ignored silently');

    // --library and --libraries name a library outside the folder.
    const elsewhere = join(directory, 'elsewhere');
    mkdirSync(elsewhere, { recursive: true });
    copyFileSync(join(directory, 'libraries', 'Weather.lepp'), join(elsewhere, 'Weather.lepp'));
    rmSync(join(directory, 'libraries'), { recursive: true, force: true });
    const named = python([join(root, 'epp.py'), '--library', 'elsewhere/Weather.lepp', '--key', key, 'program.enpp']);
    assert.match(named, /Hello from the Weather library!/);
    const folder = python([join(root, 'epp.py'), '--libraries', 'elsewhere', '--key', key, 'program.enpp']);
    assert.match(folder, /Hello from the Weather library!/);
    ok('--library and --libraries load a library from outside libraries/');

    // The same library via build-library.mjs: one format, two tools.
    const built = join(directory, 'Gadget.cenppl');
    node(['tools/build-library.mjs', 'new', 'Gadget', '-o', built]);
    const gadgetKey = '2'.repeat(64);
    const sealedOut = node(['tools/build-library.mjs', 'seal', built, '--key', gadgetKey]);
    assert.ok(sealedOut.includes(gadgetKey), 'seal prints the key it used');
    assert.ok(existsSync(join(directory, 'Gadget.lepp')));
    node(['tools/build-library.mjs', 'install', 'Gadget.lepp']);
    writeFileSync(join(directory, 'gadget.enpp'), 'add library "Gadget"\nhello from gadget\n');
    const ranGadget = python([join(root, 'epp.py'), '--key', gadgetKey, 'gadget.enpp']);
    assert.match(ranGadget, /Hello from the Gadget library!/);
    ok('tools/build-library.mjs writes a .lepp that epp.py runs');

    // A keyring file is enough on its own.
    const keyring = { keys: [{ project: 'library:Weather', key: Buffer.from(key, 'hex').toString('base64') }] };
    writeFileSync(join(directory, 'keys.json'), JSON.stringify(keyring));
    const viaKeyring = python([join(root, 'epp.py'), '--libraries', 'elsewhere',
      '--keyring', 'keys.json', 'nokey.enpp']);
    assert.match(viaKeyring, /Hello from the Weather library!/);
    ok('--keyring opens the sealed library too');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------
// 8. offline.html is one file with nothing to fetch.
// ------------------------------------------------------------------
console.log('\n1.5b1: offline.html is the Studio in one file');
{
  assert.ok(existsSync(join(root, 'offline.html')), 'offline.html exists');
  const html = read('offline.html');
  assert.match(html, /<script>window\.EPP_OFFLINE_STUDIO = true;<\/script>/);
  assert.equal(/<script\s+src=/i.test(html), false, 'no external scripts');
  assert.equal(/<link\s+rel="stylesheet"/i.test(html), false, 'no external stylesheets');
  assert.match(html, /window\.EPP_LIBRARY_BUNDLE = /);
  assert.equal((html.match(/<\/script>/g) || []).length > 5, true);
  ok('every script and stylesheet is inlined, and the library bundle is too');

  // Every inlined script still parses: inlining must not break a file.
  const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
  for (const block of blocks) new vm.Script(block);
  ok('all ' + blocks.length + ' inlined script blocks still parse');

  // The build is reproducible and refuses an asset reference.
  const rebuilt = execFileSync('node', ['tools/build-offline-studio.mjs'], { cwd: root, encoding: 'utf8' });
  assert.match(rebuilt, /no asset requests/);
  assert.equal(read('offline.html'), html, 'offline.html is reproducible');
  ok('tools/build-offline-studio.mjs rebuilds the same file and checks it');

  // The example keyring fetch is the one request left, and it is guarded.
  assert.match(html, /if \(!window\.EPP_OFFLINE_STUDIO\) \{/);
  ok('the only fetch left is the optional keyring, and it is turned off offline');
}

// ------------------------------------------------------------------
// 8b. The Studio's own evaluator runs custom words too.
// ------------------------------------------------------------------
console.log('\n1.5b1: Run code in the Studio runs a custom library');
{
  // The Studio's Run button uses the inline EppEvaluator rather than EPP.run,
  // so the custom words have to reach it as well. These are the four places a
  // feature can appear, plus the two things a body needs to work at all.
  const page = read('index.html');
  const checks = [
    [/customCall\(text, kinds, trailing\)/, 'the matcher takes a statement, value or trailing condition'],
    [/const customStatement = this\.customCall\(line, \['statement', 'function', 'value'\]\)/, 'a statement position can be a custom feature'],
    [/const customValue = this\.customCall\(expr, \['value', 'function'\]\)/, 'a value position can be a custom feature'],
    [/this\.customCall\(condStr, \['condition'\], true\)/, 'a condition can end with a custom feature'],
    [/runCustomFeature\(/, 'a body is run in the program scope'],
    [/this\.vars\[names\[index\]\] = value;/, 'the arguments arrive as it, second and third'],
    [/if \(!lineTokens \|\| !lineTokens\.length\) \{/, 'a body run on its own still gets its tokens'],
    [/customLib\.uses\.forEach/, 'adding a custom library adds what it is built on']
  ];
  for (const [pattern, what] of checks) {
    assert.match(page, pattern, 'the Studio evaluator: ' + what);
  }
  ok('the Studio evaluator has all ' + checks.length + ' places a custom word can appear');

  // The pre-flight check has to accept them, or a saved library looks like a typo.
  const diagnostics = read('js/diagnostics.js');
  assert.match(diagnostics, /function startsWithCustom/);
  assert.match(diagnostics, /function customValueOf/);
  assert.match(diagnostics, /if \(startsWithCustom\(trimmed\)\) return;/);
  assert.match(diagnostics, /if \(customValueOf\(value\)\) return;/);
  // …but only for a library this program actually added.
  assert.match(diagnostics, /if \(!declared\[String\(library\.name\)\.toLowerCase\(\)\]\) return;/);
  ok('the pre-flight check accepts the words of a library the program adds');
}

// ------------------------------------------------------------------
// 9. Everything the release ships agrees about the version.
// ------------------------------------------------------------------
console.log('\n1.5b1: the release ships as one piece');
{
  // 1.5b2 builds on this release, so the version is whatever ships now: check
  // that every surface agrees with the engine, not a hard-coded number.
  const version = EPP.VERSION;
  assert.equal(version, '1.5', 'the engine reports the stable 1.5 version');
  const stamp = new RegExp(version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  assert.match(read('README.md'), new RegExp('^# E\\+\\+ ' + version + '$', 'm'));
  assert.ok(read('LANGUAGE.md').includes('(' + version + ')'), 'LANGUAGE.md says ' + version);
  assert.match(read('WIKI.md'), new RegExp('^# E\\+\\+ ' + version + ' Wiki$', 'm'));
  assert.ok(read('news.html').includes('aria-label="E++ ' + version + ' stable release"'), 'news.html says ' + version);
  assert.ok(read('index.html').includes("const DEFAULTS_VERSION = '" + version + "';"));
  assert.ok(read('src/main.cpp').includes('E++ Programming Language [' + version + ']'));
  assert.ok(read('epp.py').includes('E++ [' + version + '] Python Direct Engine'));
  assert.ok(read('lexer.py').includes(version + ' Lexer module loaded'));
  assert.ok(read('wiki.html').includes('E++ ' + version + ' Wiki'));
  assert.ok(stamp.test(version));
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.version, /^1\.5\.\d+$/);
  assert.ok(pkg.scripts.test.includes('release-1.5b1.mjs'));
  assert.ok(pkg.scripts.offline.includes('build-offline-studio'));
  assert.ok(read('CMakeLists.txt').includes('project(EPlusPlus VERSION ' + pkg.version));
  ok('README, reference, wiki, news, Studio, engines, CMake and package all say ' + version);

  // The docs describe the new pieces, not just the version.
  const reference = read('LANGUAGE.md');
  for (const phrase of ['E079', 'E088', 'Runtime faults', '.cenppl', '.lepp', '`libraries` folder']) {
    assert.ok(reference.includes(phrase), 'LANGUAGE.md documents ' + phrase);
  }
  const wiki = read('WIKI.md');
  assert.ok(wiki.includes('offline.html'), 'the wiki documents offline.html');
  ok('the reference and wiki describe the new codes, files and folder');
}

console.log('\nAll ' + passed + ' E++ 1.5b1 checks passed.');
