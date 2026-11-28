/*
 * E++ Release 1.5b1 — where a custom library comes from.
 *
 * A library has to be in the `libraries` folder of the distribution to be
 * loaded by name. Anywhere else it is ignored, on purpose: a library that
 * lives next to the program could be smuggled in with the program, and a
 * .lepp is meant to be opened deliberately.
 *
 * Three sources, one interface:
 *
 *   folder    libraries/<name>.lepp (sealed) or libraries/<name>.cenppl.
 *             Fetched through libraries/index.json when the page is served.
 *   bundle    the same folder, inlined by tools/build-offline-studio.mjs so
 *             offline.html needs no fetch at all.
 *   studio    libraries the author saved in this browser (IndexedDB).
 *
 * Nothing here executes a library. Loading a .lepp opens it with its key and
 * registers the definition; the words only run when a program calls them.
 */
(function (global) {
  'use strict';

  var EPP = global.EPP || (global.EPP = {});

  var FOLDER = 'libraries/';
  var INDEX = FOLDER + 'index.json';

  function log() {}

  /** Only a name that cannot climb out of the folder is accepted. */
  function safeName(name) {
    return typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9 _.()+-]*$/.test(name) && name.indexOf('..') === -1;
  }

  function extensionOf(name) {
    var match = /\.([a-z]+)$/i.exec(String(name));
    return match ? match[1].toLowerCase() : '';
  }

  function stripExtension(name) {
    return String(name).replace(/\.[a-z]+$/i, '');
  }

  /**
   * The libraries that travel with the distribution.
   * Returns [{ name, file, kind }] where kind is 'lepp' or 'cenppl'.
   */
  async function listFolder(baseUrl) {
    var base = baseUrl === undefined ? '' : String(baseUrl);
    var listing = EPP.LIBRARY_BUNDLE;   // inlined by the offline build
    if (!listing) {
      var response = await fetch(base + INDEX, { cache: 'no-store' });
      if (!response.ok) {
        throw EPP.Errors.error('E043', 'There is no libraries folder in this build of E++.',
          1, 1, 'Put the library in the libraries folder of E++.zip, then reload.');
      }
      listing = await response.json();
    }
    var files = (listing && listing.libraries) || listing || [];
    return files
      .filter(function (entry) { return safeName(entry.file || entry.name || ''); })
      .map(function (entry) {
        var file = entry.file || entry.name;
        return {
          name: entry.name || stripExtension(file),
          file: file,
          kind: extensionOf(file) === 'lepp' ? 'lepp' : 'cenppl',
          description: entry.description || ''
        };
      });
  }

  /** Reads one file from the folder. The offline build reads it from memory. */
  async function readFolderFile(file, baseUrl) {
    if (!safeName(file)) throw EPP.Errors.error('E043', 'That is not a library file name.', 1, 1,
      'Library files live in the libraries folder and are named after the library.');
    var base = baseUrl === undefined ? '' : String(baseUrl);
    var bundle = EPP.LIBRARY_BUNDLE;
    if (bundle && bundle.files && typeof bundle.files[file] === 'string') return bundle.files[file];
    var response = await fetch(base + FOLDER + encodeURIComponent(file), { cache: 'no-store' });
    if (!response.ok) {
      throw EPP.Errors.error('E054', 'The library file "' + file + '" is not in the libraries folder.',
        1, 1, 'Check the file name, then reload the page.');
    }
    return response.text();
  }

  /**
   * Loads one library by file name and registers it.
   * A .lepp needs its key; a .cenppl carries its definition in the open.
   */
  async function loadFile(file, options) {
    options = options || {};
    var text = await readFolderFile(file, options.baseUrl);
    return loadText(text, options.name || stripExtension(file), options);
  }

  /** Registers a library from its text, sealed or not. */
  function loadText(text, name, options) {
    options = options || {};
    var custom = EPP.CustomLibraries;
    if (!custom) throw EPP.Errors.error('F001', 'Custom libraries are not available in this build.', 1, 1,
      'Use the Studio or a build with js/custom-libraries.js.');

    var source = text;
    if (custom.isSealed(text)) {
      var key = options.key;
      if (!key && options.keys && options.keys.length) key = options.keys[0];
      if (!key) {
        throw EPP.Errors.error('E059', 'The library "' + name + '" is sealed, so it needs its key.',
          1, 1, 'Open it once in the Studio that saved it, or add its key first.');
      }
      source = custom.open(text, key, name);
    }

    var definition = custom.readCenppl(source);
    if (!definition) {
      throw EPP.Errors.error('E056', '"' + name + '" is not an E++ library.',
        1, 1, 'A library starts with a note [@cenppl ...] header, or is a sealed .lepp.');
    }
    var checked = custom.validate(definition);
    if (!checked.ok) {
      var first = checked.problems[0];
      throw EPP.Errors.error('E057', 'The library "' + name + '" is not finished: ' + (first && first.message),
        1, 1, 'Open the .cenppl in the library creator and save it again.');
    }
    custom.register(definition, { source: options.source || 'folder' });
    return { name: definition.name, definition: definition, sealed: custom.isSealed(text) };
  }

  /**
   * Loads everything in the folder that can be opened with the keys we have.
   * A sealed library without its key is reported, not thrown: one missing key
   * must not hide the libraries that are readable.
   */
  async function loadFolder(options) {
    options = options || {};
    var entries = await listFolder(options.baseUrl);
    var loaded = [], skipped = [];
    for (var i = 0; i < entries.length; i++) {
      try {
        loaded.push(await loadFile(entries[i].file, options));
      } catch (error) {
        skipped.push({ file: entries[i].file, error: error });
      }
    }
    return { loaded: loaded, skipped: skipped, entries: entries };
  }

  /**
   * Loads every library the page carries.
   *
   *   - the folder (libraries/index.json, or the inlined bundle)
   *   - libraries saved in this browser, whose keys are in IndexedDB
   *
   * A library that cannot be opened is collected, not thrown: one sealed file
   * without its key must not stop the rest from loading.
   */
  async function loadAll(options) {
    options = options || {};
    var loaded = [], skipped = [];
    var custom = EPP.CustomLibraries;

    // 1. The folder.
    try {
      var folder = await loadFolder(options);
      loaded = loaded.concat(folder.loaded);
      skipped = skipped.concat(folder.skipped);
    } catch (error) {
      skipped.push({ file: FOLDER, error: error });
    }

    // 2. Browser-saved libraries.
    if (custom && custom.remembered) {
      try {
        var records = await custom.remembered(options);
        for (var i = 0; i < records.length; i++) {
          var record = records[i];
          var name = String(record.project || '').replace(/^library:/, '');
          try {
            var text = await readFolderFile(record.file || (name + '.lepp'), options.baseUrl);
            loaded.push(loadText(text, name, { key: record.key, source: 'studio' }));
          } catch (error) {
            // A record with no file next to it is simply a library that was
            // removed; the key stays in case it comes back.
            if (error && error.code !== 'E054') skipped.push({ file: name + '.lepp', error: error });
          }
        }
      } catch (error) {
        skipped.push({ file: 'IndexedDB', error: error });
      }
    }

    return { loaded: loaded, skipped: skipped };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LibraryStore: { listFolder: listFolder, readFolderFile: readFolderFile,
      loadFile: loadFile, loadText: loadText, loadFolder: loadFolder, FOLDER: FOLDER } };
  }

  EPP.LibraryStore = {
    FOLDER: FOLDER,
    listFolder: listFolder,
    readFolderFile: readFolderFile,
    loadFile: loadFile,
    loadText: loadText,
    loadFolder: loadFolder,
    loadAll: loadAll
  };
})(typeof window !== 'undefined' ? window : globalThis);
