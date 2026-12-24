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

/* Print Manager, SAM and assorted small actions */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var jobs = [];
  var jobId = 100;

  CDE.registerApp('printer', {
    single: false,
    launch: function (opts) {
      opts = opts || {};
      if (opts.print) return printDialog(opts.file);
      var existing = CDE.wm.windows.filter(function (w) { return w.app === 'printer'; })[0];
      if (existing) { existing.restore(); existing.focus(); return existing; }
      var list = CDE.list([]);
      list.style.flex = '1'; list.style.margin = '4px 8px';
      var status = el('div', { className: 'statusbar' });
      function render() {
        list.setItems(jobs.length ? jobs.map(function (j) { return { label: '', html: '<span class="mono">lp-' + j.id + '  ' + CDE.esc(CDE.user.name) + '  ' + CDE.esc(j.name) + '  ' + j.state + '</span>' }; }) : ['(no print jobs)']);
        status.textContent = 'lp: ' + (jobs.length ? jobs.length + ' job(s)' : 'idle') + '   Device: /dev/c1t0d0_lp  (HP LaserJet 5Si on parallel port)';
      }
      var onJobs = function () { render(); };
      CDE.on('print-jobs', onJobs);
      var content = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } },
        el('div', { className: 'row', style: { padding: '8px 10px 0' } }, CDE.icon('printer', 32), el('div', { className: 'lbl-b', text: 'lp (default printer)' })), list, status);
      render();
      return CDE.wm.create({
        title: 'Printer Jobs', icon: 'printer', app: 'printer', width: opts.w || 420, height: opts.h || 260, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min,
        menubar: [
          { label: '&Printers', items: [{ label: '&Find...', action: function () { CDE.dialog.message({ title: 'Find Printers', message: 'Printers found: lp' }); } }, '-', { label: '&Close', action: function () { CDE.wm.active && CDE.wm.active.close(); } }] },
          { label: '&Selected', items: [{ label: '&Cancel', action: function () { var i = list.selectedIndex(); if (i >= 0 && jobs[i]) { jobs.splice(i, 1); render(); } } }] },
          { label: '&View', items: [{ label: '&Update', action: render }] },
          { label: '&Help', items: [{ label: '&Overview', action: function () { CDE.launch('help', { topic: 'frontpanel' }); } }] }
        ],
        content: content,
        onClose: function () { CDE.off('print-jobs', onJobs); }
      });
    }
  });

  function printDialog(file) {
    var copies = CDE.field('1', { width: '50px' });
    var banner = CDE.field(file ? String(file).split('/').pop() : '', { width: '100%' });
    var dlg;
    var form = el('div', { className: 'dlg-form', style: { width: '360px' } },
      el('div', { html: '<b>File:</b> ' + CDE.esc(file || '(none)') }),
      el('div', { className: 'row' }, el('label', { text: 'Printer:', style: { width: '90px' } }), CDE.optionMenu(['lp'], 'lp')),
      el('div', { className: 'row' }, el('label', { text: 'Copies:', style: { width: '90px' } }), copies),
      el('div', { className: 'row' }, el('label', { text: 'Banner Title:', style: { width: '90px' } }), banner),
      CDE.toggle('Print Page Numbers', true));
    var row = el('div', { className: 'btnrow' },
      CDE.button('Print', function () {
        var id = ++jobId;
        jobs.push({ id: id, name: file || 'untitled', state: 'printing' });
        CDE.emit('print-jobs');
        dlg.close(true);
        CDE.emit('printing', true);
        setTimeout(function () { jobs = jobs.filter(function (j) { return j.id !== id; }); CDE.emit('print-jobs'); CDE.emit('printing', false); }, 6000);
        CDE.dialog.message({ title: 'Print', message: 'request id is lp-' + id + ' (1 file)' });
      }, { dflt: true }),
      CDE.button('Cancel', function () { dlg.close(true); }),
      CDE.button('Help', function () { CDE.launch('help', { topic: 'frontpanel' }); }));
    dlg = CDE.wm.create({ title: 'Print', icon: 'printer', dialog: true, autoSize: true, center: true,
      content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
    return dlg;
  }

  /* SAM - System Administration Manager */
  CDE.registerApp('sam', {
    single: true,
    launch: function (opts) {
      opts = opts || {};
      if (!CDE.user || CDE.user.uid !== 0) {
        CDE.dialog.message({ type: 'error', title: 'SAM', message: 'You must be the superuser (root) to run SAM.\n\nLog in as root, or run "su -" and then "sam"\nin a Terminal.' });
        return null;
      }
      var areas = ['Accounts for Users and Groups', 'Auditing and Security', 'Backup and Recovery', 'Disks and File Systems', 'Display', 'Kernel Configuration', 'Networking and Communications', 'Performance Monitors', 'Peripheral Devices', 'Printers and Plotters', 'Process Management', 'Resource Management', 'Routine Tasks', 'Run SAM on Remote Systems', 'Software Management', 'Time'];
      var icons = ['home', 'lock', 'floppy', 'cdrom', 'screen', 'sam', 'globe', 'perf', 'keyboard', 'printer', 'exec', 'appgroup', 'calendar', 'terminal', 'appmgr', 'clock'];
      var iv = el('div', { className: 'iconview' });
      areas.forEach(function (a, i) {
        var fi = el('div', { className: 'fi' }, el('div', { className: 'fimg', html: CDE.iconSvg(icons[i], 34) }), el('div', { className: 'fname', text: a, style: { whiteSpace: 'normal', maxWidth: '110px' } }));
        fi.style.width = '118px';
        fi.addEventListener('dblclick', function () {
          if (a === 'Performance Monitors') { CDE.launch('xload'); return; }
          if (a === 'Peripheral Devices') { CDE.launch('terminal', { run: 'ioscan -f' }); return; }
          if (a === 'Kernel Configuration') { CDE.launch('terminal', { run: 'kmtune' }); return; }
          if (a === 'Disks and File Systems') { CDE.launch('terminal', { run: 'bdf' }); return; }
          if (a === 'Software Management') { CDE.launch('terminal', { run: 'swlist' }); return; }
          CDE.dialog.message({ type: 'info', title: 'SAM - ' + a, message: 'The "' + a + '" functional area is\nnot available in this emulator.' });
        });
        fi.addEventListener('pointerdown', function () { Array.prototype.forEach.call(iv.children, function (c) { c.classList.remove('sel'); }); fi.classList.add('sel'); });
        iv.appendChild(fi);
      });
      var content = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0', padding: '2px' } },
        el('div', { className: 'pad', text: 'SAM Areas', style: { fontWeight: 'bold', padding: '4px 8px' } }), iv,
        el('div', { className: 'statusbar', text: areas.length + ' of ' + areas.length + ' selected (16 areas)' }));
      var w = CDE.wm.create({
        title: 'System Administration Manager (' + CDE.HOST + ')', icon: 'sam', app: 'sam', width: 640, height: 480, x: opts.x, y: opts.y,
        menubar: [
          { label: '&File', items: [{ label: '&Exit', action: function () { w.close(); } }] },
          { label: '&View', items: [{ label: '&Large Icons', radio: true }] },
          { label: '&Options', items: [{ label: '&Refresh', action: function () {} }] },
          { label: '&Actions', items: [{ label: '&Open', disabled: true }] },
          { label: '&Help', items: [{ label: '&Overview', action: function () { CDE.launch('help', { topic: 'c200' }); } }] }
        ],
        content: content
      });
      return w;
    }
  });

  CDE.registerApp('releasenotes', {
    launch: function () {
      var p = '/usr/share/doc/11iRelNotes.txt';
      if (!CDE.fs.exists(p)) {
        CDE.fs.mkdir('/usr/share/doc', true);
        CDE.fs.write(p, 'HP-UX 11i Release Notes (excerpt)\n=================================\n\nHP-UX 11i (B.11.11) was released in December 2000.\n\nOperating Environments\n  * HP-UX 11i Operating Environment (OE)\n  * HP-UX 11i Enterprise OE\n  * HP-UX 11i Mission Critical OE\n  * HP-UX 11i Technical Computing OE (workstations)\n\nDesktop\n  * The Common Desktop Environment (CDE) is the default desktop.\n  * Motif 2.1 runtime is included.\n\nWorkstation support\n  * C-class (C160, C180, C200, C240, C360, C3000...), B-class, J-class.\n  * VISUALIZE fx graphics with OpenGL 1.1.\n\nFile systems\n  * VxFS (JFS) 3.3 is the default for new file systems.\n\nSee /usr/share/doc for the complete release notes.\n');
      }
      CDE.launch('editor', { file: p });
    }
  });
  function info(name, title, msg, type) { CDE.registerApp(name, { launch: function () { CDE.dialog.message({ type: type || 'info', title: title, message: msg }); } }); }
  info('iconeditor', 'Icon Editor', 'dticon: Icon Editor\n\nThe Icon Editor is not installed\nin this emulator.', 'error');
  info('createaction', 'Create Action', 'dtcreate: Create Action\n\nThe action database on this system is read-only.\nUse $HOME/.dt/types to add personal actions.');
  info('spell', 'Check Spelling', 'Drop a text file on this action to check\nits spelling.  (No file was dropped.)');
  info('compress', 'Compress File', 'Drop a file on this action to compress it\nwith compress(1).');
  info('glance', 'GlancePlus', 'gpm: GlancePlus trial period has expired.\n\nContact your HP sales representative to\npurchase a GlancePlus license.', 'error');
  info('swinstall', 'Software Install', 'swinstall: No software depot is available.\n\nInsert the HP-UX 11i Application CD in\n/dev/dsk/c1t2d0 and try again.', 'warning');
  CDE.registerApp('reloadactions', { launch: function () { CDE.busy(1500); setTimeout(function () { CDE.dialog.message({ title: 'Reload Actions', message: 'The action and data type databases have\nbeen reloaded.' }); }, 1500); } });
  CDE.registerApp('reloadapps', { launch: function () { CDE.busy(1500); CDE.fs.buildAppManager(CDE.user); } });
  CDE.registerApp('ioscan', { launch: function () { CDE.launch('terminal', { run: 'ioscan -f' }); } });
  CDE.registerApp('kmtune', { launch: function () { CDE.launch('terminal', { run: 'kmtune' }); } });
})(window.CDE);
