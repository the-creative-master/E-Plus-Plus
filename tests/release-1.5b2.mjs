/**
 * E++ 1.5b2 — the library creator, tested the way a person uses it.
 *
 * 1.5b1 shipped the creator with three defects that no unit test caught,
 * because each one only appears when the real page is driven:
 *
 *   1. The panel, the dialog and the library list had no stylesheet rules at
 *      all, so the menu opened as an unstyled sheet of fields.
 *   2. A saved library was written as a bare string with no record of its key,
 *      so after a reload its words were gone (`add library "Dice"` worked, the
 *      feature line was E015).
 *   3. The form could not be reopened on a saved library, there was no Delete,
 *      and the list never said what a library teaches.
 *
 * This suite loads the real `offline.html` (the Studio with everything inlined)
 * into a DOM and clicks through it: create, save, insert, run, edit, reload,
 * delete, and the 1.5b1 save file that has to keep working.
 *
 * Run: node tests/release-1.5b2.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const read = (file) => readFileSync(join(root, file), 'utf8');

let passed = 0;
function ok(name) {
  passed += 1;
  console.log('  ✓ ' + name);
}

// ------------------------------------------------------------------
// A browser, if this checkout has one to hand.
// ------------------------------------------------------------------
let JSDOM = null;
let VirtualConsole = null;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch (error) {
  // jsdom is a development convenience, never a dependency of the release.
}

const page = existsSync(join(root, 'offline.html')) ? read('offline.html') : '';

/**
 * A fresh Studio with its own localStorage, the way a browser tab starts.
 * `stored` seeds localStorage, which is how a reload is simulated: the page
 * is thrown away and a new one is given the same storage.
 */
function openStudio(stored) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (event) => errors.push(event.message));
  const dom = new JSDOM(page, {
    runScripts: 'dangerously',
    url: 'https://studio.epp.test/offline.html',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      // The few browser APIs jsdom does not implement, as a browser has them.
      // jsdom has no TextEncoder/TextDecoder, which the WebAssembly lexer needs.
      window.TextEncoder = TextEncoder;
      window.TextDecoder = TextDecoder;
      window.URL.createObjectURL = () => 'blob:test';
      window.URL.revokeObjectURL = () => {};
      window.confirm = () => true;
      window.navigator.clipboard = { writeText: async () => {} };
      window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      window.HTMLDialogElement.prototype.close = function () { this.open = false; };
      // jsdom has no Element.remove(); a browser does.
      if (!window.Element.prototype.remove) {
        window.Element.prototype.remove = function () {
          if (this.parentNode) this.parentNode.removeChild(this);
        };
      }
      if (stored) {
        for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value);
      }
    }
  });
  return { dom, window: dom.window, doc: dom.window.document, errors };
}

function storageOf(window) {
  const stored = {};
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    stored[key] = window.localStorage.getItem(key);
  }
  return stored;
}

