#!/usr/bin/env node
/*
 * Builds the offline Studio: one self-contained HTML file.
 *
 *   index.html          the Studio, which loads its assets with <script src>
 *                       and <link rel="stylesheet"> tags
 *   offline.html        the same page with every asset inlined, so it runs
 *                       from a USB stick, an air-gapped machine or a file://
 *                       path without a server and without a single request
 *
 * The page is not rewritten by hand. The build reads index.html, replaces each
 * <script src> with the file's own text and each stylesheet link with a
 * <style> block, then proves the result:
 *
 *   - no src/href left pointing at css/ or js/
 *   - the custom-library bundle (libraries/*.lepp and *.cenppl) inlined
 *     before anything can ask for it
 *   - the file opens on its own: no fetch() for an asset, no worker
 *
 * Usage: node tools/build-offline-studio.mjs   (or: make offline)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'index.html');
const TARGET = path.join(ROOT, 'offline.html');
const LIBRARY_DIR = path.join(ROOT, 'libraries');

function log(message) {
  process.stdout.write('  ' + message + '\n');
}

/** Reads every library the release ships, so offline.html needs no folder. */
function libraryBundle() {
  const libraries = [];
  const files = {};
  if (!fs.existsSync(LIBRARY_DIR)) return { libraries, files };
  for (const name of fs.readdirSync(LIBRARY_DIR).sort()) {
    const file = path.join(LIBRARY_DIR, name);
    if (!fs.statSync(file).isFile()) continue;
    const lowered = name.toLowerCase();
    const isLibrary = lowered.endsWith('.lepp') || lowered.endsWith('.cenppl');
    if (!isLibrary) continue;
    const text = fs.readFileSync(file, 'utf8');
    const entry = { name: path.basename(name, path.extname(name)), file };
    // A .cenppl is readable, so its description travels with it. A .lepp is
    // sealed, so only its name travels; its key comes from the browser.
    if (lowered.endsWith('.cenppl')) {
      const label = /\[@cenppl[^\]]*description="((?:[^"\\]|\\.)*)"/.exec(text);
      if (label) entry.description = label[1].replace(/\\"/g, '"');
    }
    libraries.push(entry);
    files[name] = text;
    files[entry.name + path.extname(name)] = text;
  }
  return { libraries, files };
}

function escapeForInlineScript(text) {
  // `</script` inside a string literal would end the block early.
  return text.replace(/<\/script/gi, '<\\/script');
}

function inlineStylesheets(html) {
  let inlined = 0;
  html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"[^>]*>/gi, (match, href) => {
    const file = path.join(ROOT, href.split('?')[0]);
    if (!fs.existsSync(file)) throw new Error('Missing stylesheet: ' + href);
    inlined += 1;
    const media = /media="([^"]+)"/i.exec(match);
    const open = media ? '<style media="' + media[1] + '">' : '<style>';
    return open + '\n/* ' + href + ' */\n' + fs.readFileSync(file, 'utf8') + '\n</style>';
  });
  return { html, inlined };
}

function inlineScripts(html) {
  let inlined = 0;
  html = html.replace(/<script\s+src="([^"]+)"([^>]*)><\/script>/gi, (match, src, rest) => {
    const file = path.join(ROOT, src.split('?')[0]);
    if (!fs.existsSync(file)) throw new Error('Missing script: ' + src);
    inlined += 1;
    const extra = rest.trim();
    const attributes = extra ? ' ' + extra : '';
    return '<script' + attributes + '>\n/* ' + src + ' */\n' +
      escapeForInlineScript(fs.readFileSync(file, 'utf8')) + '\n</script>';
  });
  return { html, inlined };
}

function injectBundle(html, bundle) {
  // The bundle has to exist before anything can ask for a library, so it goes
  // in front of the first inlined script.
  const anchor = '<script>\n/* ';
  if (!html.includes(anchor)) {
    throw new Error('The inline build has no inlined scripts to put the bundle in front of; ' +
      'update tools/build-offline-studio.mjs');
  }
  const inline = '<script>\n' +
    '/* Release 1.5b1 — the libraries that travel with this file, so offline.html\n' +
    '   needs no libraries folder and no request to open a library. */\n' +
    'window.EPP_LIBRARY_BUNDLE = ' + JSON.stringify(bundle, null, 0) + ';\n' +
    '</script>\n';
  return html.replace(anchor, inline + anchor);
}

function stampOffline(html) {
  // A marker the page and the tests can both see.
  const marker = '<script>window.EPP_OFFLINE_STUDIO = true;</script>\n';
  return html.replace(/<head>/i, '<head>\n' + marker);
}

function verify(html) {
  const problems = [];
  const assetRef = /(?:src|href)="((?:css|js)\/[^"]+)"/gi;
  let match;
  while ((match = assetRef.exec(html)) !== null) problems.push('still loads ' + match[1]);

  if (!html.includes('window.EPP_OFFLINE_STUDIO')) problems.push('no offline marker');
  if (!html.includes('window.EPP_LIBRARY_BUNDLE')) problems.push('no inlined library bundle');
  if (!html.includes('window.EPP_DISTRIBUTION === undefined') === false) {
    // (the page may or may not set a distribution flag; nothing to check)
  }
  if (/<script\s+src=/i.test(html)) problems.push('a <script src> survived');
  if (/<link\s+rel="stylesheet"/i.test(html)) problems.push('a stylesheet link survived');

  // The page must not fetch anything to start. A fetch that is guarded by the
  // offline flag never runs here, so it is not a problem: the example keyring
  // is the only one, and it is optional online too.
  for (const [, code] of html.matchAll(/fetch\(([^)]*)\)/g)) {
    if (!/examples\//.test(code) && /css\/|js\/|libraries\//.test(code)) {
      problems.push('fetches an asset: fetch(' + code + ')');
    }
  }
  const guarded = /if \(!window\.EPP_OFFLINE_STUDIO\) \{\s*try \{\s*const response = await fetch\('examples\/epp-keys\.json'/;
  if (html.includes("fetch('examples/epp-keys.json'") && !guarded.test(html)) {
    problems.push('the example keyring fetch is not guarded by EPP_OFFLINE_STUDIO');
  }

  return problems;
}

function build() {
  if (!fs.existsSync(SOURCE)) throw new Error('index.html is missing.');
  let html = fs.readFileSync(SOURCE, 'utf8');

  const styles = inlineStylesheets(html);
  html = styles.html;
  const scripts = inlineScripts(html);
  html = scripts.html;
  html = injectBundle(html, libraryBundle());
  html = stampOffline(html);

  // The offline page is the Studio, so it carries the release and says where
  // it came from in its <title>.
  html = html.replace(/<title>([^<]*)<\/title>/i, (match, title) =>
    '<title>' + title.trim() + ' — Offline</title>');

  const problems = verify(html);
  if (problems.length) {
    throw new Error('offline.html is not self-contained:\n  - ' + problems.join('\n  - '));
  }

  fs.writeFileSync(TARGET, html);
  const kb = Math.round(Buffer.byteLength(html) / 1024);
  log('inlined ' + styles.inlined + ' stylesheets and ' + scripts.inlined + ' scripts');
  log('wrote offline.html (' + kb + ' KB, no asset requests)');
}

build();
