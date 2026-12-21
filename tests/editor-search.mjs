import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const { init } = require('../js/editor-search.js');

function setup(source) {
  const dom = new JSDOM(`<!doctype html><body>
    <button id="btnEditorFind"></button>
    <div id="editorSearch" hidden>
      <input id="editorFindInput"><input id="editorReplaceInput">
      <input id="editorFindCase" type="checkbox">
      <button id="btnEditorFindPrevious"></button><button id="btnEditorFindNext"></button>
      <button id="btnEditorReplace"></button><button id="btnEditorReplaceAll"></button>
      <button id="btnEditorSearchClose"></button><span id="editorSearchStatus"></span>
    </div>
    <textarea id="editor"></textarea>
  </body>`, { pretendToBeVisual: true });
  const doc = dom.window.document;
  const editor = doc.getElementById('editor');
  editor.value = source;
  let inputEvents = 0;
  editor.addEventListener('input', () => inputEvents++);
  const controls = {
    panel: doc.getElementById('editorSearch'),
    find: doc.getElementById('editorFindInput'),
    replacement: doc.getElementById('editorReplaceInput'),
    case: doc.getElementById('editorFindCase'),
    status: doc.getElementById('editorSearchStatus')
  };
  const api = init(doc);
  return { dom, doc, editor, controls, api, get inputEvents() { return inputEvents; } };
}

function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); }
  catch (error) { console.error('  ✗ ' + name + '\n' + error.stack); process.exitCode = 1; }
}

console.log('Release 1.5: editor find and replace');

test('find counts matches and next/previous navigation wraps', () => {
  const app = setup('Ada ada ADA');
  app.controls.find.value = 'ada';
  app.controls.find.dispatchEvent(new app.dom.window.Event('input'));
  assert.equal(app.controls.status.textContent, '3 matches');
  app.api.next();
  assert.equal(app.editor.selectionStart, 0);
  app.api.next();
  assert.equal(app.editor.selectionStart, 4);
  app.api.previous();
  assert.equal(app.editor.selectionStart, 0);
  app.api.previous();
  assert.equal(app.editor.selectionStart, 8);
});

test('Enter steps through results even after focus returns to the editor', () => {
  const app = setup('one one');
  app.controls.find.value = 'one';
  app.api.open(false);
  app.api.next();
  app.editor.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(app.editor.selectionStart, 4);
});

test('case-sensitive search and literal regex characters', () => {
  const app = setup('a.b Axb a.b');
  app.controls.find.value = 'a.b';
  app.controls.case.checked = true;
  app.controls.find.dispatchEvent(new app.dom.window.Event('input'));
  assert.equal(app.controls.status.textContent, '2 matches');
  app.api.next();
  assert.equal(app.editor.selectionStart, 0);
  app.api.next();
  assert.equal(app.editor.selectionStart, 8);
});

test('replace changes one selected match and emits the normal editor input event', () => {
  const app = setup('one one');
  app.controls.find.value = 'one';
  app.controls.replacement.value = 'two';
  app.api.next();
  app.api.replace();
  assert.equal(app.editor.value, 'two one');
  assert.equal(app.inputEvents, 1);
  assert.equal(app.controls.status.textContent, 'Replaced 1 · 1 of 1');
});

test('replace all handles case-insensitive literal matches and leaves unmatched text alone', () => {
  const app = setup('cat scatter CAT');
  app.controls.find.value = 'cat';
  app.controls.replacement.value = 'fox';
  app.api.replaceAll();
  assert.equal(app.editor.value, 'fox sfoxter fox');
  assert.equal(app.inputEvents, 1);
  assert.equal(app.controls.status.textContent, 'Replaced 3 matches');
});

test('replace-all with no results does not edit source', () => {
  const app = setup('hello');
  app.controls.find.value = 'world';
  app.controls.replacement.value = 'E++';
  app.api.replaceAll();
  assert.equal(app.editor.value, 'hello');
  assert.equal(app.inputEvents, 0);
  assert.equal(app.controls.status.textContent, 'No matches to replace');
});

test('Ctrl+F and Ctrl+H open search modes, Escape closes the panel', () => {
  const app = setup('hello');
  app.editor.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }));
  assert.equal(app.controls.panel.hidden, false);
  assert.equal(app.controls.panel.classList.contains('editor-search-replacing'), false);
  app.controls.find.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'h', ctrlKey: true, bubbles: true, cancelable: true }));
  assert.equal(app.controls.panel.classList.contains('editor-search-replacing'), true);
  app.controls.find.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }));
  assert.equal(app.controls.panel.classList.contains('editor-search-replacing'), false);
  app.controls.find.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(app.controls.panel.hidden, true);
});

if (process.exitCode) process.exit(process.exitCode);
console.log('All editor search checks passed.');