// ------------------------------------------------------------------
// 1. The creator is styled. This is what made the menu unusable.
// ------------------------------------------------------------------
console.log('1.5b2: the library menu is styled');
{
  const markup = read('index.html');
  const start = markup.indexOf('<dialog id="libraryDialog"');
  const dialog = markup.slice(start, markup.indexOf('</dialog>', start));
  const css = read('css/studio.css') + read('css/ide.css');

  const classes = new Set();
  for (const match of dialog.matchAll(/class="([^"]+)"/g)) {
    for (const name of match[1].split(/\s+/).filter(Boolean)) classes.add(name);
  }
  const missing = [...classes].filter((name) => !css.includes('.' + name));
  assert.deepEqual(missing, [], 'every class in the dialog has a stylesheet rule');

  // The classes the script creates as it runs are just as important.
  const created = ['library-feature', 'library-feature-top', 'library-feature-remove',
    'custom-library-card', 'custom-library-actions', 'custom-library-words', 'custom-library-empty'];
  assert.deepEqual(created.filter((name) => !css.includes('.' + name)), [],
    'every class the creator creates has a rule');
  ok('every class in the dialog and its list has a rule');

  // The dialog uses the same shell as Settings, not an invented one.
  assert.match(dialog, /class="library-dialog"/);
  assert.match(css, /\.library-dialog \{[\s\S]*?border-radius: 16px/);
  assert.match(css, /\.library-dialog\[open\] \{ display: flex/);
  assert.match(css, /\.library-form \{[\s\S]*?overflow-y: auto/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*?\.library-dialog/);
  ok('the dialog reads as the same panel as Settings, down to the phone layout');

  // A form control that had no rule at all is the exact 1.5b1 defect.
  for (const selector of ['.library-form input[type="text"]', '.library-form textarea', '.library-form select']) {
    assert.ok(css.includes(selector), 'the stylesheet styles ' + selector);
  }
  ok('inputs, textareas and selects all have a rule');
}

// ------------------------------------------------------------------
// 2. Drawn from the page itself: a real DOM, a real click, a real reload.
// ------------------------------------------------------------------
if (!JSDOM) {
  console.log('\n(skipping the click-through: install jsdom to run it — npm install)');
} else {
  const studio = openStudio();
  await new Promise((resolve) => studio.window.addEventListener('load', resolve));
  const { doc, window } = studio;
  // The Studio's own Run button waits for the compiled lexer; so does this.
  await window.EPP.NativeLexer.ready();

  console.log('\n1.5b2: creating, saving and using a library');
  const dialog = doc.getElementById('libraryDialog');
  doc.getElementById('btnNewLibrary').click();
  assert.equal(dialog.open, true);
  assert.equal(doc.getElementById('libraryDialogTitle').textContent.trim(), 'New library');
  assert.equal(doc.querySelectorAll('.library-feature').length, 1, 'a new library starts with one row');
  assert.ok(doc.querySelector('.custom-library-empty'), 'an empty list explains itself');
  ok('New library opens the form with one feature row');

  // Fill it in the way a person would.
  doc.getElementById('libraryName').value = 'Dice';
  doc.getElementById('libraryDescription').value = 'Dice for games.';
  doc.getElementById('libraryUses').value = 'Random';
  const row = doc.querySelector('.library-feature');
  row.querySelector('.feature-words').value = 'roll a die';
  row.querySelector('.feature-body').value =
    "let 'die' be a random number between 1 and 6\nsay \"You rolled \", 'die'";
  doc.getElementById('btnAddFeature').click();
  assert.equal(doc.querySelectorAll('.library-feature').length, 2, 'Add feature appends a row');
  const second = [...doc.querySelectorAll('.library-feature')][1];
  second.querySelector('.feature-words').value = 'double it';
  second.querySelector('.feature-kind').value = 'function';
  second.querySelector('.feature-body').value = "let 'result' be it times 2";

  // Remove works, and the last row is kept rather than leaving an empty form.
  doc.getElementById('btnAddFeature').click();
  [...doc.querySelectorAll('.library-feature')][2].querySelector('.library-feature-remove').click();
  assert.equal(doc.querySelectorAll('.library-feature').length, 2, 'Remove deletes a row');
  ok('Remove deletes a row, and Add appends one');

  doc.getElementById('btnLibrarySave').click();
  await new Promise((resolve) => setTimeout(resolve, 600));
  const status = doc.getElementById('libraryStatus').textContent;
  assert.match(status, /Dice saved\. Key [0-9a-f]{6}/, 'saving says what happened: ' + status);
  assert.equal(doc.getElementById('libraryKey').value.length, 64, 'the key is on screen');
  ok('Save writes the library and keeps its key');

  const card = doc.querySelector('#customLibraryList .custom-library-card');
  assert.ok(card, 'the saved library is listed');
  assert.ok(card.querySelector('[data-action="insert"]'), 'the card inserts the library');
  assert.ok(card.querySelector('[data-action="edit"]'), 'the card reopens it');
  assert.ok(card.querySelector('[data-action="delete"]'), 'the card deletes it');
  assert.match(card.textContent, /roll a die/, 'the card says what it teaches');
  assert.ok(doc.getElementById('btnLibraryLepp'), 'the .lepp can be downloaded');
  ok('the card offers Insert, Edit, Download and Delete, and names its words');

  // Insert writes the line, and the words run in this session.
  doc.getElementById('editor').value = 'say "hello"\n';
  card.querySelector('[data-action="insert"]').click();
  assert.match(doc.getElementById('editor').value, /^add library "Dice"\n/);
  ok('Insert writes an add line the engine accepts');

  const engine = new (window.eval('EppEvaluator'))();
  const output = [];
  await engine.run('add library "Dice"\nroll a die\nlet \'n\' be double it 21\nsay \'n\'\n',
    (line) => output.push(line), async () => 'x');
  assert.equal(output.length, 2, 'the body printed once: ' + JSON.stringify(output));
  assert.match(output[0], /^You rolled [1-6]$/);
  assert.equal(output[1], '42');
  ok('a statement and a function feature both run');

  // Edit: reopen, change something, save again. One card, not two.
  card.querySelector('[data-action="edit"]').click();
  assert.equal(dialog.open, true, 'Edit reopens the form');
  assert.equal(doc.getElementById('libraryName').value, 'Dice');
  assert.equal(doc.querySelectorAll('.library-feature').length, 2, 'Edit refills every feature');
  assert.equal(doc.getElementById('libraryKey').value.length, 64, 'Edit keeps the key');
  doc.getElementById('libraryDescription').value = 'Better dice for games.';
  doc.getElementById('btnLibrarySave').click();
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.equal(doc.querySelectorAll('#customLibraryList .custom-library-card').length, 1,
    'saving an edit replaces the library');
  assert.match(doc.querySelector('#customLibraryList .custom-library-card').textContent, /Better dice/);
  ok('Edit reopens a saved library and saving it replaces the old copy');

  // The record is what survives the tab: the .cenppl, the .lepp and the key.
  const stored = storageOf(window);
  const records = JSON.parse(stored['epp.libraries.v2'] || '{}');
  assert.ok(records.Dice, 'the saved library is a record under epp.libraries.v2');
  assert.match(records.Dice.cenppl, /@cenppl/);
  assert.ok(records.Dice.lepp, 'the record keeps the sealed file');
  assert.equal(records.Dice.key.length, 64, 'the record keeps the key');
  ok('a saved library is stored as the .cenppl, the .lepp and the key');

  assert.deepEqual(studio.errors, [], 'the page reported no script errors while all of that happened');
  ok('no script errors while creating, saving, inserting, running and editing');
  window.close();

  // ------------------------------------------------------------------
  // 3. A reload. This is the defect that made a saved library useless.
  // ------------------------------------------------------------------
  console.log('\n1.5b2: after a reload');
  const reloaded = openStudio(stored);
  await new Promise((resolve) => reloaded.window.addEventListener('load', resolve));
  const { doc: doc2, window: window2 } = reloaded;
  await window2.EPP.NativeLexer.ready();

  assert.equal(doc2.querySelectorAll('#customLibraryList .custom-library-card').length, 1,
    'the library is listed again');
  assert.ok(window2.EPP.Libraries.custom().some((library) => library.name === 'Dice'),
    'its words are registered before the first run');
  ok('a saved library is found again on boot');

  const engine2 = new (window2.eval('EppEvaluator'))();
  const output2 = [];
  await engine2.run('add library "Dice"\nroll a die\nlet \'n\' be double it 21\nsay \'n\'\n',
    (line) => output2.push(line), async () => 'x');
  assert.equal(output2.length, 2, 'the words still run: ' + JSON.stringify(output2));
  assert.match(output2[0], /^You rolled [1-6]$/);
  assert.equal(output2[1], '42');
  ok('its words still run after a reload');

  const reloadKey = (() => {
    const record = window2.EPP.CustomLibraries.readRecord('Dice');
    const sealed = window2.EPP.CustomLibraries.open(record.lepp, record.key);
    return window2.EPP.CustomLibraries.readCenppl(sealed).name;
  })();
  assert.equal(reloadKey, 'Dice', 'the stored .lepp opens with the stored key');
  ok('the .lepp and its key still agree after a reload');

  // Delete removes the card, the words, and shows the empty hint again.
  doc2.querySelector('#customLibraryList .custom-library-card [data-action="delete"]').click();
  // Deleting asks first, in the Studio's own dialog — click its confirmation.
  await new Promise((resolve) => setTimeout(resolve, 100));
  const confirmButton = doc2.getElementById('askOk');
  assert.ok(confirmButton, 'Delete asks before removing a library');
  confirmButton.click();
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(doc2.querySelectorAll('#customLibraryList .custom-library-card').length, 0);
  assert.equal(window2.EPP.Libraries.custom().length, 0, 'the words are forgotten too');
  assert.ok(doc2.querySelector('.custom-library-empty'));
  ok('Delete removes the library, its words and says the list is empty');
  window2.close();

  // ------------------------------------------------------------------
  // 4. A 1.5b1 save still opens.
  // ------------------------------------------------------------------
  console.log('\n1.5b2: a 1.5b1 save still works');
  const legacy = {
    'epp.library.Old': 'note [@cenppl 1 name="Old"]\n' +
      'note [@cenppl feature "hi there" kind=statement]\n\n' +
      'feature "hi there":\nsay "hi"\nend feature\n\nadd library "Old"\n'
  };
  const old = openStudio(legacy);
  await new Promise((resolve) => old.window.addEventListener('load', resolve));
  const migrated = old.window.EPP.CustomLibraries.listRecords();
  assert.ok(migrated.some((record) => record.name === 'Old'), 'the old save is moved into the new record');
  assert.ok(old.window.EPP.Libraries.custom().some((library) => library.name === 'Old'),
    'and its words are registered');
  assert.equal(old.window.localStorage.getItem('epp.library.Old'), null, 'the 1.5b1 key is cleared');
  ok('a library saved by 1.5b1 is migrated and still runs');

  // A page with no libraries at all must not show an error.
  assert.deepEqual(old.errors.filter((message) => !/indexedDB/i.test(message)), []);
  old.window.close();
}

// ------------------------------------------------------------------
// 5. The same fixes in the source, the bundle and the archive.
// ------------------------------------------------------------------
console.log('\n1.5b2: the release carries the fix');
{
  for (const file of ['index.html', 'offline.html']) {
    const markup = read(file);
    assert.match(markup, /class="library-dialog"/, file + ' uses the styled dialog');
    assert.match(markup, /id="btnLibraryLepp"/, file + ' can download the .lepp');
    assert.match(markup, /data-action="edit"/, file + ' has an Edit control');
  }
  ok('both the Studio and the offline Studio have the fixed dialog');

  // Every surface this release touches agrees on the version.
  const other = read('index.html').match(/const DEFAULTS_VERSION = '([^']+)'/)[1];
  assert.match(other, /^1\.5b\d+$/);
  for (const file of ['README.md', 'WIKI.md', 'wiki.html', 'news.html', 'LANGUAGE.md']) {
    assert.ok(read(file).includes(other), file + ' says ' + other);
  }
  assert.match(read('CMakeLists.txt'), new RegExp('project\\(EPlusPlus VERSION ' +
    JSON.parse(read('package.json')).version.replace(/\./g, '\\.')));
  ok('the docs, the Studio and the package agree on ' + other);

  const store = read('js/custom-libraries.js');
  assert.match(store, /saveRecord/, 'a library is saved as a record');
  assert.match(store, /function migrate/, 'a 1.5b1 save is migrated');
  assert.match(store, /CATALOGUE_KEY = 'epp\.libraries\.v2'/);
  ok('js/custom-libraries.js saves records and migrates the old shape');

  const studio = read('index.html');
  assert.match(studio, /function restoreSavedLibraries/, 'the saved libraries are restored on boot');
  assert.match(studio, /restoreSavedLibraries\(\);/, 'and the boot calls it');
  // Inserting a custom library must register it, or `add library` refuses it.
  assert.match(studio, /function insertLibrary[\s\S]*?readRecord\(libName\)[\s\S]*?register\(definition/);
  ok('a saved library is restored on boot and registered when inserted');
}

// ------------------------------------------------------------------
// 6. The archive ships the fixed page, not the 1.5b1 one.
// ------------------------------------------------------------------
console.log('\n1.5b2: E++.zip carries the fix');
{
  const archive = join(root, 'E++.zip');
  if (!existsSync(archive)) {
    console.log('  (E++.zip is not built in this checkout — run npm run zip)');
  } else {
    const list = execFileSync('unzip', ['-p', 'E++.zip', 'offline.html'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    assert.match(list, /class="library-dialog"/, 'the packaged offline Studio has the fixed dialog');
    assert.match(list, /epp\.libraries\.v2/, 'the packaged Studio saves library records');
    const css = execFileSync('unzip', ['-p', 'E++.zip', 'css/studio.css'], { cwd: root, encoding: 'utf8' });
    assert.match(css, /\.library-dialog \{/, 'the packaged stylesheet styles the dialog');
    ok('E++.zip ships the repaired creator, offline page and stylesheet');
  }
}

console.log('\nAll ' + passed + ' E++ 1.5b2 checks passed.');
