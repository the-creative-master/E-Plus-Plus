/*
 * E++ Release 1.5b1 — custom libraries.
 *
 * A custom library is written *in E++* and teaches E++ new words. It travels
 * in three shapes:
 *
 *   .cenppl   readable source. A program plus the definition of the custom
 *             library it needs, stamped in a header comment so it opens in the
 *             Studio like any other file:
 *
 *               note [@cenppl 1 name="Dice" version="1.0"]
 *               note [@cenppl uses Math]
 *               note [@cenppl feature "roll a die" kind=function]
 *               ...
 *
 *   .lepp     the saved, sealed library. The same .cenppl inside the 1.2
 *             vault container, so it is base64 with no readable words in it.
 *             This is what a library author shares.
 *
 *   libraries/<name>.lepp
 *             the copy E++.zip looks for. A .lepp anywhere else is ignored
 *             with a plain-English explanation, because a library that lives
 *             next to a program is a library a program can smuggle in.
 *
 * The definition is deliberately small and data-only. A custom library may
 * declare features and give each one an E++ body; it may not run code while
 * loading, touch files, or reach outside its arguments. That is what keeps a
 * shared library safe to open.
 */
(function (global) {
  'use strict';

  var EPP = global.EPP || (global.EPP = {});

  var HEADER_MARK = '@cenppl';
  var FORMAT_VERSION = 1;
  var KINDS = ['function', 'statement', 'condition', 'value'];

  // A feature's first word may not be one E++ already uses as a statement, or
  // the built-in statement would always win and the library could never run.
  var RESERVED_STARTS = ['add', 'let', 'define', 'set', 'change', 'say', 'display', 'show',
    'print', 'ask', 'wait', 'sleep', 'create', 'link', 'put', 'play', 'pause', 'resume',
    'cancel', 'delete', 'remove', 'library', 'if', 'otherwise', 'else', 'repeat', 'while',
    'forever', 'stop', 'break', 'note', 'increase', 'decrease', 'python', 'loopback',
    'check', 'end'];

  // Bodies live on the library entry rather than in the header, because a
  // body is E++ source and a header is a note. 1.5b1 keeps them in memory for
  // the run; the .cenppl keeps them on disk.
  var BODIES = {};

  // ------------------------------------------------------------------
  // Reading and writing the @cenppl header
  // ------------------------------------------------------------------

  function quote(value) {
    return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  }

  /**
   * `name="Dice" version="1.0" kind=statement` ->
   *   { name: 'Dice', version: '1.0', kind: 'statement' }
   * A value may be quoted (so it can hold spaces) or a bare word.
   */
  function parseAttributes(text) {
    var attributes = {};
    var re = /([A-Za-z][A-Za-z0-9_-]*)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([A-Za-z0-9_-]+))/g;
    var match;
    while ((match = re.exec(text)) !== null) {
      var value = match[2] !== undefined ? match[2] : match[3];
      attributes[match[1].toLowerCase()] = value.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    return attributes;
  }

  /**
   * Reads every `note [@cenppl ...]` line at the top of a file.
   * Returns null when the file has no header (it is an ordinary .enppl).
   */
  function readHeader(source) {
    var lines = String(source).split('\n');
    var definition = {
      format: FORMAT_VERSION, name: '', version: '1.0', description: '',
      uses: [], features: [], sealed: false
    };
    var found = false;
    var bodyStart = 0;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // The header is a run of note lines at the very top. The first line that
      // is not a note ends it.
      var note = /^\s*note\s*\[([\s\S]*)\]\s*$/.exec(line);
      if (!note) {
        if (line.trim() === '') { bodyStart = i + 1; continue; }
        break;
      }
      var content = note[1].trim();
      if (content.indexOf(HEADER_MARK) !== 0) break;
      found = true;
      bodyStart = i + 1;
      var rest = content.slice(HEADER_MARK.length).trim();
      // A header line is `@cenppl <format> <verb> <attributes>`. The format
      // number is optional, and so is the verb: `@cenppl 1 name="Dice"`
      // sets the name, while `@cenppl feature "roll a die"` adds a feature.
      var number = /^([0-9]+)\b/.exec(rest);
      if (number) {
        definition.format = parseInt(number[1], 10);
        rest = rest.slice(number[0].length).trim();
        if (!rest) continue;
      }
      var verb = (rest.match(/^[a-z]+/i) || [''])[0].toLowerCase();
      var tail = rest.slice(verb.length).trim();
      if (verb !== 'uses' && verb !== 'feature') {
        // No verb (or a verb-shaped word that is really an attribute name):
        // read the whole of `rest` as attributes.
        var loose = parseAttributes(rest);
        if (loose.name !== undefined) definition.name = loose.name;
        if (loose.version !== undefined) definition.version = loose.version;
        if (loose.description !== undefined) definition.description = loose.description;
        if (loose.name !== undefined || loose.version !== undefined || loose.description !== undefined) {
          continue;
        }
        if (verb) {
          var attributes = parseAttributes(tail);
          if (attributes.value !== undefined) definition[verb] = attributes.value;
        }
        continue;
      }
      if (verb === 'uses') {
        definition.uses = tail.split(',').map(function (name) {
          return name.trim().replace(/^["']|["']$/g, '');
        }).filter(Boolean);
        continue;
      }
      if (verb === 'feature') {
        var featureAttributes = parseAttributes(tail);
        var featureName = (tail.match(/^"((?:[^"\\]|\\.)*)"/) || [])[1];
        if (!featureName) continue;
        definition.features.push({
          feature: featureName.replace(/\\"/g, '"'),
          kind: (featureAttributes.kind || 'function').toLowerCase(),
          description: featureAttributes.description || '',
          example: featureAttributes.example || ''
        });
        continue;
      }
      // An unknown @cenppl line is kept rather than dropped, so a newer release
      // can add header lines and an older Studio still opens the file.
      (definition.extras = definition.extras || []).push(content);
    }

    if (!found) return null;
    definition.bodyStart = bodyStart;
    definition.body = lines.slice(bodyStart).join('\n');
    definition.bodies = readBodies(definition.body);
    definition.features.forEach(function (feature) {
      var body = definition.bodies[feature.feature.toLowerCase()];
      if (body) feature.body = body;
    });
    return definition;
  }

  /**
   * The feature bodies in a .cenppl body, written as fenced blocks:
   *
   *     feature "roll a die":
   *     say "You rolled 4"
   *     end feature
   *
   * A body is ordinary E++ and is run in the program's own scope.
   */
  function readBodies(body) {
    var bodies = {}, current = null, collected = [];
    String(body || '').split('\n').forEach(function (line) {
      var opener = /^\s*feature\s+"((?:[^"\\]|\\.)*)"\s*:\s*$/.exec(line);
      if (opener) {
        if (current !== null) bodies[current] = collected.join('\n').trim();
        current = opener[1].replace(/\\"/g, '"').toLowerCase();
        collected = [];
        return;
      }
      if (current !== null && line.trim() === 'end feature') {
        bodies[current] = collected.join('\n').trim();
        current = null;
        collected = [];
        return;
      }
      if (current !== null) collected.push(line);
    });
    if (current !== null) bodies[current] = collected.join('\n').trim();
    Object.keys(bodies).forEach(function (name) {
      if (!bodies[name]) delete bodies[name];
    });
    return bodies;
  }

  /** The fenced blocks readBodies reads. */
  function writeBodies(definition) {
    var blocks = [];
    (definition.features || []).forEach(function (feature) {
      if (!feature.body) return;
      blocks.push('feature ' + quote(feature.feature) + ':');
      blocks.push(String(feature.body).replace(/\s+$/, ''));
      blocks.push('end feature');
      blocks.push('');
    });
    return blocks.join('\n');
  }

  /** The header lines for a definition, ready to put at the top of a file. */
  function writeHeader(definition) {
    var lines = [];
    var safeName = String(definition.name || 'Library');
    if (!/^[A-Za-z][A-Za-z0-9 _-]*$/.test(safeName)) {
      throw new Error('A custom library name starts with a letter and uses letters, numbers, spaces, hyphens or underscores.');
    }
    lines.push('note [' + HEADER_MARK + ' ' + FORMAT_VERSION +
      ' name=' + quote(safeName) + ' version=' + quote(definition.version || '1.0') + ']');
    if (definition.description) {
      lines.push('note [' + HEADER_MARK + ' description=' + quote(definition.description) + ']');
    }
    if (definition.uses && definition.uses.length) {
      lines.push('note [' + HEADER_MARK + ' uses ' + definition.uses.join(', ') + ']');
    }
    (definition.features || []).forEach(function (feature) {
      var kind = KINDS.indexOf(String(feature.kind || '').toLowerCase()) === -1 ? 'function' : feature.kind.toLowerCase();
      var line = 'note [' + HEADER_MARK + ' feature ' + quote(feature.feature) + ' kind=' + kind;
      if (feature.description) line += ' description=' + quote(feature.description);
      if (feature.example) line += ' example=' + quote(feature.example);
      lines.push(line + ']');
    });
    (definition.extras || []).forEach(function (extra) {
      lines.push('note [' + extra + ']');
    });
    return lines.join('\n') + '\n';
  }

  /** A .cenppl file: the header, the feature bodies, then a program using it. */
  function buildCenppl(definition, program) {
    if (program === undefined) {
      program = 'add library ' + quote(definition.name || 'Library') + '\n' +
        'say "This file defines the library above. Put your own program under it."\n';
    }
    var parts = [writeHeader(definition), ''];
    var bodies = writeBodies(definition);
    if (bodies) parts.push(bodies, '');
    parts.push('note [This is a .cenppl file: the library definition above, then the program that uses it.]');
    parts.push('', String(program || ''));
    return parts.join('\n');
  }

  /** The library definition a .cenppl file carries, or null. */
  function readCenppl(source) {
    return readHeader(source);
  }

  /** A .cenppl without its header: the plain E++ program inside. */
  function cenpplProgram(source) {
    var definition = readHeader(source);
    if (!definition) return String(source);
    return definition.body;
  }

  // ------------------------------------------------------------------
  // Validation
  // ------------------------------------------------------------------

  /**
   * Checks a definition before anything is built or saved.
   * Returns { ok: true } or { ok: false, problems: [{ field, message }] }.
   */
  function validate(definition) {
    var problems = [];
    function problem(field, message) { problems.push({ field: field, message: message }); }

    var name = String((definition && definition.name) || '').trim();
    if (!name) problem('name', 'Give the library a name, for example: Dice.');
    else if (!/^[A-Za-z][A-Za-z0-9 _-]*$/.test(name)) {
      problem('name', 'A library name starts with a letter and uses letters, numbers, spaces, hyphens or underscores.');
    } else if (name.length > 40) {
      problem('name', 'Keep the library name to 40 characters or fewer.');
    }

    var features = (definition && definition.features) || [];
    if (!features.length) problem('features', 'A custom library needs at least one feature, or it teaches E++ nothing.');

    var seen = {};
    features.forEach(function (feature, index) {
      var label = 'Feature ' + (index + 1);
      var text = String(feature.feature || '').trim();
      if (!text) problem('features', label + ' needs words, for example: roll a die.');
      else if (text.length > 80) problem('features', label + ' is too long: keep it to 80 characters.');
      else if (seen[text.toLowerCase()]) problem('features', label + ' repeats "' + text + '".');
      else if (!/^[A-Za-z][A-Za-z0-9 '"_-]*$/.test(text)) {
        problem('features', label + ' uses a character E++ cannot match: " of "' + text + '".');
      } else if (RESERVED_STARTS.indexOf(text.split(/\s+/)[0].toLowerCase()) !== -1) {
        problem('features', label + ' starts with "' + text.split(/\s+/)[0] +
          '", which is already an E++ statement. Start with your own word instead, ' +
          'for example: "roll a die".');
      }
      seen[text.toLowerCase()] = true;
      if (KINDS.indexOf(String(feature.kind || '').toLowerCase()) === -1) {
        problem('features', label + ' must be a function, statement, condition or value.');
      }
      if (feature.description && String(feature.description).length > 200) {
        problem('features', label + ' has a description longer than 200 characters.');
      }
    });

    var uses = (definition && (definition.uses || definition.libraryUses)) || [];
    uses.forEach(function (library) {
      if (!EPP.Libraries || !EPP.Libraries.isKnown(library)) {
        problem('uses', 'There is no library called "' + library + '" to build on.');
      }
    });

    return problems.length ? { ok: false, problems: problems } : { ok: true, problems: [] };
  }

  // ------------------------------------------------------------------
  // Sealing (.cenppl -> .lepp) and opening (.lepp -> .cenppl)
  // ------------------------------------------------------------------

  function requireVault() {
    if (!EPP.Vault) throw new Error('The project-file module (js/vault.js) is not loaded.');
    return EPP.Vault;
  }

  /** The keyring in the browser, an in-memory one everywhere else. */
  // One keyring per page, so a library saved in this tab is found again in it.
  // In the browser the store is IndexedDB, which already outlives the page.
  var SHARED_KEYRING = null;
  function defaultKeyring() {
    if (SHARED_KEYRING) return SHARED_KEYRING;
    var vault = requireVault();
    var store = (typeof indexedDB !== 'undefined')
      ? new vault.IndexedDbKeyStore()
      : new vault.MemoryKeyStore();
    SHARED_KEYRING = new vault.Keyring(store);
    return SHARED_KEYRING;
  }

  /** True when this text is a sealed library rather than a readable file. */
  function isSealed(source) {
    var vault = EPP.Vault;
    if (vault && typeof vault.looksLikeVault === 'function') return vault.looksLikeVault(source);
    // Without the vault module the only safe answer is "sealed" when the text
    // has no header at all: nothing readable is there to open.
    return !readHeader(source);
  }

  /**
   * Seals a .cenppl into a .lepp. Returns { text, key, fingerprint }.
   * The key is never stored in the file: it is kept in the Studio's IndexedDB
   * keyring, exactly like a saved project.
   */
  function seal(cenpplText, options) {
    options = options || {};
    var vault = requireVault();
    var definition = readHeader(cenpplText);
    if (!definition) throw new Error('A .lepp library has to start with its @cenppl header.');
    var checked = validate(definition);
    if (!checked.ok) {
      var first = checked.problems[0];
      throw new Error((first && first.message) || 'This library definition is not finished.');
    }
    var key = options.key ? vault.hexToBytes(options.key) : vault.generateKey();
    if (!key || key.length !== vault.KEY_LENGTH) throw new Error('A library key is 64 hexadecimal characters.');
    return {
      text: vault.saveText(cenpplText, key),
      name: definition.name,
      key: vault.bytesToHex(key),
      fingerprint: vault.fingerprint(key)
    };
  }

  /**
   * Opens a .lepp back into its .cenppl text.
   * Throws the catalogue's E056-E059 style errors when the key is wrong.
   */
  function open(leppText, keyHex, filename) {
    var vault = requireVault();
    var key = vault.hexToBytes(keyHex);
    return vault.loadText(leppText, key, filename || '<library>');
  }

  // ------------------------------------------------------------------
  // Teaching the parser a library's words
  // ------------------------------------------------------------------

  /**
   * Registers a definition in EPP.Libraries so `add library "Dice"` finds it
   * and the parser stops with "add the library first" instead of "there is no
   * library called Dice".
   */
  function register(definition, options) {
    options = options || {};
    if (!EPP.Libraries) return false;
    var name = definition.name;
    var existing = EPP.Libraries.get(name);
    if (existing && !existing.custom) return false; // never shadow a built-in
    EPP.Libraries.defineCustom({
      name: name,
      aliases: [name.toLowerCase()],
      description: definition.description || (definition.features.length + ' custom feature' +
        (definition.features.length === 1 ? '' : 's') + '.'),
      unlocks: definition.features.map(function (feature) {
        return { feature: feature.feature.toLowerCase(), kind: feature.kind || 'function' };
      }),
      example: (definition.features[0] && definition.features[0].example) || '',
      custom: true,
      source: options.source || 'cenppl',
      version: definition.version || '1.0',
      uses: (definition.uses || []).slice()
    });
    // The feature bodies, so the parser can expand `say roll a die`.
    BODIES[name] = {};
    var bodies = definition.bodies || readBodies(definition.body || '');
    definition.features.forEach(function (feature) {
      var key = String(feature.feature).toLowerCase();
      var body = feature.body || (bodies && bodies[key]);
      if (body) BODIES[name][key] = String(body);
      feature.body = body || null;
    });
    return true;
  }

  /** The body of one custom feature, or null when the library has none. */
  function bodyOf(libraryName, feature) {
    var canonical = EPP.Libraries ? EPP.Libraries.canonical(libraryName) : libraryName;
    var bodies = BODIES[canonical];
    return (bodies && bodies[String(feature).toLowerCase()]) || null;
  }

  /** Every custom feature body, for tools and tests. */
  function bodies() { return BODIES; }

  /** Forget every custom library and every body (closing a library, tests). */
  function clearCustom() {
    if (EPP.Libraries && EPP.Libraries.clearCustom) EPP.Libraries.clearCustom();
    Object.keys(BODIES).forEach(function (name) { delete BODIES[name]; });
  }

  /**
   * Splits a call's arguments on commas and `and`, respecting quotes and
   * brackets. `roll a die 6 with 2 rolls` has no separators; `shout "a", "b"`
   * has two arguments.
   */
  function splitArguments(text) {
    var parts = [], current = '', depth = 0, quote = null;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (quote) {
        current += ch;
        if (ch === quote && text[i - 1] !== '\\') quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; current += ch; continue; }
      if (ch === '(' || ch === '[') depth += 1;
      if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) { parts.push(current.trim()); current = ''; continue; }
      current += ch;
    }
    if (current.trim()) parts.push(current.trim());
    return parts.filter(function (part) { return part !== ''; });
  }

  /** `add library "Dice"` — the line a custom program needs. */
  var IMPORT_PATTERN = null;

  /** The `add library` line a .cenppl file needs for its own definition. */
  function importLine(definition) {
    return 'add library ' + quote(definition.name);
  }

  /**
   * Saves a sealed library in the browser's key store, so a Studio session can
   * open it again after a reload. One record per library, like a project.
   */
  function remember(result, options) {
    options = options || {};
    var vault = requireVault();
    var keyring = options.keyring || defaultKeyring();
    // The keyring stores keys as base64, the same as a project key.
    var record = {
      id: 'lib-' + Date.now().toString(36) + '-' + vault.bytesToHex(vault.randomBytes(3)),
      project: 'library:' + result.name,
      key: vault.base64Encode(vault.hexToBytes(result.key)),
      label: 'Library: ' + result.name,
      fingerprint: result.fingerprint,
      createdAt: new Date().toISOString()
    };
    return keyring.load().then(function () {
      keyring.records = keyring.records.concat([record]);
      return keyring.persist();
    }).then(function () {
      return { record: record, key: result.key };
    });
  }

  /** Every library key the Studio remembers, newest first. */
  async function remembered(options) {
    options = options || {};
    var keyring = options.keyring || defaultKeyring();
    var records = await keyring.load();
    return records
      .filter(function (record) { return /^library:/.test(record.project || ''); })
      .map(function (record) {
        return {
          name: String(record.project).replace(/^library:/, ''),
          key: requireVault().bytesToHex(requireVault().base64Decode(record.key)),
          fingerprint: record.fingerprint,
          createdAt: record.createdAt
        };
      });
  }

  /**
   * The libraries this browser has saved, ready to list.
   *
   * Release 1.5b2 — a saved library is a record, not just its text:
   *
   *   cenppl   the readable .cenppl, so the Creator can reopen and edit it
   *   lepp     the same library sealed, so it can be exported without asking
   *   key      the key that opens that .lepp, kept in this browser
   *   savedAt  when it was saved
   *
   * 1.5b1 stored only the text under one key per name, which lost the key on
   * reload. Now a saved library is reopened from this record, so its words run
   * again after a reload without keeping a copy of the file anywhere else.
   */
  var STORAGE_PREFIX = 'epp.library.';
  var CATALOGUE_KEY = 'epp.libraries.v2';

  function storage() {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage;
    } catch (error) {
      return null;
    }
  }

  /** One record per saved library, newest saved last. */
  function catalogue() {
    var store = storage();
    if (!store) return {};
    var raw = store.getItem(CATALOGUE_KEY);
    var parsed = null;
    try { parsed = raw ? JSON.parse(raw) : null; } catch (error) { parsed = null; }
    if (parsed && typeof parsed === 'object') return parsed;
    return migrate();
  }

  /** 1.5b1 saved bare .cenppl text; take it into the new record shape. */
  function migrate() {
    var store = storage();
    var found = {};
    if (!store) return found;
    var legacy = [];
    for (var i = 0; i < store.length; i += 1) {
      var key = store.key(i);
      if (key && key.indexOf(STORAGE_PREFIX) === 0) legacy.push(key.slice(STORAGE_PREFIX.length));
    }
    legacy.forEach(function (name) {
      var text = store.getItem(STORAGE_PREFIX + name);
      if (!text) return;
      found[name] = { name: name, cenppl: text, lepp: '', key: '', savedAt: '' };
      store.removeItem(STORAGE_PREFIX + name);
    });
    if (legacy.length) writeCatalogue(found);
    return found;
  }

  function writeCatalogue(records) {
    var store = storage();
    if (!store) return false;
    try {
      store.setItem(CATALOGUE_KEY, JSON.stringify(records));
      return true;
    } catch (error) {
      // A full quota must not lose the library in memory: the caller still has
      // the record, and says so in the dialog.
      return false;
    }
  }

  /** Saves (or replaces) one library. Returns the record, or null with no storage. */
  function saveRecord(record) {
    var store = storage();
    if (!store) return null;
    var records = catalogue();
    var name = String(record.name || '').trim();
    if (!name) return null;
    records[name] = {
      name: name,
      cenppl: String(record.cenppl || ''),
      lepp: String(record.lepp || ''),
      key: String(record.key || ''),
      savedAt: new Date().toISOString()
    };
    writeCatalogue(records);
    return records[name];
  }

  /** The record for one saved library, or null. */
  function readRecord(name) {
    var records = catalogue();
    return records[String(name || '').trim()] || null;
  }

  /** Every saved library, newest first. */
  function listRecords() {
    var records = catalogue();
    return Object.keys(records)
      .map(function (name) { return records[name]; })
      .filter(function (record) { return record && (record.cenppl || record.lepp); })
      .sort(function (a, b) { return String(b.savedAt || '').localeCompare(String(a.savedAt || '')); });
  }

  function removeRecord(name) {
    var store = storage();
    if (!store) return false;
    var records = catalogue();
    delete records[String(name || '').trim()];
    writeCatalogue(records);
    return true;
  }

  // The 1.5b1 calls, kept so nothing that used them breaks: they are the text
  // of one record rather than a bare string.
  function saveLocal(name, cenpplText) {
    return !!saveRecord({ name: name, cenppl: cenpplText });
  }

  function readLocal(name) {
    var record = readRecord(name);
    return record ? record.cenppl : null;
  }

  function listLocal() {
    return listRecords().map(function (record) { return record.name; });
  }

  function removeLocal(name) {
    return removeRecord(name);
  }

  var CustomLibraries = {
    FORMAT_VERSION: FORMAT_VERSION,
    HEADER_MARK: HEADER_MARK,
    KINDS: KINDS,
    readHeader: readHeader,
    writeHeader: writeHeader,
    buildCenppl: buildCenppl,
    readCenppl: readCenppl,
    readBodies: readBodies,
    writeBodies: writeBodies,
    cenpplProgram: cenpplProgram,
    validate: validate,
    isSealed: isSealed,
    seal: seal,
    open: open,
    remember: remember,
    remembered: remembered,
    defaultKeyring: defaultKeyring,
    RESERVED_STARTS: RESERVED_STARTS,
    saveRecord: saveRecord,
    readRecord: readRecord,
    listRecords: listRecords,
    removeRecord: removeRecord,
    saveLocal: saveLocal,
    readLocal: readLocal,
    listLocal: listLocal,
    removeLocal: removeLocal,
    register: register,
    importLine: importLine,
    bodyOf: bodyOf,
    bodies: bodies,
    clearCustom: clearCustom,
    splitArguments: splitArguments
  };

  EPP.CustomLibraries = CustomLibraries;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CustomLibraries: CustomLibraries };
  }
})(typeof window !== 'undefined' ? window : globalThis);
