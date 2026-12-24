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

/* dthelpview - Help Viewer and the desktop help volumes */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  function L(t, label) { return '<a data-topic="' + t + '">' + label + '</a>'; }

  var T = {
    toc: { title: 'Desktop Help', level: 0, html: function () {
      return '<h1>Common Desktop Environment Help</h1><p>Welcome to the help volumes for the Common Desktop Environment on <b>' + CDE.HOST + '</b>, an HP Visualize C200 running HP-UX 11i (B.11.11).</p>' +
        '<h2>Getting started</h2><ul><li>' + L('intro', 'Introducing the Desktop') + '</li><li>' + L('frontpanel', 'Using the Front Panel') + '</li><li>' + L('windows', 'Working with Windows') + '</li><li>' + L('workspaces', 'Using Workspaces') + '</li><li>' + L('keyboard', 'Keyboard Shortcuts') + '</li></ul>' +
        '<h2>Desktop applications</h2><ul><li>' + L('filemanager', 'File Manager') + '</li><li>' + L('appmgr', 'Application Manager') + '</li><li>' + L('terminal', 'Terminal Emulator') + '</li><li>' + L('editor', 'Text Editor') + '</li><li>' + L('mail', 'Mailer') + '</li><li>' + L('calendar', 'Calendar') + '</li><li>' + L('calculator', 'Calculator') + '</li><li>' + L('style', 'Style Manager') + '</li><li>' + L('trash', 'Trash Can') + '</li></ul>' +
        '<h2>This workstation</h2><ul><li>' + L('c200', 'About the HP Visualize C200') + '</li><li>' + L('shutdown', 'Shutting Down and Rebooting') + '</li><li>' + L('emulator', 'About This Emulator') + '</li></ul>';
    } },
    intro: { title: 'Introducing the Desktop', level: 1, html: function () {
      return '<h1>Introducing the Desktop</h1><p>The Common Desktop Environment (CDE) provides a graphical interface to HP-UX. Its main parts are:</p>' +
        '<ul><li><b>The Front Panel</b> along the bottom of the screen, with controls for frequently used applications, the workspace switch, the clock and calendar. See ' + L('frontpanel', 'Using the Front Panel') + '.</li>' +
        '<li><b>Workspaces</b> &mdash; four virtual screens named One, Two, Three and Four. Each can have its own windows and backdrop. See ' + L('workspaces', 'Using Workspaces') + '.</li>' +
        '<li><b>The Workspace Manager</b> (dtwm), which draws the window frames and lets you move, resize, minimize and maximize windows. See ' + L('windows', 'Working with Windows') + '.</li>' +
        '<li><b>The Workspace Menu</b>: click mouse button 3 (right button) on the backdrop.</li></ul>' +
        '<h2>Things to try</h2><ol><li>Click the small arrow above the Text Editor control to open the <b>Personal Applications</b> subpanel, then click <b>Terminal</b>.</li>' +
        '<li>In the terminal type <code>uname -a</code>, <code>ioscan -f</code> or <code>bdf</code>. Type <code>help</code> to list every command.</li>' +
        '<li>Click the <b>Style Manager</b> control (the monitor with a paintbrush) and try a different color palette or backdrop.</li>' +
        '<li>Drag a file from the File Manager onto the Trash Can on the Front Panel.</li>' +
        '<li>Click the padlock to lock the display, or <b>EXIT</b> to log out.</li></ol>';
    } },
    frontpanel: { title: 'Using the Front Panel', level: 1, html: function () {
      return '<h1>Using the Front Panel</h1><p>The Front Panel is the bar at the bottom of the screen. Controls, from left to right:</p>' +
        '<table><tr><th>Control</th><th>Action</th><th>Subpanel</th></tr>' +
        '<tr><td>Clock</td><td>Shows the time. Click to start xclock.</td><td>&mdash;</td></tr>' +
        '<tr><td>Calendar</td><td>Shows today\'s date; starts the Calendar.</td><td>&mdash;</td></tr>' +
        '<tr><td>Home Folder</td><td>Opens File Manager on your home folder.</td><td>Folders: Home, Floppy, CD-ROM, Find</td></tr>' +
        '<tr><td>Text Editor</td><td>Starts the Text Editor.</td><td>Personal Applications: Terminal, Text Editor, xclock, xeyes, xload</td></tr>' +
        '<tr><td>Mailer</td><td>Starts the Mailer. Shows a letter when new mail arrives.</td><td>Mail</td></tr>' +
        '<tr><td>Lock / Workspaces / EXIT</td><td>Lock the display, switch workspaces, log out. The light flashes while an action starts.</td><td>&mdash;</td></tr>' +
        '<tr><td>Printer</td><td>Shows print jobs. Drop a file on it to print.</td><td>Personal Printers</td></tr>' +
        '<tr><td>Style Manager</td><td>Customize the desktop.</td><td>Tools: Calculator, Find File, Help</td></tr>' +
        '<tr><td>Application Manager</td><td>Browse all registered applications.</td><td>Applications</td></tr>' +
        '<tr><td>Help Manager</td><td>Opens this help.</td><td>Help</td></tr>' +
        '<tr><td>Trash Can</td><td>Drop files here to delete them.</td><td>&mdash;</td></tr></table>' +
        '<p>Double-click a workspace button to rename the workspace. Drag the handles at either end of the Front Panel to move it; the small button at top right minimizes it.</p>';
    } },
    windows: { title: 'Working with Windows', level: 1, html: function () {
      return '<h1>Working with Windows</h1><p>Every window has a frame drawn by the Workspace Manager:</p>' +
        '<ul><li><b>Window menu button</b> (top left): click for the Window menu &mdash; Restore, Move, Size, Minimize, Maximize, Lower, Occupy Workspace, Close. Double-click it to close the window.</li>' +
        '<li><b>Title bar</b>: drag to move. Double-click to maximize or restore.</li>' +
        '<li><b>Minimize button</b> (small square): turns the window into an icon on the workspace. Double-click the icon to restore it.</li>' +
        '<li><b>Maximize button</b> (large square): fills the screen.</li>' +
        '<li><b>Resize border</b>: drag an edge or corner.</li></ul>' +
        '<p>By default windows are moved as an outline (as in the original dtwm). Turn on <i>Show Contents During Move</i> in Style Manager &gt; Window to drag them opaquely. See also ' + L('keyboard', 'Keyboard Shortcuts') + '.</p>';
    } },
    workspaces: { title: 'Using Workspaces', level: 1, html: function () {
      return '<h1>Using Workspaces</h1><p>Click a workspace button in the center of the Front Panel to switch. Each workspace remembers its own backdrop (Style Manager &gt; Backdrop changes the current one).</p>' +
        '<p>To put a window in more than one workspace choose <b>Occupy Workspace...</b> or <b>Occupy All Workspaces</b> from its Window menu.</p><p>Double-click a workspace button to rename it.</p>';
    } },
    keyboard: { title: 'Keyboard Shortcuts', level: 1, html: function () {
      return '<h1>Keyboard Shortcuts</h1><table><tr><th>Keys</th><th>Action</th></tr>' +
        '<tr><td>Alt+F4</td><td>Close window</td></tr><tr><td>Alt+F3</td><td>Lower window</td></tr><tr><td>Alt+F5</td><td>Restore</td></tr>' +
        '<tr><td>Alt+F7</td><td>Move (move the mouse, click to place)</td></tr><tr><td>Alt+F8</td><td>Size</td></tr><tr><td>Alt+F9</td><td>Minimize</td></tr><tr><td>Alt+F10</td><td>Maximize / restore</td></tr>' +
        '<tr><td>Alt+Space</td><td>Window menu</td></tr><tr><td>F10, Alt+letter</td><td>Open a menu in the menu bar</td></tr><tr><td>F1</td><td>Help for the active window</td></tr>' +
        '<tr><td>Ctrl+C / Ctrl+L / Tab</td><td>(Terminal) interrupt / clear / complete</td></tr></table>' +
        '<p>Some browsers reserve a few of these keys; the Window menu always works with the mouse.</p>';
    } },
    filemanager: { title: 'File Manager', level: 1, html: function () {
      return '<h1>File Manager</h1><p>The File Manager shows the objects in a folder as icons. The row of folder icons at the top is the <i>iconic path</i>: click any of them to go there.</p>' +
        '<ul><li>Double-click a folder to open it; double-click a file to open it in the Text Editor.</li><li>Click mouse button 3 on an object for its pop-up menu (Open, Rename, Copy To, Move To, Put in Trash, Properties).</li>' +
        '<li>Drag objects onto a folder icon to move them, onto the Trash Can to delete, or onto the Printer to print.</li><li>File &gt; New Folder and New File create objects. View &gt; Show Hidden Objects shows dot files.</li></ul>' +
        '<p>Your files are kept in the browser\'s local storage, so they survive a reload.</p>';
    } },
    appmgr: { title: 'Application Manager', level: 1, html: function () {
      return '<h1>Application Manager</h1><p>The Application Manager collects the actions registered on the system into groups: <b>Desktop_Apps</b>, <b>Desktop_Tools</b>, <b>Information</b> and <b>System_Admin</b>. Double-click a group to open it and an action icon to start it.</p>';
    } },
    terminal: { title: 'Terminal Emulator', level: 1, html: function () {
      var cmds = Object.keys(CDE.shellCommands || {}).sort().join(', ');
      return '<h1>Terminal Emulator</h1><p>dtterm runs the POSIX shell <code>/usr/bin/sh</code>. The emulated shell supports pipes (<code>|</code>), lists (<code>; &amp;&amp; ||</code>), redirection (<code>&gt; &gt;&gt; &lt;</code>), variables (<code>$HOME</code>), <code>*</code> filename generation, command history (Up/Down), Tab completion and Ctrl+C.</p>' +
        '<h2>Some things to try</h2><pre>uname -a\nmodel\nioscan -f\nbdf\nswapinfo -tm\nswlist\nls -l /stand\nwhat /stand/vmunix\ncd projects; make\nps -ef | grep dt\nping j5600\nsu -          (any password)\nshutdown -r -y 0   (as root)</pre>' +
        '<h2>Commands</h2><p style="font-family:var(--mono);font-size:12px">' + CDE.esc(cmds) + '</p>';
    } },
    editor: { title: 'Text Editor', level: 1, html: function () {
      return '<h1>Text Editor</h1><p>dtpad is a simple editor. Use File &gt; Open to load a file, File &gt; Save (Ctrl+S) to write it back. Edit &gt; Find/Change searches and replaces. Options &gt; Wrap To Fit wraps long lines; Insert toggles overstrike mode.</p><p>You can drop a file from the File Manager onto the text area to open it.</p>';
    } },
    mail: { title: 'Mailer', level: 1, html: function () {
      return '<h1>Mailer</h1><p>dtmail reads your mailbox <code>/var/mail/' + CDE.esc(CDE.user ? CDE.user.name : 'user') + '</code>. Select a message in the header list to read it. Compose &gt; New Message sends mail. Mail addressed to a local user (for example <code>' + CDE.esc(CDE.user ? CDE.user.name : 'user') + '@' + CDE.HOST + '</code>) is delivered; this workstation is not connected to a network, so other mail is returned by the mail delivery system.</p>';
    } },
    calendar: { title: 'Calendar', level: 1, html: function () {
      return '<h1>Calendar</h1><p>dtcm shows your appointments by Day, Week, Month or Year. Double-click a day to see it, or click <b>Appt</b> to open the Appointment Editor, where you can Insert, Change and Delete appointments.</p>';
    } },
    calculator: { title: 'Calculator', level: 1, html: function () {
      return '<h1>Calculator</h1><p>dtcalc supports Scientific, Financial and Logical modes, binary/octal/decimal/hexadecimal bases, and degrees/radians/gradients. You can type digits and <code>+ - * / ( ) = %</code> on the keyboard; Backspace deletes, Esc clears.</p><p>Store and Recall use ten memory registers. Accuracy sets the number of decimal places (2 by default, as on the real dtcalc).</p>';
    } },
    style: { title: 'Style Manager', level: 1, html: function () {
      return '<h1>Style Manager</h1><p>Style Manager customizes the desktop:</p><ul><li><b>' + L('style-color', 'Color') + '</b> &mdash; choose a palette.</li><li><b>Font</b> &mdash; choose the size of desktop text.</li><li><b>Backdrop</b> &mdash; choose the pattern for the current workspace.</li>' +
        '<li><b>Keyboard</b>, <b>Mouse</b>, <b>Beep</b> &mdash; key click, double-click time, bell volume and tone.</li><li><b>' + L('style-screen', 'Screen') + '</b> &mdash; screen saver, screen lock, and the emulator\'s resolution and CRT effect.</li>' +
        '<li><b>Window</b> &mdash; focus policy and whether windows move as outlines.</li><li><b>Startup</b> &mdash; whether your session is resumed at login, and logout confirmation.</li></ul>';
    } },
    'style-color': { title: 'Color Palettes', level: 2, html: function () {
      return '<h1>Color Palettes</h1><p>A palette is a set of eight colors used for the active and inactive window frames, the workspace buttons and backdrops, text areas, main windows and the Front Panel. Shadow colors are calculated automatically, as Motif does. Selecting a palette shows it immediately; OK keeps it.</p><p>Installed palettes: ' + Object.keys(CDE.PALETTES).join(', ') + '.</p>';
    } },
    'style-screen': { title: 'Screen', level: 2, html: function () {
      return '<h1>Screen</h1><p>The screen saver starts after the chosen number of idle minutes. With <b>Lock with saver</b> on, you must type your password to get back to the desktop. The padlock on the Front Panel locks immediately.</p><p><b>Resolution</b>: "Fit to browser window" uses the whole browser window; "1280x1024" emulates the C200\'s standard 19-inch monitor and scales it to fit.</p>';
    } },
    trash: { title: 'Trash Can', level: 1, html: function () {
      return '<h1>Trash Can</h1><p>Objects you put in the trash are kept in <code>~/.dt/Trash</code> until you shred them. Open the Trash Can to <b>Put back</b> an object where it came from, or to <b>Shred</b> it permanently.</p>';
    } },
    dialogs: { title: 'Dialog Boxes', level: 1, html: function () {
      return '<h1>Dialog Boxes</h1><p>Dialog boxes ask for information or confirm an action. The default button has an extra border and is chosen by pressing Return. Help opens a related help topic.</p>';
    } },
    c200: { title: 'About the HP Visualize C200', level: 1, html: function () {
      return '<h1>The HP Visualize C200</h1><p>The C200 was a member of HP\'s 9000 C-class family of PA-RISC technical workstations, introduced in 1997. It was used for engineering, CAD and scientific visualization.</p>' +
        '<table><tr><td>Model</td><td>9000/780/C200</td></tr><tr><td>Processor</td><td>HP PA-8200, 200 MHz, 64-bit PA-RISC 2.0</td></tr>' +
        '<tr><td>Memory (this system)</td><td>512 MB</td></tr><tr><td>Graphics (this system)</td><td>HP VISUALIZE-fx4 (OpenGL hardware acceleration)</td></tr>' +
        '<tr><td>Disk (this system)</td><td>9 GB Fast/Wide SCSI-2, plus CD-ROM</td></tr><tr><td>Operating system</td><td>HP-UX 11i (B.11.11), 64-bit kernel</td></tr><tr><td>Desktop</td><td>Common Desktop Environment (CDE)</td></tr></table>' +
        '<p>Firmware (the Boot Console Handler) can be entered by pressing a key while the system counts down during power-up. Try it: <code>shutdown -r -y 0</code> as root, then press a key at "To discontinue, press any key".</p>';
    } },
    shutdown: { title: 'Shutting Down and Rebooting', level: 1, html: function () {
      return '<h1>Shutting Down and Rebooting</h1><p>To reboot, open a Terminal, become root with <code>su -</code> (any password works here) and type <code>shutdown -r -y 0</code>. To halt, use <code>shutdown -h -y 0</code>; the system then waits for you to "power on" again.</p>' +
        '<p>During power-on you can press any key within ten seconds to reach the Boot Console Handler (<code>Main Menu: Enter command &gt;</code>). Useful commands there: <code>bo pri</code> (boot the primary path), <code>se</code> (search for boot devices), <code>in</code> (information), <code>co</code> (configuration), <code>he</code> (help) and <code>reset</code>.</p>';
    } },
    emulator: { title: 'About This Emulator', level: 1, html: function () {
      return '<h1>About This Emulator</h1><p>This is a recreation of an HP-UX 11i CDE session on an HP Visualize C200, written in plain JavaScript, HTML5 and CSS. Nothing is sent over the network: files, settings, appointments and mail are kept in your browser\'s local storage.</p>' +
        '<h2>Login</h2><p>Log in with any user name (up to 8 lower-case characters, as on HP-UX) and any password. Use <code>root</code> to be the superuser.</p>' +
        '<h2>URL options</h2><table><tr><td><code>?fast</code></td><td>skip the firmware and kernel boot</td></tr><tr><td><code>?user=name</code></td><td>log straight in as <i>name</i></td></tr><tr><td><code>?reset</code></td><td>erase all saved state (files, settings, mail)</td></tr></table>' +
        '<p>Press Esc during boot to skip ahead. The login screen\'s <b>Options &gt; Reset Emulator</b> also clears all state.</p>';
    } }
  };
  CDE.helpTopics = T;

  CDE.registerApp('help', {
    single: true,
    reuse: function (w, opts) { if (opts && opts.topic && w.showTopic) w.showTopic(opts.topic); },
    launch: function (opts) {
      opts = opts || {};
      var hist = [], current = null;
      var order = Object.keys(T);
      var topicList = CDE.list(order.map(function (k) { return { label: k, html: '<span style="padding-left:' + (T[k].level * 16) + 'px">' + CDE.esc(T[k].title) + '</span>' }; }),
        { onSelect: function (it, i) { show(order[i]); } });
      topicList.className += ' hv-topics';
      var content = el('div', { className: 'hv-content' });
      content.addEventListener('click', function (e) {
        var a = e.target.closest('a[data-topic]');
        if (a) { e.preventDefault(); show(a.dataset.topic); }
      });
      function show(k, back) {
        if (!T[k]) k = 'toc';
        if (current && !back && current !== k) hist.push(current);
        current = k;
        content.innerHTML = T[k].html();
        content.scrollTop = 0;
        topicList.select(order.indexOf(k), true);
        if (win) { win.setTitle('Help Viewer - ' + T[k].title); win.args = { topic: k }; }
        backBtn.disabled = !hist.length;
      }
      var backBtn = CDE.button('Backtrack', function () { if (hist.length) show(hist.pop(), true); });
      var nav = el('div', { className: 'hv-nav' }, backBtn,
        CDE.button('History...', function () {
          CDE.dialog.message({ title: 'Help - History', message: (hist.concat([current])).map(function (k) { return T[k].title; }).join('\n'), parent: win });
        }),
        CDE.button('Index...', function () {
          CDE.dialog.prompt({ title: 'Help - Index Search', message: 'Search the help topics for:', parent: win }).then(function (q) {
            if (!q) return;
            var hit = order.filter(function (k) { var d = el('div', { html: T[k].html() }); return (T[k].title + ' ' + d.textContent).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
            if (!hit.length) { CDE.dialog.message({ title: 'Help - Index', message: 'No topics contain "' + q + '".', parent: win }); return; }
            show(hit[0]);
          });
        }),
        CDE.button('Top Level', function () { show('toc'); }));
      var body = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, topicList, content, nav);
      var win = CDE.wm.create({
        title: 'Help Viewer', icon: 'help', app: 'help', helpTopic: 'toc',
        width: opts.w || 600, height: opts.h || 560, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 360, minHeight: 300,
        menubar: [
          { label: '&File', items: [
            { label: '&Print...', action: function () { CDE.launch('printer', { file: 'Help: ' + T[current].title, print: true }); } },
            { label: '&New Window', disabled: true },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
          ] },
          { label: '&Edit', items: [{ label: '&Copy', action: function () { document.execCommand('copy'); } }] },
          { label: '&Search', items: [{ label: '&Index...', action: function () { nav.children[2].click(); } }] },
          { label: '&Navigate', items: [
            { label: '&Backtrack', action: function () { backBtn.click(); } },
            { label: '&Home Topic', action: function () { show('toc'); } },
            { label: '&Top Level', action: function () { show('toc'); } }
          ] },
          { label: '&Help', items: [{ label: '&Using Help', action: function () { show('dialogs'); } }, { label: '&About Help Viewer', action: function () { CDE.dialog.message({ title: 'Help Viewer', message: 'dthelpview\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }] }
        ],
        content: body
      });
      win.showTopic = function (k) { show(k); };
      show(opts.topic || (opts.args && opts.args.topic) || 'toc');
      return win;
    }
  });
})(window.CDE);
