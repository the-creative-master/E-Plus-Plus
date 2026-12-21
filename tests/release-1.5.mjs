import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const packageJson = JSON.parse(read('package.json'));
const studio = read('index.html');
const offline = read('offline.html');

assert.equal(packageJson.version, '1.5.0');
assert.match(studio, /<title>E\+\+ Studio \| 1\.5<\/title>/);
assert.match(studio, /id="buildVersion">v1\.5 · Stable/);
assert.match(studio, /const DEFAULTS_VERSION = '1\.5';/);
assert.match(offline, /window\.EPP_OFFLINE_STUDIO = true/);
assert.match(offline, /id="editorFindInput"/);
assert.match(offline, /id="btnEditorReplaceAll"/);
assert.match(offline, /function collectMatches\(\)/);
assert.match(studio, /<script src="js\/editor-search\.js"><\/script>/);
assert.match(read('tools/build-zip.mjs'), /'js\/editor-search\.js'/);
assert.match(read('README.md'), /Find and replace in the Studio editor/);
assert.match(read('news.html'), /aria-label="E\+\+ 1\.5 stable release"/);
assert.ok(read('WIKI.md').includes('`Ctrl+F` / `Cmd+F` opens Find'));
assert.ok(packageJson.scripts.test.includes('tests/editor-search.mjs'));

console.log('E++ 1.5 stable release packaging and find/replace checks passed.');
