/*
 * MIT License
 *
 * Copyright (c) 2026 Mark Kolich
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/* dtpad - Text Editor */
(function (CDE) {
  'use strict';
  var el = CDE.el, fs = CDE.fs;

  CDE.registerApp('editor', {
    launch: function (opts) {
      opts = opts || {};
      var file = opts.file || (opts.args && opts.args.file) || null;
      var dirty = false, wrap = false, statusOn = true, overstrike = false;
      var undo = [], win;
      var ta = el('textarea', { className: 'field dtpad-text', spellcheck: false, wrap: 'off' });
      var stLine = el('span', { text: 'Line: 1' });
      var stMsg = el('span', { style: { marginLeft: '20px', flex: '1' } });
      var stMode = el('span', { text: 'INS' });
      var status = el('div', { className: 'statusbar', style: { display: 'flex' } }, stLine, stMsg, stMode);
      var body = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0', padding: '2px' } }, ta, status);

      function title() { return 'Text Editor - ' + (file ? fs.basename(file) : '(UNTITLED)'); }
      function setDirty(d) { dirty = d; }
      function load(p) {
        try {
          var st = fs.stat(p);
          if (st && st.binary) { ta.value = ''; msg('Cannot edit binary file ' + p); return; }
          ta.value = st ? fs.read(p) : '';
          file = p;
          setDirty(false); undo = [];
          if (win) { win.setTitle(title()); win.args = { file: file }; }
          msg(st ? '' : 'New file');
          ta.setSelectionRange(0, 0);
          ta.scrollTop = 0;
        } catch (e) { msg(e.message); }
        updateLine();
      }
      ta._open = function (p) { confirmDiscard().then(function (ok) { if (ok) load(p); }); };
      function msg(m) { stMsg.textContent = m || ''; }
      function updateLine() {
        var v = ta.value.slice(0, ta.selectionStart);
        var line = v.split('\n').length, col = v.length - v.lastIndexOf('\n');
        stLine.textContent = 'Line: ' + line + '   Col: ' + col;
      }
      function save(p) {
        p = p || file;
        if (!p) return saveAs();
        try {
          fs.write(p, ta.value);
          file = p; setDirty(false);
          win.setTitle(title()); win.args = { file: file };
          msg('File ' + fs.basename(p) + ' saved.');
          return Promise.resolve(true);
        } catch (e) {
          CDE.dialog.message({ type: 'error', title: 'Text Editor - Error', message: 'Unable to save ' + p + '.\n' + e.message, parent: win });
          return Promise.resolve(false);
        }
      }
      function saveAs() {
        return CDE.dialog.file({ mode: 'save', title: 'Text Editor - Save As', dir: file ? fs.dirname(file) : CDE.user.home, name: file ? fs.basename(file) : 'Untitled.txt', parent: win }).then(function (p) {
          if (!p) return false;
          if (fs.exists(p) && p !== file) {
            return CDE.dialog.message({ type: 'warning', title: 'Text Editor - Save As', message: 'The file ' + p + ' already exists.\n\nReplace the existing file?', buttons: ['OK', 'Cancel'], parent: win }).then(function (b) { return b === 'OK' ? save(p) : false; });
          }
          return save(p);
        });
      }
      function confirmDiscard() {
        if (!dirty) return Promise.resolve(true);
        return CDE.dialog.message({ type: 'question', title: 'Text Editor - Save', message: 'The current file has unsaved changes.\n\nSave changes to ' + (file ? fs.basename(file) : '(UNTITLED)') + '?', buttons: ['Yes', 'No', 'Cancel'], parent: win }).then(function (b) {
          if (b === 'Yes') return save();
          return b === 'No';
        });
      }
      function snapshot() { undo.push(ta.value); if (undo.length > 100) undo.shift(); }
      function exec(cmd) { ta.focus(); try { document.execCommand(cmd); } catch (e) {} }

      ta.addEventListener('input', function () { setDirty(true); updateLine(); });
      ta.addEventListener('keydown', function (e) {
        if (e.key === 'Insert') { overstrike = !overstrike; stMode.textContent = overstrike ? 'OVR' : 'INS'; e.preventDefault(); return; }
        if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); return; }
        if (overstrike && e.key.length === 1 && !e.ctrlKey && !e.metaKey && ta.selectionStart === ta.selectionEnd) {
          var s = ta.selectionStart;
          if (ta.value.charAt(s) && ta.value.charAt(s) !== '\n') { ta.setSelectionRange(s, s + 1); }
        }
        if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '\t'); }
        if (!e.metaKey && !e.ctrlKey && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) { if (!ta._snapT) snapshot(); clearTimeout(ta._snapT); ta._snapT = setTimeout(function () { ta._snapT = null; }, 800); }
      });
      ta.addEventListener('keyup', updateLine);
      ta.addEventListener('pointerup', updateLine);

      function findChange() {
        var findF = CDE.field('', { width: '100%' }), repF = CDE.field('', { width: '100%' });
        var dlg;
        function find() {
          var q = findF.value; if (!q) return false;
          var from = ta.selectionEnd, i = ta.value.indexOf(q, from);
          if (i < 0) i = ta.value.indexOf(q);
          if (i < 0) { CDE.beep(); dmsg.textContent = 'String not found.'; return false; }
          dmsg.textContent = '';
          ta.focus(); ta.setSelectionRange(i, i + q.length);
          var before = ta.value.slice(0, i).split('\n').length;
          ta.scrollTop = Math.max(0, (before - 5) * 15);
          return true;
        }
        function change() {
          var q = findF.value;
          if (ta.value.slice(ta.selectionStart, ta.selectionEnd) === q && q) { snapshot(); ta.setRangeText(repF.value, ta.selectionStart, ta.selectionEnd, 'end'); setDirty(true); }
          find();
        }
        function changeAll() {
          var q = findF.value; if (!q) return;
          snapshot();
          var n = ta.value.split(q).length - 1;
          ta.value = ta.value.split(q).join(repF.value);
          setDirty(true);
          dmsg.textContent = n + ' occurrence(s) changed.';
        }
        var dmsg = el('div', { style: { minHeight: '16px' } });
        var form = el('div', { className: 'dlg-form', style: { width: '380px' } }, el('label', { text: 'Find:' }), findF, el('label', { text: 'Change To:' }), repF, dmsg);
        findF.addEventListener('keydown', function (e) { if (e.key === 'Enter') find(); });
        var row = el('div', { className: 'btnrow' },
          CDE.button('Find', find, { dflt: true }), CDE.button('Change', change), CDE.button('Change All', changeAll),
          CDE.button('Close', function () { dlg.close(true); }), CDE.button('Help', function () { CDE.launch('help', { topic: 'editor' }); }));
        dlg = CDE.wm.create({ title: 'Text Editor - Find/Change', icon: 'find', dialog: true, autoSize: true, parent: win,
          content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
        var s = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        if (s && s.indexOf('\n') < 0) findF.value = s;
        setTimeout(function () { findF.focus(); findF.select(); }, 30);
      }

      function insertFile() {
        CDE.dialog.file({ title: 'Text Editor - Include', dir: file ? fs.dirname(file) : CDE.user.home, parent: win }).then(function (p) {
          if (!p) return;
          try { snapshot(); ta.setRangeText(fs.read(p), ta.selectionStart, ta.selectionEnd, 'end'); setDirty(true); } catch (e) { msg(e.message); }
        });
      }

      var menubar = [
        { label: '&File', items: [
          { label: '&New', action: function () { confirmDiscard().then(function (ok) { if (ok) { ta.value = ''; file = null; setDirty(false); win.setTitle(title()); win.args = {}; msg(''); } }); } },
          { label: '&Open...', action: function () { confirmDiscard().then(function (ok) { if (!ok) return; CDE.dialog.file({ title: 'Text Editor - Open', dir: file ? fs.dirname(file) : CDE.user.home, parent: win }).then(function (p) { if (p) load(p); }); }); } },
          { label: '&Include...', action: insertFile },
          '-',
          { label: '&Save', accel: 'Ctrl+S', action: function () { save(); } },
          { label: 'Save &As...', action: saveAs },
          { label: '&Print...', action: function () { CDE.launch('printer', { file: file || '(UNTITLED)', print: true }); } },
          '-',
          { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
        ] },
        { label: '&Edit', items: [
          { label: '&Undo', accel: 'Ctrl+Z', action: function () { if (undo.length) { ta.value = undo.pop(); setDirty(true); } else CDE.beep(); } },
          '-',
          { label: 'Cu&t', accel: 'Ctrl+X', action: function () { exec('cut'); } },
          { label: '&Copy', accel: 'Ctrl+C', action: function () { exec('copy'); } },
          { label: '&Paste', accel: 'Ctrl+V', action: function () {
            if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { snapshot(); ta.focus(); ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); setDirty(true); }).catch(function () { exec('paste'); });
            else exec('paste');
          } },
          { label: 'C&lear', action: function () { snapshot(); var s = ta.selectionStart, e2 = ta.selectionEnd; ta.setRangeText(ta.value.slice(s, e2).replace(/[^\n]/g, ' '), s, e2, 'end'); setDirty(true); } },
          { label: '&Delete', action: function () { snapshot(); ta.setRangeText('', ta.selectionStart, ta.selectionEnd, 'end'); setDirty(true); } },
          '-',
          { label: 'Select &All', accel: 'Ctrl+/', action: function () { ta.focus(); ta.select(); } },
          { label: '&Find/Change...', accel: 'Ctrl+F', action: findChange },
          { label: 'Check &Spelling...', action: function () { CDE.dialog.message({ type: 'info', title: 'Text Editor - Spell', message: 'No spelling errors found.\n\n(Your words are perfect.)', parent: win }); } }
        ] },
        { label: 'F&ormat', items: [
          { label: '&Settings...', action: function () { CDE.dialog.message({ title: 'Text Editor - Format Settings', message: 'Left Margin: 0\nRight Margin: 72\nAlignment: Left Align', parent: win }); } },
          { label: '&Paragraph', action: function () {
            snapshot();
            var s = ta.selectionStart, e2 = ta.selectionEnd; if (s === e2) { s = 0; e2 = ta.value.length; }
            var txt = ta.value.slice(s, e2).split(/\n\s*\n/).map(function (p) {
              var words = p.replace(/\s+/g, ' ').trim().split(' '), lines = [], cur = '';
              words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 72) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
              if (cur) lines.push(cur);
              return lines.join('\n');
            }).join('\n\n');
            ta.setRangeText(txt, s, e2, 'select'); setDirty(true);
          } },
          { label: '&All', action: function () { ta.select(); } }
        ] },
        { label: 'O&ptions', items: function () { return [
          { label: '&Overstrike', check: overstrike, action: function () { overstrike = !overstrike; stMode.textContent = overstrike ? 'OVR' : 'INS'; } },
          { label: '&Wrap To Fit', check: wrap, action: function () { wrap = !wrap; ta.classList.toggle('wrap', wrap); ta.setAttribute('wrap', wrap ? 'soft' : 'off'); } },
          { label: '&Status Line', check: statusOn, action: function () { statusOn = !statusOn; status.style.display = statusOn ? 'flex' : 'none'; } },
          { label: '&Backup on Save', check: false, disabled: true }
        ]; } },
        { label: '&Help', items: [
          { label: '&Overview', action: function () { CDE.launch('help', { topic: 'editor' }); } },
          { label: '&Table of Contents', action: function () { CDE.launch('help', { topic: 'toc' }); } },
          '-',
          { label: '&About Text Editor', action: function () { CDE.dialog.message({ title: 'Text Editor', message: 'dtpad\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }
        ] }
      ];

      win = CDE.wm.create({
        title: title(), icon: 'editor', app: 'editor', args: { file: file }, helpTopic: 'editor',
        width: opts.w || 620, height: opts.h || 480, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min,
        minWidth: 260, minHeight: 160,
        menubar: menubar, content: body,
        onFocus: function () { setTimeout(function () { ta.focus({ preventScroll: true }); }, 0); },
        onCloseRequest: function () { return confirmDiscard(); },
        onKey: function (e) {
          if ((e.ctrlKey || e.metaKey) && e.key === 'f') { findChange(); return true; }
          return false;
        }
      });
      if (file) load(file); else { updateLine(); }
      setTimeout(function () { ta.focus(); }, 0);
      return win;
    }
  });
})(window.CDE);
