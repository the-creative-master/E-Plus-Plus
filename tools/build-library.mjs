#!/usr/bin/env node
/**
 * tools/build-library.mjs — the library creator on the command line.
 *
 * `npm run library -- <command>` is the JavaScript twin of `libraries.py`, so a
 * library can be made, checked, sealed and installed on a machine with only
 * Node.js. Both tools read and write the same `.cenppl` and `.lepp` files, and
 * both go through js/custom-libraries.js, so there is one format, not two.
 *
 *   node tools/build-library.mjs new Dice [-o Dice.cenppl] [--description "..."]
 *   node tools/build-library.mjs check Dice.cenppl
 *   node tools/build-library.mjs seal Dice.cenppl [-o Dice.lepp] [--key HEX]
 *   node tools/build-library.mjs open Dice.lepp --key HEX [-o Dice.cenppl]
 *   node tools/build-library.mjs add-feature Dice.cenppl "roll a die" [--body TEXT] [--kind K]
 *   node tools/build-library.mjs list [libraries]
 *   node tools/build-library.mjs install Dice.lepp [-o libraries]
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
// The library code is written for the browser and the Studio; give it the two
// globals it looks for and it runs unchanged under Node.
globalThis.window = globalThis;
for (const file of ['errors.js', 'vault.js', 'libraries.js', 'custom-libraries.js']) {
  require('../js/' + file);
}
const Custom = globalThis.EPP.CustomLibraries;

const USAGE = `E++ library creator (1.5b1)

  new <name>             Write a starter .cenppl
  check <file.cenppl>    Validate without running it
  seal <file.cenppl>     Write a sealed .lepp and print its key
  open <file.lepp>       Decrypt a .lepp back to a .cenppl (needs --key)
  add-feature <file>     Add one feature to a .cenppl
  list [folder]          Show the libraries installed in a folder
  install <file.lepp>    Copy it into libraries/

Options:
  -o, --output <path>     Where to write the result
  --key <64 hex>          The key a .lepp needs
  --description "text"    One line about the library
  --body "E++ code"       The body for add-feature
  --kind <kind>           function, statement, condition or value

A .lepp never carries its key. Keep it with epp-keys.json or a password
manager; without it the library cannot be opened by anyone, including you.`;

function option(args, names, fallback) {
  for (const name of names) {
    const index = args.indexOf(name);
    if (index >= 0 && index + 1 < args.length) return args[index + 1];
  }
  return fallback;
}

function positional(args) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith('-')) {
      // Skip the value of a known option so it is never mistaken for a name.
      if (['-o', '--output', '--key', '--description', '--body', '--kind'].includes(arg)) i += 1;
      continue;
    }
    out.push(arg);
  }
  return out;
}

function fail(message) {
  console.error('E++ library: ' + message);
  process.exit(1);
}

function readCenppl(file) {
  if (!existsSync(file)) fail('there is no file called ' + file);
  const text = readFileSync(file, 'utf8');
  const definition = Custom.readCenppl(text);
  if (!definition) fail(file + ' has no @cenppl header, so it is not a library');
  return { text, definition };
}

function report(definition) {
  const problems = Custom.validate(definition).problems;
  if (!problems.length) {
    console.log(definition.name + ' is ready: ' + definition.features
      .map((feature) => feature.feature).join(', '));
    return true;
  }
  for (const problem of problems) console.error('  ✗ ' + problem.message);
  return false;
}

const [command, ...args] = process.argv.slice(2);
if (!command || command === 'help' || command === '--help' || command === '-h') {
  console.log(USAGE);
  process.exit(0);
}

const names = positional(args);
const output = option(args, ['-o', '--output'], null);

switch (command) {
  case 'new': {
    const name = names[0];
    if (!name) fail('new needs a name, for example: new Dice');
    const description = option(args, ['--description'], name + ' — a custom E++ library.');
    const file = output || name + '.cenppl';
    const text = Custom.buildCenppl({
      name,
      version: '1.0',
      description,
      uses: [],
      features: [{
        feature: 'hello from ' + name.toLowerCase(),
        kind: 'statement',
        body: 'say "Hello from the ' + name + ' library!"',
        description: 'A first feature. Give it a body, or replace it.'
      }]
    }, 'note [This is a .cenppl file: the library definition above, then the program that uses it.]\n\nadd library "' + name + '"\nsay "Your library works."\n');
    writeFileSync(file, text);
    console.log('Wrote ' + file);
    console.log('Next: node tools/build-library.mjs seal ' + file);
    break;
  }

  case 'check': {
    const { definition } = readCenppl(names[0] || fail('check needs a .cenppl file'));
    process.exit(report(definition) ? 0 : 1);
    break;
  }

  case 'seal': {
    const { text } = readCenppl(names[0] || fail('seal needs a .cenppl file'));
    const definition = Custom.readCenppl(text);
    if (!Custom.validate(definition).ok) {
      Custom.validate(definition).problems.forEach((p) => console.error('  ✗ ' + p.message));
      fail('fix the problems above before sealing');
    }
    const key = option(args, ['--key'], null);
    const sealed = Custom.seal(text, key ? { key } : {});
    const file = output || (names[0] || 'library').replace(/\.cenppl$/i, '') + '.lepp';
    writeFileSync(file, sealed.text);
    console.log('Wrote ' + file);
    console.log('Key (hex):   ' + sealed.key);
    console.log('Fingerprint: ' + sealed.fingerprint);
    console.log('Keep the key: the .lepp cannot be opened without it.');
    break;
  }

  case 'open': {
    const file = names[0] || fail('open needs a .lepp file');
    const key = option(args, ['--key'], null);
    if (!key) fail('open needs --key HEX (a .lepp never carries its key)');
    const text = readFileSync(file, 'utf8');
    const cenppl = Custom.open(text, key);
    const out = output || file.replace(/\.lepp$/i, '') + '.cenppl';
    writeFileSync(out, cenppl);
    console.log('Wrote ' + out);
    break;
  }

  case 'add-feature': {
    const file = names[0] || fail('add-feature needs a .cenppl file');
    const words = names[1] || fail('add-feature needs the words, for example: "roll a die"');
    const { text, definition } = readCenppl(file);
    const body = option(args, ['--body'], 'say "TODO: the body for ' + words + '"');
    const kind = option(args, ['--kind'], 'statement');
    // A feature that starts with a statement E++ already has can never run, so
    // it is refused here rather than after the library is sealed and shared.
    if (Custom.RESERVED_STARTS.includes(words.toLowerCase().split(/\s+/)[0])) {
      fail('"' + words + '" starts with a word E++ already uses as a statement, so it could never run');
    }
    definition.features.push({ feature: words, kind, body });
    writeFileSync(file, Custom.buildCenppl(definition, definition.body));
    console.log('Added "' + words + '" (' + kind + ') to ' + file);
    if (!report(Custom.readCenppl(readFileSync(file, 'utf8')))) process.exit(1);
    break;
  }

  case 'list': {
    const folder = names[0] || 'libraries';
    if (!existsSync(folder)) {
      console.log('No folder called ' + folder + '. Nothing is installed there.');
      break;
    }
    const files = readdirSync(folder).filter((name) => /\.(cenppl|lepp)$/i.test(name)).sort();
    if (!files.length) console.log(folder + ' has no libraries in it.');
    for (const name of files) {
      const sealed = /\.lepp$/i.test(name);
      const label = sealed ? 'sealed' : 'readable';
      console.log('  ' + name.padEnd(28) + label);
    }
    break;
  }

  case 'install': {
    const file = names[0] || fail('install needs a .lepp or .cenppl file');
    if (!existsSync(file)) fail('there is no file called ' + file);
    const folder = output || names[1] || 'libraries';
    mkdirSync(folder, { recursive: true });
    const target = path.join(folder, path.basename(file));
    copyFileSync(file, target);
    console.log('Installed ' + target);
    console.log('`add library "Name"` now finds it there — and only there.');
    break;
  }

  default:
    console.log(USAGE);
    process.exit(1);
}
