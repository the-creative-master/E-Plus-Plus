/* Find and replace in the Studio editor. Literal matching only: E++ source is
 * never treated as a regular expression, and edits flow through the editor's
 * normal input event so syntax highlighting and local saves stay in sync.
 */
(function (global) {
  'use strict';

  function init(doc) {
    doc = doc || global.document;
    if (!doc) return null;
    var editor = doc.getElementById('editor');
    var panel = doc.getElementById('editorSearch');
    var findInput = doc.getElementById('editorFindInput');
    var replaceInput = doc.getElementById('editorReplaceInput');
    var status = doc.getElementById('editorSearchStatus');
    if (!editor || !panel || !findInput || !replaceInput || !status) return null;

    var caseInput = doc.getElementById('editorFindCase');
    var active = -1;
    var matches = [];

    function collectMatches() {
      matches = [];
      active = -1;
      var query = findInput.value;
      if (!query) return matches;
      // Escape user text before using a regular expression so searches are
      // literal (and metacharacters such as `[` never become syntax errors).
      var escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var flags = caseInput && caseInput.checked ? 'g' : 'gi';
      var expression = new RegExp(escaped, flags);
      var match;
      while ((match = expression.exec(editor.value))) {
        matches.push(match.index);
        if (!match[0].length) expression.lastIndex++;
      }
      return matches;
    }

    function selectedMatchIndex() {
      var start = editor.selectionStart;
      var end = editor.selectionEnd;
      if (start === end) return -1;
      for (var i = 0; i < matches.length; i++) {
        if (matches[i] === start && start + findInput.value.length === end) return i;
      }
      return -1;
    }

    function updateStatus() {
      collectMatches();
      status.textContent = findInput.value
        ? (matches.length ? matches.length + (matches.length === 1 ? ' match' : ' matches') : 'No matches')
        : 'Type to find';
    }

    function selectMatch(index) {
      if (!matches.length) {
        status.textContent = findInput.value ? 'No matches' : 'Type to find';
        return false;
      }
      active = (index + matches.length) % matches.length;
      var start = matches[active];
      editor.focus();
      editor.setSelectionRange(start, start + findInput.value.length);
      status.textContent = (active + 1) + ' of ' + matches.length;
      return true;
    }

    function move(forward) {
      collectMatches();
      if (!matches.length) {
        updateStatus();
        return false;
      }
      var selected = selectedMatchIndex();
      var cursor = selected >= 0 ? selected + (forward ? 1 : -1) : -1;
      if (selected < 0) {
        if (forward) {
          cursor = matches.findIndex(function (index) { return index >= editor.selectionStart; });
        } else {
          for (var i = matches.length - 1; i >= 0; i--) {
            if (matches[i] < editor.selectionStart) { cursor = i; break; }
          }
        }
      }
      if (cursor < 0) cursor = forward ? 0 : matches.length - 1;
      return selectMatch(cursor);
    }

    function open(replace) {
      panel.hidden = false;
      panel.classList.toggle('editor-search-replacing', !!replace);
      updateStatus();
      findInput.focus();
      findInput.select();
    }

    function close() {
      panel.hidden = true;
      editor.focus();
    }

    function emitEdit() {
      var event;
      var EventConstructor = doc.defaultView && doc.defaultView.Event;
      if (typeof EventConstructor === 'function') event = new EventConstructor('input', { bubbles: true });
      else {
        event = doc.createEvent('Event');
        event.initEvent('input', true, false);
      }
      editor.dispatchEvent(event);
    }

    function replaceOne() {
      collectMatches();
      var selected = selectedMatchIndex();
      if (selected < 0) {
        if (!move(true)) return;
        collectMatches();
        selected = selectedMatchIndex();
      }
      if (selected < 0) return;
      var start = matches[selected];
      var end = start + findInput.value.length;
      editor.value = editor.value.slice(0, start) + replaceInput.value + editor.value.slice(end);
      editor.setSelectionRange(start + replaceInput.value.length, start + replaceInput.value.length);
      emitEdit();
      collectMatches();
      if (move(true)) status.textContent = 'Replaced 1 · ' + (active + 1) + ' of ' + matches.length;
      else status.textContent = 'Replaced 1 match';
    }

    function replaceAll() {
      collectMatches();
      if (!matches.length) {
        status.textContent = 'No matches to replace';
        return;
      }
      var source = editor.value;
      var query = findInput.value;
      var result = '';
      var cursor = 0;
      matches.forEach(function (index) {
        result += source.slice(cursor, index) + replaceInput.value;
        cursor = index + query.length;
      });
      result += source.slice(cursor);
      var count = matches.length;
      editor.value = result;
      editor.setSelectionRange(Math.min(result.length, editor.selectionStart), Math.min(result.length, editor.selectionStart));
      emitEdit();
      updateStatus();
      status.textContent = 'Replaced ' + count + (count === 1 ? ' match' : ' matches');
    }

    doc.getElementById('btnEditorFind').addEventListener('click', function () { open(false); });
    doc.getElementById('btnEditorSearchClose').addEventListener('click', close);
    doc.getElementById('btnEditorFindNext').addEventListener('click', function () { move(true); });
    doc.getElementById('btnEditorFindPrevious').addEventListener('click', function () { move(false); });
    doc.getElementById('btnEditorReplace').addEventListener('click', replaceOne);
    doc.getElementById('btnEditorReplaceAll').addEventListener('click', replaceAll);
    findInput.addEventListener('input', updateStatus);
    findInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        move(!event.shiftKey);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    replaceInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        replaceOne();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    if (caseInput) caseInput.addEventListener('change', updateStatus);

    editor.addEventListener('keydown', function (event) {
      if (!panel.hidden && event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        move(!event.shiftKey);
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      var key = event.key.toLowerCase();
      if (key === 'f' || key === 'h') {
        event.preventDefault();
        open(key === 'h');
      }
    });
    panel.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        var key = event.key.toLowerCase();
        if (key === 'f' || key === 'h') {
          event.preventDefault();
          event.stopPropagation();
          open(key === 'h');
        }
      }
    });

    return { open: open, close: close, next: function () { return move(true); },
      previous: function () { return move(false); }, replace: replaceOne, replaceAll: replaceAll };
  }

  var api = { init: init };
  global.EPPEditorSearch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (global.document) init(global.document);
})(typeof window !== 'undefined' ? window : globalThis);
