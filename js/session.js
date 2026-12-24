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

/* Power-on, firmware (PDC/BCH), ISL, kernel boot, dtlogin, dtsession, lock, screen saver, shutdown */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var $ = function (id) { return document.getElementById(id); };

  var session = CDE.session = { locked: false, active: false, rootColor: null };

  /* ================= Text console ================= */
  var con = {
    skip: false,
    keyHandler: null,
    show: function () {
      $('console').hidden = false; $('login').hidden = true; $('desktop').hidden = true;
      $('console').innerHTML = '';
      con.out = el('span', { className: 'con-out' });
      con.line = el('span');
      $('console').appendChild(con.out);
      $('console').appendChild(con.line);
      con.hint = el('div', { className: 'hint', text: 'Esc: skip boot' });
      $('console').appendChild(con.hint);
    },
    write: function (s) {
      con.out.appendChild(document.createTextNode(s));
      // keep the console to a screenful, like a glass TTY
      var c = $('console');
      while (c.scrollHeight > c.clientHeight + 4 && con.out.firstChild) {
        var t = con.out.firstChild;
        if (t.nodeType === 3) {
          var nl = t.data.indexOf('\n');
          if (nl >= 0 && nl < t.data.length - 1) t.deleteData(0, nl + 1); else con.out.removeChild(t);
        } else con.out.removeChild(t);
      }
    },
    clear: function () { con.out.textContent = ''; con.line.textContent = ''; },
    delay: function (ms) { return con.skip ? Promise.resolve() : CDE.wait(ms); },
    lines: function (text, per) {
      var arr = text.split('\n');
      var p = Promise.resolve();
      arr.forEach(function (l, i) { p = p.then(function () { con.write(l + (i < arr.length - 1 ? '\n' : '')); return con.delay(per == null ? 20 : per); }); });
      return p;
    },
    readLine: function (prompt, opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var buf = '';
        function render() { con.line.innerHTML = CDE.esc(prompt) + CDE.esc(opts.silent ? '' : buf) + '<span class="tcur"> </span>'; }
        render();
        con.keyHandler = function (e) {
          if (e.key === 'Enter') { con.keyHandler = null; con.line.textContent = ''; con.write(prompt + (opts.silent ? '' : buf) + '\n'); resolve(buf); }
          else if (e.key === 'Backspace') { buf = buf.slice(0, -1); render(); }
          else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { buf += e.key; render(); }
          else return;
          e.preventDefault();
        };
      });
    },
    waitKey: function (ms) {
      return new Promise(function (resolve) {
        var t = setTimeout(function () { con.keyHandler = null; session.abortWait = null; resolve(null); }, ms);
        session.abortWait = function () { clearTimeout(t); con.keyHandler = null; session.abortWait = null; resolve(null); };
        con.keyHandler = function (e) { if (e.key === 'Escape') return; clearTimeout(t); con.keyHandler = null; session.abortWait = null; e.preventDefault(); resolve(e.key); };
      });
    }
  };
  document.addEventListener('keydown', function (e) {
    if ($('console').hidden) return;
    if (e.key === 'Escape' && session.booting) { con.skip = true; if (session.abortWait) session.abortWait(); e.preventDefault(); return; }
    if (con.keyHandler) con.keyHandler(e);
  });

  function dots(label, status) {
    var w = 66;
    var s = '    ' + label + ' ';
    while (s.length < w) s += '.';
    return s + ' ' + status;
  }

  /* ================= Boot ================= */
  var PDC = [
    '',
    '                       Firmware Version  5.3',
    '',
    'Duplex Console IO Dependent Code (IODC) revision 1',
    '',
    '------------------------------------------------------------------------------',
    '   (c) Copyright 1995-2000, Hewlett-Packard Company, All rights reserved',
    '------------------------------------------------------------------------------',
    '',
    '  Processor   Speed            State           CoProcessor State  Cache Size',
    '  Number                                       State              Inst    Data',
    '  ---------  --------   ---------------------  -----------------  ------------',
    '      0      200 MHz    Active                 Functional         512 KB   1 MB',
    '',
    '  Central Bus Speed (in MHz)  :        120',
    '  Available Memory            :     524288  KB',
    '  Good Memory Required        :      21876  KB',
    '',
    '   Primary boot path:    FWSCSI.6.0',
    '   Alternate boot path:  LAN.0.0.0.0.0.0',
    '   Console path:         GRAPHICS(1)',
    '   Keyboard path:        PS2',
    '',
    ''
  ].join('\n');
  var BCH_MENU = [
    '',
    '---- Main Menu ---------------------------------------------------------------',
    '',
    '     Command                           Description',
    '     -------                           -----------',
    '     BOot [PRI|ALT|<path>]             Boot from specified path',
    '     PAth [PRI|ALT] [<path>]           Display or modify a path',
    '     SEArch [DIsplay|IPL] [<path>]     Search for boot devices',
    '',
    '     COnfiguration menu                Displays or sets boot values',
    '     INformation menu                  Displays hardware information',
    '     SERvice menu                      Displays service commands',
    '',
    '     DIsplay                           Redisplay the current menu',
    '     HElp [<menu>|<command>]           Display help for menu or command',
    '     RESET                             Restart the system',
    '----',
    ''
  ].join('\n');

  function kernelText() {
    return [
      '',
      'Boot',
      ': disk(10/0.6.0.0.0.0.0;0)/stand/vmunix',
      '10018816 + 1753088 + 2185464 start 0x1f4e68',
      '',
      'alloc_pdc_pages: Relocating PDC from 0xfffffff0fff80000 to 0x3fb01000.',
      'gate64: sysvec_vaddr = 0xc0002000 for 2 pages',
      'NOTICE: nfs3_link(): File system was registered at index 3.',
      'NOTICE: autofs_link(): File system was registered at index 6.',
      'NOTICE: cachefs_link(): File system was registered at index 7.',
      '',
      '    System Console is on the ITE',
      'Entering cifs_init...',
      'Initialization finished successfully... slot is 9',
      'Logical volume 64, 0x3 configured as ROOT',
      'Logical volume 64, 0x2 configured as SWAP',
      'Logical volume 64, 0x2 configured as DUMP',
      '    Swap device table:  (start & size given in 512-byte blocks)',
      '        entry 0 - major is 64, minor is 0x2; start = 0, size = 1048576',
      '    Dump device table:  (start & size given in 1-Kbyte blocks)',
      '        entry 00000000 - major is 31, minor is 0x6000; start = 314208, size = 524288',
      'Starting the STREAMS daemons-phase 1',
      'Create STCP device files',
      '          $Revision: vmunix:    vw: -proj    selectors: CUPI80_BL2000_1108 -c \'Vw for CUPI80_BL2000_1108 build\' -- cupi80_bl2000_1108 \'CUPI80_BL2000_1108\'  Wed Nov  8 19:05:38 PST 2000 $',
      'Memory Information:',
      '    physical page size = 4096 bytes, logical page size = 4096 bytes',
      '    Physical: 524288 Kbytes, lockable: 384660 Kbytes, available: 446040 Kbytes',
      '',
      '/sbin/ioinitrc:',
      '/sbin/bcheckrc:',
      'Checking for LVM volume groups and Activating (if any exist)',
      'Volume group "/dev/vg00" is already active.',
      'vxfs fsck: sanity check: root file system OK (mounted read/write)',
      'Checking hfs file systems',
      '/sbin/fsclean: /dev/vg00/lvol1 (mounted) ok',
      'HFS file systems are OK, not running fsck',
      'Checking vxfs file systems',
      '/dev/vg00/lvol4 :',
      'vxfs fsck: sanity check: /dev/vg00/lvol4 OK',
      '/dev/vg00/lvol5 :',
      'vxfs fsck: sanity check: /dev/vg00/lvol5 OK',
      '/dev/vg00/lvol6 :',
      'vxfs fsck: sanity check: /dev/vg00/lvol6 OK',
      '/dev/vg00/lvol7 :',
      'vxfs fsck: sanity check: /dev/vg00/lvol7 OK',
      '/dev/vg00/lvol8 :',
      'vxfs fsck: sanity check: /dev/vg00/lvol8 OK',
      '',
      '(c)Copyright 1983-2000 Hewlett-Packard Co.,  All Rights Reserved.',
      '(c)Copyright 1979, 1980, 1983, 1985-1993 The Regents of the Univ. of California',
      '(c)Copyright 1980, 1984, 1986 Novell, Inc.',
      '(c)Copyright 1986-2000 Sun Microsystems, Inc.',
      '(c)Copyright 1985, 1986, 1988 Massachusetts Institute of Technology',
      '(c)Copyright 1989-1993  The Open Software Foundation, Inc.',
      '(c)Copyright 1986 Digital Equipment Corp.',
      '(c)Copyright 1990 Motorola, Inc.',
      '(c)Copyright 1990, 1991, 1992 Cornell University',
      '(c)Copyright 1989-1991 The University of Maryland',
      '(c)Copyright 1988 Carnegie Mellon University',
      '(c)Copyright 1991-2000 Mentat Inc.',
      '(c)Copyright 1996 Morning Star Technologies, Inc.',
      '(c)Copyright 1996 Progressive Systems, Inc.',
      '',
      '',
      '                  RESTRICTED RIGHTS LEGEND',
      'Use, duplication, or disclosure by the U.S. Government is subject to',
      'restrictions as set forth in sub-paragraph (c)(1)(ii) of the Rights in',
      'Technical Data and Computer Software clause in DFARS 252.227-7013.',
      '',
      '                  Hewlett-Packard Company',
      '                  3000 Hanover Street',
      '                  Palo Alto, CA 94304 U.S.A.',
      '',
      'Rights for non-DOD U.S. Government Departments and Agencies are as set',
      'forth in FAR 52.227-19(c)(1,2).',
      ''
    ].join('\n');
  }
  var RC = [
    ['Configure system crash dumps', 'OK'], ['VxVM device node check', 'OK'], ['VxVM system startup', 'OK'], ['Mount file systems', 'OK'],
    ['Update kernel and loadable modules', 'N/A'], ['Initialize loadable modules', 'N/A'], ['Setting hostname', 'OK'], ['Set privilege group', 'N/A'],
    ['Display date', 'N/A'], ['Copy processor-dependent files', 'N/A'], ['Save system crash dump if needed', 'N/A'], ['Enable auxiliary swap space', 'N/A'],
    ['Start syncer daemon', 'OK'], ['Configure Loopback interfaces (lo0)', 'OK'], ['Start Software Distributor agent daemon', 'OK'],
    ['Configuring all unconfigured software filesets', 'OK'], ['Recover editor crash files', 'OK'], ['Clean UUCP', 'OK'], ['List and/or clear temporary files', 'OK'],
    ['Clean up old log files', 'OK'], ['Start system message logging daemon', 'OK'], ['Start pty allocator daemon', 'OK'], ['Start network tracing and logging daemon', 'OK'],
    ['Configure HP Ethernet interfaces', 'OK'], ['Configure LAN interfaces', 'OK'], ['Start name server daemon', 'N/A'], ['Start NFS core subsystem', 'OK'],
    ['Start NIS server subsystem', 'OK'], ['Start ldap client daemon', 'N/A'], ['Start NIS client subsystem', 'OK'], ['Start NFS client subsystem', 'OK'],
    ['Configure pseudo devices for MAC/LLA access', 'OK'], ['Start multicast routing daemon', 'N/A'], ['Start Internet services daemon', 'OK'],
    ['Start dynamic routing daemon', 'N/A'], ['Start router discover protocol daemon', 'N/A'], ['Start RARP protocol daemon', 'N/A'],
    ['Start remote system status daemon', 'N/A'], ['Configuring PPP Interface', 'N/A'], ['Start NTP daemon', 'N/A'], ['Start mail daemon', 'OK'],
    ['Start remote boot daemon', 'N/A'], ['Start RPC daemon if needed', 'OK'], ['Start print spooler', 'OK'], ['Start clock daemon', 'OK'],
    ['Start environment monitoring daemon', 'OK'], ['Start auditing subsystem', 'N/A'], ['Start audio server daemon', 'OK'],
    ['Start VISUALIZE graphics daemon (grmd)', 'OK'], ['SAM System administration configuration', 'OK'], ['Start CDE login server', 'OK']
  ];

  async function boot() {
    session.booting = true;
    con.skip = false;
    con.show();
    CDE.bootTime = Date.now();
    CDE.screenEl().classList.add('busy');
    await con.delay(900);
    CDE.screenEl().classList.remove('busy');
    await con.lines(PDC, 35);
    await con.lines('Processor is booting from first available device.\n\nTo discontinue, press any key within 10 seconds.\n', 30);
    var k = con.skip ? null : await con.waitKey(10000);
    if (k && !con.skip) {
      con.hint.textContent = '';
      con.write('\nBoot terminated.\n');
      var go = await bch();
      if (go === 'reset') return boot();
    } else {
      con.write('\n10 seconds expired.\nProceeding...\n\nTrying Primary Boot Path\n------------------------\n');
      await isl(false);
    }
    await kernel();
  }

  async function bch() {
    await con.lines(BCH_MENU, 8);
    for (;;) {
      var cmd = (await con.readLine('Main Menu: Enter command > ')).trim().toLowerCase();
      var w = cmd.split(/\s+/);
      if (!cmd) continue;
      if (/^bo/.test(w[0])) {
        var path = (w[1] || 'pri');
        if (/^al/.test(path) || /^lan/.test(path)) {
          con.write('Interact with IPL (Y, N, or Cancel)?> n\n\nBooting...\nBoot IO Dependent Code (IODC) revision 2\n\n');
          await CDE.wait(2500);
          con.write('ERROR: Boot device did not respond (LAN.0.0.0.0.0.0)\nERROR: Boot failed.\n\n');
          continue;
        }
        var ans = (await con.readLine('Interact with IPL (Y, N, or Cancel)?> ')).trim().toLowerCase();
        if (ans.charAt(0) === 'c') continue;
        await isl(ans.charAt(0) === 'y');
        return 'boot';
      }
      if (/^pa/.test(w[0])) { con.write('   Primary boot path:    FWSCSI.6.0\n                         10/0.6.0\n   Alternate boot path:  LAN.0.0.0.0.0.0\n                         10/16/6.0.0.0.0.0.0\n   Console path:         GRAPHICS(1)\n                         8/0/0.0\n   Keyboard path:        PS2\n                         10/16/7.0\n\n'); continue; }
      if (/^sea/.test(w[0])) {
        con.write('Searching for potential boot device(s)\nThis may take several minutes.\n\nTo discontinue search, press any key (termination may not be immediate).\n\n');
        await CDE.wait(1500);
        con.write('   Path Number  Device Path (dec)  Device Type\n   -----------  -----------------  -----------\n   P0           FWSCSI.6.0         Random access media\n   P1           SCSI.2.0           Random access media\n   P2           SCSI.6.0           Random access media\n   P3           LAN.0.0.0.0.0.0    LAN Module\n\n');
        continue;
      }
      if (/^in/.test(w[0])) {
        con.write('\n                 PROCESSOR INFORMATION\n\n              HVERSION   SVERSION   CVERSION\n  Processor     0x5c40     0x0491       0x0\n\n  Model:  9000/780/C200\n  Processor speed:  200 MHz  PA-8200 (PA-RISC 2.0)\n\n                 MEMORY INFORMATION\n\n     MEMORY STATUS TABLE   (MB)\n     ------------------------------------\n     Slot 0a:   128  Slot 0b:   128\n     Slot 1a:   128  Slot 1b:   128\n     ------------------------------------\n     Total Memory: 512 MB\n\n                 I/O MODULE INFORMATION\n\n     Path      Slot   Type                           IODC\n     8/0       Gfx    VISUALIZE-fx4                  rev 2\n     10/0      1      Fast/Wide SCSI                 rev 0\n     10/16     Core   Core I/O (LASI)                rev 0\n\n');
        continue;
      }
      if (/^co/.test(w[0])) { con.write('\n---- Configuration Menu ------------------------------------------------------\n     AUto [BOot|SEArch] [ON|OFF]     Display or set auto start flag\n     BootID [<proc>] [<bootid>]      Display or set Boot Identifier\n     FastBoot [ON|OFF]               Display or set Fast Boot flag\n     MOnitor [<type>]                Selects video monitor type\n     TIme [cn:yr:mo:dy:hr:mn[:ss]]   Read or set real time clock in GMT\n\n     Auto boot:            ON\n     Auto search:          ON\n     Fastboot:             ON\n     Monitor type:         1280x1024 75Hz (19" display)\n\n'); continue; }
      if (/^ser/.test(w[0])) { con.write('\n---- Service Menu ------------------------------------------------------------\n     CLEARPIM                    Clear (zero) the contents of PIM\n     MEMRead <addr> [<len>]      Read memory and I/O locations\n     PDT [CLEAR]                 Display or clear the Page Deallocation Table\n     PIM [<proc>] [HPMC|LPMC|TOC] Display PIM information\n\n'); continue; }
      if (/^(di|he|\?)/.test(w[0])) { con.write(BCH_MENU); continue; }
      if (w[0] === 'reset') { con.write('\nResetting...\n'); await CDE.wait(800); return 'reset'; }
      if (/^ma/.test(w[0])) { con.write(BCH_MENU); continue; }
      con.write('Unknown command: ' + cmd + '.  Type HElp for a list of commands.\n');
    }
  }

  async function isl(interact) {
    con.write('Booting...\nBoot IO Dependent Code (IODC) revision 1\n\n');
    await con.delay(1200);
    con.write('\nHARD Booted.\n\nISL Revision A.00.43  Apr 12, 2000\n\n');
    await con.delay(500);
    if (interact) {
      for (;;) {
        var c = (await con.readLine('ISL> ')).trim();
        var l = c.toLowerCase();
        if (!l) continue;
        if (l === 'hpux' || l === 'hpux -is' || l === 'hpux boot' || /^hpux \/?stand\/vmunix/.test(l)) break;
        if (/^hpux ll/.test(l) || /^hpux ls/.test(l)) { con.write('\nls\n: disk(10/0.6.0.0.0.0.0;0)/stand/\n\ndr-xr-xr-x   5 2      2        1024 lost+found\n-rwxr-xr-x   1 0      3    21452016 vmunix\n-rwxr-xr-x   1 0      3    21430952 vmunix.prev\n-rw-r--r--   1 0      3         412 system\n-rw-r--r--   1 0      3          19 bootconf\n-rw-r--r--   1 0      3           8 kernrel\n\n'); continue; }
        if (l === 'help' || l === '?') { con.write('\n          HELP      Help Facility\n          LS        List ISL utilities\n          AUTOBOOT  Set or clear autoboot flag in stable storage\n          AUTOSEARCH Set or clear autosearch flag in stable storage\n          PRIMPATH  Modify primary boot path in stable storage\n          DISPLAY   Display boot and console paths in stable storage\n\n   Type "hpux" to boot the default kernel.\n\n'); continue; }
        if (l === 'ls') { con.write('\nUtilities on this system are:\n\nfilename   type   start   size     created\n====================================================\nODE        -12960 584     848      00/11/08 11:02:46\nHPUX       -12928 1432    800      00/11/08 11:02:46\n\n'); continue; }
        if (l === 'display') { con.write('\nPrimary boot path:    10/0.6.0\nAlternate boot path:  10/16/6.0\nConsole path:         8/0/0.0\nKeyboard path:        10/16/7.0\n\n'); continue; }
        con.write('Command not found: ' + c + '\n');
      }
    } else {
      con.write('ISL booting  hpux\n');
    }
  }

  async function kernel() {
    var k = kernelText();
    CDE.kernelMessages = k;
    await con.lines(k, 28);
    await con.delay(400);
    con.write('\nHP-UX Start-up in progress\n__________________________\n\n');
    for (var i = 0; i < RC.length; i++) {
      con.write(dots(RC[i][0], ''));
      await con.delay(40 + Math.random() * (RC[i][0].indexOf('LAN') >= 0 || RC[i][0].indexOf('NFS') >= 0 ? 600 : 160));
      con.write(RC[i][1] + '\n');
    }
    con.write('\nThe system is ready.\n\nGenericSysName [HP Release B.11.11] (see /etc/issue)\nConsole Login: ');
    await con.delay(1400);
    session.booting = false;
    showLogin();
  }

  /* ================= Shutdown ================= */
  session.shutdown = async function (opts) {
    opts = opts || {};
    session.active = false;
    CDE.menu.closeAll();
    stopSaver();
    CDE.wm.closeAll();
    CDE.fp.destroy();
    $('overlay').innerHTML = '';
    con.skip = false;
    con.show();
    con.hint.textContent = '';
    var d = new Date();
    con.write('\nShutdown at ' + CDE.pad(d.getHours()) + ':' + CDE.pad(d.getMinutes()) + ' (in 0 minutes)\n\n    *** FINAL System shutdown message from root@' + CDE.HOST + ' ***\n\nSystem going down IMMEDIATELY\n\n\n\nSystem shutdown time has arrived\n');
    await CDE.wait(1200);
    con.write('\nHP-UX Shutdown in progress\n__________________________\n\n');
    var stops = RC.filter(function (r) { return r[1] === 'OK' && /^Start/.test(r[0]); }).reverse().map(function (r) { return r[0].replace(/^Start/, 'Stop'); });
    stops.push('Unmount file systems', 'Stop syncer daemon');
    for (var i = 0; i < stops.length; i++) { con.write(dots(stops[i], '')); await CDE.wait(50 + Math.random() * 150); con.write('OK\n'); }
    con.write('\nTransition to run-level 0 is complete.\nExecuting "/sbin/reboot' + (opts.reboot ? '' : ' -h') + '".\nShutdown at ' + CDE.pad(d.getHours()) + ':' + CDE.pad(d.getMinutes()) + ' (in 0 minutes)\n');
    await CDE.wait(1500);
    if (opts.reboot) {
      con.write('\nRebooting . . .\n');
      await CDE.wait(1500);
      return boot();
    }
    con.write('\nSystem has halted\nOK to turn off power or reset system\nUNLESS "WAIT for UPS to turn off power" message was printed above\n');
    await CDE.wait(800);
    con.hint.textContent = 'Press any key to power on the C200';
    await new Promise(function (res) { con.keyHandler = function (e) { con.keyHandler = null; e.preventDefault(); res(); }; $('console').addEventListener('pointerdown', function h() { $('console').removeEventListener('pointerdown', h); con.keyHandler = null; res(); }); });
    $('console').innerHTML = '';
    await CDE.wait(600);
    return boot();
  };

  /* ================= dtlogin ================= */
  /* The "HP CDE" artwork on the right of the login box: stippled blue field, big black letters, a ringed planet seen through them */
  function drawCdeLogo(cv) {
    var c = cv.getContext('2d'), W = cv.width, H = cv.height;
    var img = c.createImageData(W, H), d = img.data, seed = 7;
    function r() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    var greys = [0xad, 0x94, 0x77, 0x6b, 0x42, 0x21];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var t = (x / W) * 0.45 + (y / H) * 0.55, k = (y * W + x) * 4, q = r(), cr, cg, cb;
      if (q < 0.17) { cr = 0; cg = 0; cb = 0xff; }
      else if (q < 0.185 && t < 0.3) { cr = 0xc0; cg = 0x60; cb = 0xc0; }
      else {
        var p2 = r() + (t - 0.5) * 0.35, gi = p2 < 0.06 ? 0 : p2 < 0.30 ? 1 : p2 < 0.64 ? 2 : p2 < 0.79 ? 3 : p2 < 0.95 ? 4 : 5;
        cr = cg = cb = greys[gi];
      }
      d[k] = cr; d[k + 1] = cg; d[k + 2] = cb; d[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);

    /* letters on their own layer so the planet can be painted only inside them */
    var L = document.createElement('canvas'); L.width = W; L.height = H;
    var lc = L.getContext('2d');
    function fitText(str, x0, x1, base, size) {
      lc.font = '900 ' + size + 'px "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif';
      var w = lc.measureText(str).width, sx = (x1 - x0) / w;
      lc.save(); lc.translate(x0, base); lc.scale(sx, 1); lc.fillText(str, 0, 0); lc.restore();
    }
    lc.fillStyle = '#000';
    fitText('HP', 152, 270, 90, 78);
    fitText('CDE', 24, 270, 178, 118);
    lc.globalCompositeOperation = 'source-atop';
    lc.save(); lc.translate(196, 124); lc.rotate(-0.32);
    var ring = function (rx, ry, wdt, col) { lc.beginPath(); lc.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); lc.lineWidth = wdt; lc.strokeStyle = col; lc.stroke(); };
    ring(112, 30, 7, 'rgba(120,120,128,.85)'); ring(100, 26, 5, 'rgba(70,70,76,.9)');
    var g = lc.createRadialGradient(-14, -14, 6, 0, 0, 56);
    g.addColorStop(0, '#d23a2a'); g.addColorStop(0.6, '#8e1c16'); g.addColorStop(1, '#2a0606');
    lc.beginPath(); lc.arc(0, 0, 54, Math.PI * 0.97, Math.PI * 2.03); lc.lineTo(54, 0); lc.fillStyle = g; lc.fill();
    lc.beginPath(); lc.arc(0, 0, 54, 0, Math.PI); lc.fillStyle = g; lc.fill();
    for (var i = 0; i < 260; i++) {
      var a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 52;
      lc.fillStyle = r() < 0.35 ? '#f2d43a' : (r() < 0.5 ? '#ff5a3a' : '#3a6aff');
      lc.fillRect(Math.cos(a) * rr, Math.sin(a) * rr * 0.9, 1.5, 1.5);
    }
    ring(112, 30, 3, 'rgba(190,190,196,.9)');
    lc.beginPath(); lc.ellipse(0, 0, 124, 34, 0, Math.PI * 0.05, Math.PI * 0.95); lc.lineWidth = 2; lc.strokeStyle = 'rgba(150,150,156,.8)'; lc.stroke();
    lc.restore();
    c.drawImage(L, 0, 0);

    c.textBaseline = 'alphabetic';
    c.font = '14px "Gill Sans", Optima, Candara, "Trebuchet MS", sans-serif';
    c.fillStyle = '#ececf4'; c.fillText('the Hewlett Packard', 30, 70);
    c.font = '18px "Gill Sans", Optima, Candara, "Trebuchet MS", sans-serif';
    var str = 'Common Desktop Environment', w = c.measureText(str).width, sx = 234 / w;
    c.save(); c.translate(32, 203); c.scale(sx, 1);
    c.fillStyle = '#20203a'; c.fillText(str, 1, 1);
    c.fillStyle = '#e4e4ec'; c.fillText(str, 0, 0);
    c.restore();
  }

  var loginState = { step: 'user', user: '', lang: 'C', session: 'cde' };
  function showLogin() {
    session.booting = false;
    session.active = false;
    $('console').hidden = true; $('desktop').hidden = true;
    var L = $('login');
    L.hidden = false;
    L.innerHTML = '';
    CDE.applyBackdrop(L, 'SkyDark', '#5a6e85');
    loginState.step = 'user'; loginState.user = '';
    var field = el('input', { className: 'field lg-field', type: 'text', spellcheck: false, autocomplete: 'off' });
    var prompt = el('div', { className: 'lg-prompt', text: 'Please enter your user name' });
    var msg = el('div', { className: 'lg-msg' });
    var optBtn = CDE.button('Options', null);
    optBtn.appendChild(el('span', { className: 'optarrow' }));
    optBtn.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      var r = CDE.rectLocal(optBtn);
      var m = CDE.menu.popup(optionsMenu(), r.x, r.y);
      m.style.top = Math.max(0, r.y - m.offsetHeight) + 'px';
    });
    var btns = [CDE.button('OK', function () { submit(); }, { dflt: true }), CDE.button('Start Over', function () { reset(); }), optBtn, CDE.button('Help', function () { loginHelp(); })];
    [28, 156, 276, 396].forEach(function (x, i) { btns[i].style.left = x + 'px'; });
    var logo = el('canvas', { width: 298, height: 226 });
    drawCdeLogo(logo);
    var box = el('div', { className: 'lg-box' },
      el('div', { className: 'lg-main' },
        el('div', { className: 'lg-welcome', text: 'Welcome to ' + CDE.HOST }),
        prompt, field, msg,
        el('div', { className: 'lg-btns' }, btns)),
      el('div', { className: 'lg-logo' }, logo));
    L.appendChild(box);
    L.appendChild(el('div', { className: 'lg-host', text: CDE.HOST + '  HP Visualize C200  -  ' + CDE.unixDate().slice(0, 10) }));
    function reset() { loginState.step = 'user'; field.type = 'text'; field.value = ''; prompt.textContent = 'Please enter your user name'; msg.textContent = ''; field.focus(); }
    function submit() {
      var v = field.value;
      if (loginState.step === 'user') {
        v = v.trim();
        if (!v) { CDE.beep(); return; }
        loginState.user = v;
        loginState.step = 'pass';
        field.value = '';
        field.type = 'password';
        field.style.color = 'transparent';
        field.style.caretColor = 'var(--txt-fg)';
        prompt.textContent = 'Please enter your password';
        msg.textContent = '';
        field.focus();
        return;
      }
      var u = loginState.user;
      field.style.color = '';
      if (!/^[a-z_][a-z0-9_]{0,7}$/.test(u)) {
        CDE.beep();
        reset();
        msg.textContent = 'Login incorrect; please try again.';
        return;
      }
      L.hidden = true;
      startSession(u, v, { failsafe: loginState.session === 'failsafe' });
    }
    field.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    function optionsMenu() {
      return [
        { label: '&Language', items: ['C', 'POSIX', 'en_US.iso88591', 'de_DE.iso88591', 'fr_FR.iso88591', 'ja_JP.SJIS'].map(function (l) { return { label: l, radio: loginState.lang === l, action: function () { loginState.lang = l; msg.textContent = l === 'C' || l === 'POSIX' || l === 'en_US.iso88591' ? '' : 'Language ' + l + ' is not installed; using C.'; } }; }) },
        { label: '&Session', items: [
          { label: 'Common Desktop Environment (CDE)', radio: loginState.session === 'cde', action: function () { loginState.session = 'cde'; msg.textContent = ''; } },
          { label: 'Failsafe Session', radio: loginState.session === 'failsafe', action: function () { loginState.session = 'failsafe'; msg.textContent = 'Failsafe session selected'; } }
        ] },
        '-',
        { label: '&Command Line Login', action: commandLineLogin },
        { label: '&Reset Login Screen', action: function () { showLogin(); } },
        '-',
        { label: 'Reset &Emulator (erase all saved state)...', action: function () {
          if (window.confirm('Erase all files, settings, mail and appointments saved by the C200 emulator?')) { CDE.store.clearAll(); location.href = location.pathname; }
        } },
        { label: 'Sh&utdown (halt)', action: function () { $('login').hidden = true; session.shutdown({ reboot: false }); } }
      ];
    }
    function loginHelp() {
      var h = el('div', { className: 'lg-box', style: { height: 'auto', width: '520px', marginLeft: '-260px', marginTop: '-120px', flexDirection: 'column', padding: '14px 18px', zIndex: 2, lineHeight: '1.45' } },
        el('div', { className: 'lbl-b', text: 'Login Help', style: { fontSize: '15px', marginBottom: '8px' } }),
        el('div', { html: 'Type your user name and press Return, then type your password and press Return.<br><br>On this emulated C200 any user name of up to 8 lower-case letters or digits works, with any password. Log in as <b>root</b> to be the superuser.<br><br><b>Options</b> lets you choose a Failsafe Session (a single terminal) or a Command Line Login on the console.' }),
        el('div', { style: { textAlign: 'center', marginTop: '12px' } }, CDE.button('OK', function () { h.remove(); field.focus(); }, { dflt: true })));
      L.appendChild(h);
    }
    setTimeout(function () { field.focus(); }, 50);
  }
  session.showLogin = showLogin;
  session.commandLineLogin = function () { commandLineLogin(); };

  function commandLineLogin() {
    $('login').hidden = true;
    con.show();
    con.hint.textContent = '';
    var term = new CDE.Term({ console: true, user: { name: 'root', home: '/', uid: 0 }, onExit: function () { setTimeout(showLogin, 600); } });
    $('console').innerHTML = '';
    $('console').style.padding = '0';
    $('console').appendChild(term.el);
    term.el.style.height = '100%';
    term.write('\n\nGenericSysName [HP Release B.11.11] (see /etc/issue)\n');
    (function ask() {
      term.readLine('Console Login: ').then(function (u) {
        u = u.trim();
        return term.readLine('Password:', { silent: true }).then(function () {
          if (!/^[a-z_][a-z0-9_]{0,7}$/.test(u)) { term.write('Login incorrect\n'); return ask(); }
          var user = makeUser(u);
          CDE.user = user;
          CDE.loginTime = Date.now();
          CDE.fs.ensureHome(user);
          term.shell.setUser(user);
          term.shell.cwd = user.home; term.shell.env.PWD = user.home;
          term.shell.tty = '/dev/console';
          term.write('Please wait...checking for disk quotas\n' + CDE.fs.read('/etc/motd') + '\nValue of TERM has been set to "hp". \n' + (user.uid === 0 ? 'WARNING:  YOU ARE SUPERUSER !!\n' : '') + '\nYou have mail.\n\n');
          term.write('(Type "exit" to return to the CDE login screen.)\n\n');
          term.showPrompt();
        });
      });
    })();
    setTimeout(function () { term.focus(); }, 30);
    var restore = function () { $('console').style.padding = ''; };
    term.opts.onExit = function () { restore(); CDE.user = null; setTimeout(showLogin, 400); };
  }

  function makeUser(name) {
    return name === 'root' ? { name: 'root', home: '/', uid: 0 } : { name: name, home: '/home/' + name, uid: 100 + (name.split('').reduce(function (s, c) { return s + c.charCodeAt(0); }, 0) % 800) };
  }

  /* ================= dtsession ================= */
  async function startSession(name, password, opts) {
    opts = opts || {};
    var user = makeUser(name);
    user.password = password;
    CDE.user = user;
    CDE.loginTime = Date.now();
    CDE.fs.ensureHome(user);
    if (!CDE.fs.exists('/var/mail/' + name)) CDE.fs.write('/var/mail/' + name, '');
    // "Starting the desktop" interstitial
    var ov = $('overlay');
    var black = el('div', { style: { position: 'absolute', inset: '0', background: '#000' } });
    var msg = el('div', { className: 'dt-starting', text: opts.failsafe ? 'Starting the Failsafe Session' : 'Starting the Common Desktop Environment' });
    black.appendChild(msg);
    ov.appendChild(black);
    CDE.screenEl().classList.add('busy');
    await CDE.wait(opts.fast ? 200 : 1800);
    $('desktop').hidden = false;
    CDE.wm.ws = 0;
    applyBackdrops();
    session.active = true;
    session.failsafe = !!opts.failsafe;
    if (!opts.failsafe) CDE.fp.build();
    black.remove();
    CDE.screenEl().classList.remove('busy');
    resetIdle();
    if (opts.failsafe) {
      var t = CDE.launch('terminal', { x: 20, y: 20 });
      if (t) { t.setTitle('Failsafe Terminal'); var oc = t.opts.onClose; t.opts.onClose = function () { if (oc) oc(); setTimeout(function () { endSession(false); }, 100); }; }
      return;
    }
    var saved = CDE.settings.resumeSession ? CDE.store.get('session.' + name, null) : CDE.store.get('home-session.' + name, null);
    var first = !CDE.store.get('seen.' + name, false);
    CDE.store.set('seen.' + name, true);
    if (saved && saved.length) {
      saved.forEach(function (s) {
        var o = Object.assign({}, s.args || {}, { x: s.x, y: s.y, w: s.w, h: s.h, ws: s.ws, min: s.min, restored: true });
        var app = CDE.apps[s.app];
        if (!app) return;
        try { var w = app.launch(o); if (w && s.max) w.maximize(); } catch (e) { console.error(e); }
      });
      CDE.wm.setWorkspace(0);
    } else if (first) {
      CDE.launch('help', { topic: 'intro', x: 180, y: 60 });
    }
  }
  session.startSession = startSession;

  function endSession(save) {
    if (save && !session.failsafe && CDE.user) CDE.store.set('session.' + CDE.user.name, CDE.wm.sessionState());
    session.active = false;
    stopSaver();
    CDE.menu.closeAll();
    CDE.wm.closeAll();
    CDE.fp.destroy();
    $('overlay').innerHTML = '';
    $('desktop').hidden = true;
    session.rootColor = null;
    CDE.user = null;
    var black = el('div', { style: { position: 'absolute', inset: '0', background: '#000' } });
    $('overlay').appendChild(black);
    setTimeout(function () { black.remove(); showLogin(); }, 900);
  }

  session.logout = function () {
    if (!session.active) return;
    if (session.failsafe || !CDE.settings.logoutConfirm) { endSession(true); return; }
    CDE.dialog.message({
      type: 'question', title: 'Logout Confirmation',
      message: CDE.settings.resumeSession
        ? 'Your current session will be saved and will be\nresumed when you log in again.\n\nContinue logout?'
        : 'You will return to your home session the next\ntime you log in.\n\nContinue logout?',
      buttons: ['OK', 'Cancel', 'Help'], helpTopic: 'intro'
    }).then(function (b) { if (b === 'OK') endSession(true); });
  };

  /* ================= Backdrops ================= */
  function applyBackdrops() {
    var b = $('backdrop');
    var ws = CDE.wm.ws;
    var c = CDE.wsColors[ws] ? CDE.wsColors[ws].bg : '#5f7d9b';
    if (session.rootColor) { b.style.backgroundImage = 'none'; b.style.backgroundColor = session.rootColor; return; }
    CDE.applyBackdrop(b, CDE.settings.backdrops[ws] || 'NoBackdrop', c);
  }
  session.applyBackdrops = applyBackdrops;
  session.setRootColor = function (c) { session.rootColor = c; applyBackdrops(); };
  CDE.on('workspace', function () { session.rootColor = null; applyBackdrops(); });
  CDE.on('palette', function () { if (session.active) applyBackdrops(); });

  /* ================= Root (Workspace) menu ================= */
  function rootMenu(x, y) {
    var progs = [
      { label: '&Terminal...', action: function () { CDE.launch('terminal'); } },
      { label: '&File Manager...', action: function () { CDE.launch('filemanager'); } },
      { label: 'T&ext Editor...', action: function () { CDE.launch('editor'); } },
      { label: '&Mailer...', action: function () { CDE.launch('mail'); } },
      { label: '&Calendar...', action: function () { CDE.launch('calendar'); } },
      { label: 'C&alculator...', action: function () { CDE.launch('calculator'); } },
      { label: '&Style Manager...', action: function () { CDE.launch('style'); } },
      { label: 'A&pplication Manager...', action: function () { CDE.launch('appmgr'); } },
      { label: '&Help Manager...', action: function () { CDE.launch('help', { topic: 'toc' }); } },
      '-',
      { label: 'Xclock', action: function () { CDE.launch('clock'); } },
      { label: 'Xeyes', action: function () { CDE.launch('xeyes'); } },
      { label: 'Xload', action: function () { CDE.launch('xload'); } },
      { label: 'SAM', action: function () { CDE.launch('sam'); } }
    ];
    CDE.menu.popup([
      { label: '&Programs', items: progs },
      '-',
      { label: 'Shuffle &Up', action: function () { CDE.wm.shuffle(1); } },
      { label: 'Shuffle &Down', action: function () { CDE.wm.shuffle(-1); } },
      { label: '&Refresh', action: function () { CDE.wm.refresh(); } },
      { label: '&Minimize/Restore Front Panel', disabled: session.failsafe, action: function () { CDE.fp.toggle(); } },
      '-',
      { label: 'Restart &Workspace Manager...', action: function () {
        CDE.dialog.message({ type: 'question', title: 'Workspace Manager', message: 'Restart the Workspace Manager?', buttons: ['OK', 'Cancel'] }).then(function (b) {
          if (b !== 'OK') return;
          var f = el('div', { className: 'flash' }); $('overlay').appendChild(f);
          CDE.busy(1200);
          setTimeout(function () { f.remove(); CDE.fp.resetPosition(); CDE.wm.layoutIcons(); }, 700);
        });
      } },
      '-',
      { label: 'Log &out...', action: function () { session.logout(); } }
    ], x, y, { title: 'Workspace Menu' });
  }
  $('backdrop').addEventListener('pointerdown', function (e) {
    Array.prototype.forEach.call(document.querySelectorAll('#icons .dicon.sel'), function (x) { x.classList.remove('sel'); });
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
      e.preventDefault();
      var p = CDE.toLocal(e.clientX, e.clientY);
      rootMenu(p.x, p.y);
    }
  });
  $('desktop').addEventListener('contextmenu', function (e) { if (!e.target.closest('input,textarea,.term')) e.preventDefault(); });

  /* ================= Idle, screen saver and lock ================= */
  var lastInput = Date.now();
  function resetIdle() { lastInput = Date.now(); }
  session.resetIdle = resetIdle;
  ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, resetIdle, true); });
  setInterval(function () {
    var s = CDE.settings.saver;
    if (!session.active || session.locked || saverEl || !s.enabled) return;
    if (Date.now() - lastInput > s.timeout * 60000) {
      if (s.lock) session.lock(); else session.saver(s.mode, true);
    }
  }, 5000);

  var saverEl = null, saverRaf = null;
  function stopSaver() {
    if (saverRaf) cancelAnimationFrame(saverRaf);
    saverRaf = null;
    if (saverEl) { saverEl.remove(); saverEl = null; }
  }
  function runSaver(container, mode) {
    var cv = el('canvas');
    container.appendChild(cv);
    var ctx = cv.getContext('2d');
    var W, H;
    function size() { W = cv.width = container.clientWidth; H = cv.height = container.clientHeight; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    size();
    var t = 0;
    var state = {};
    function rnd(a, b) { return a + Math.random() * (b - a); }
    if (mode === 'Qix') {
      /* two qixes, each a pair of bouncing end points that leaves a fan of color-cycling lines */
      var vel = function () { return (Math.random() < 0.5 ? -1 : 1) * rnd(2, 5.5); };
      state.q = [0, 1].map(function (i) {
        return { hue: i * 180 + rnd(0, 60), trail: [], pts: [0, 1].map(function () { return { x: rnd(0, W), y: rnd(0, H), vx: vel(), vy: vel() }; }) };
      });
      state.vel = vel;
    } else if (mode === 'Swarm') {
      state.wasp = { x: W / 2, y: H / 2, vx: 3, vy: 2 };
      state.bees = [];
      for (var i = 0; i < 100; i++) state.bees.push({ x: rnd(0, W), y: rnd(0, H), vx: 0, vy: 0, px: 0, py: 0 });
    } else if (mode === 'Starfield') {
      state.stars = [];
      for (var j = 0; j < 300; j++) state.stars.push({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(0.05, 1) });
    }
    function frame() {
      t++;
      if (mode === 'Qix') {
        state.q.forEach(function (qx) {
          qx.pts.forEach(function (p) {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0) { p.x = 0; p.vx = Math.abs(state.vel()); }
            if (p.x > W) { p.x = W; p.vx = -Math.abs(state.vel()); }
            if (p.y < 0) { p.y = 0; p.vy = Math.abs(state.vel()); }
            if (p.y > H) { p.y = H; p.vy = -Math.abs(state.vel()); }
          });
          qx.hue = (qx.hue + 0.9) % 360;
          if (t % 4 === 0) {
            qx.trail.push([qx.pts[0].x, qx.pts[0].y, qx.pts[1].x, qx.pts[1].y, qx.hue]);
            if (qx.trail.length > 32) qx.trail.shift();
          }
        });
        /* redraw the whole screen each frame: erasing old lines in black leaves anti-aliased ghosts */
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        state.q.forEach(function (qx) {
          var n = qx.trail.length;
          qx.trail.forEach(function (sg, k) {
            var f = (k + 1) / n;
            ctx.strokeStyle = 'hsla(' + sg[4].toFixed(1) + ',100%,' + (35 + 25 * f).toFixed(1) + '%,' + (0.25 + 0.75 * f).toFixed(3) + ')';
            ctx.beginPath(); ctx.moveTo(sg[0], sg[1]); ctx.lineTo(sg[2], sg[3]); ctx.stroke();
          });
          /* the live leading line moves every frame, between the trail lines laid down every 4th */
          ctx.strokeStyle = 'hsl(' + qx.hue.toFixed(1) + ',100%,62%)';
          ctx.beginPath(); ctx.moveTo(qx.pts[0].x, qx.pts[0].y); ctx.lineTo(qx.pts[1].x, qx.pts[1].y); ctx.stroke();
        });
      } else if (mode === 'Swarm') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
        var w = state.wasp;
        w.vx += rnd(-0.8, 0.8); w.vy += rnd(-0.8, 0.8);
        var sp = Math.hypot(w.vx, w.vy); if (sp > 9) { w.vx *= 9 / sp; w.vy *= 9 / sp; }
        w.x += w.vx; w.y += w.vy;
        if (w.x < 20 || w.x > W - 20) w.vx = -w.vx;
        if (w.y < 20 || w.y > H - 20) w.vy = -w.vy;
        ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(w.x - w.vx, w.y - w.vy); ctx.lineTo(w.x, w.y); ctx.stroke();
        ctx.strokeStyle = 'hsl(' + ((t / 3) % 360) + ',90%,60%)';
        ctx.beginPath();
        state.bees.forEach(function (b) {
          b.px = b.x; b.py = b.y;
          var dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy) || 1;
          b.vx += dx / d * 0.9 + rnd(-0.6, 0.6); b.vy += dy / d * 0.9 + rnd(-0.6, 0.6);
          var s2 = Math.hypot(b.vx, b.vy); if (s2 > 11) { b.vx *= 11 / s2; b.vy *= 11 / s2; }
          b.x += b.vx; b.y += b.vy;
          ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y);
        });
        ctx.stroke();
      } else if (mode === 'Starfield') {
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        state.stars.forEach(function (s) {
          s.z -= 0.006;
          if (s.z <= 0.02) { s.x = rnd(-1, 1); s.y = rnd(-1, 1); s.z = 1; }
          var x = W / 2 + s.x / s.z * W / 2, y = H / 2 + s.y / s.z * H / 2;
          var r = (1 - s.z) * 2.5;
          ctx.fillStyle = 'rgba(255,255,255,' + (1 - s.z) + ')';
          ctx.fillRect(x, y, r, r);
        });
      }
      saverRaf = requestAnimationFrame(frame);
    }
    if (mode !== 'Blank') saverRaf = requestAnimationFrame(frame);
  }
  session.saver = function (mode, dismissOnInput) {
    if (saverEl) return;
    saverEl = el('div', { className: 'saver' });
    $('overlay').appendChild(saverEl);
    runSaver(saverEl, mode || 'Qix');
    if (dismissOnInput) {
      var armed = false;
      setTimeout(function () { armed = true; }, 600);
      var end = function () {
        if (!armed) return;
        ['pointermove', 'pointerdown', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, end, true); });
        stopSaver();
      };
      ['pointermove', 'pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, end, true); });
    }
  };

  session.lock = function () {
    if (!session.active || session.locked) return;
    session.locked = true;
    CDE.menu.closeAll();
    stopSaver();
    session.saver(CDE.settings.saver.enabled ? CDE.settings.saver.mode : 'Blank', false);
    var dlg = null, hideT = null;
    function showDlg() {
      if (dlg) { clearTimeout(hideT); hideT = setTimeout(hideDlg, 30000); return; }
      var pw = el('input', { className: 'field', type: 'password', style: { width: '100%' } });
      var m = el('div', { className: 'ld-msg' });
      dlg = el('div', { className: 'lock-dlg' },
        el('div', { html: CDE.iconSvg('lock', 48) }),
        el('div', { className: 'ld-main' },
          el('div', { html: 'Display locked by user <b>' + CDE.esc(CDE.user.name) + '</b>.' }),
          el('div', { text: 'Enter password to unlock.' }),
          el('div', { className: 'row' }, el('label', { text: 'Password:' }), pw),
          m));
      $('overlay').appendChild(dlg);
      pw.focus();
      pw.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Enter') {
          var ok = CDE.user.password ? pw.value === CDE.user.password : true;
          if (ok) { unlock(); }
          else { CDE.beep(); m.textContent = 'Password incorrect.  Please try again.'; pw.value = ''; }
        }
      });
      hideT = setTimeout(hideDlg, 30000);
    }
    function hideDlg() { if (dlg) { dlg.remove(); dlg = null; } }
    function unlock() {
      hideDlg(); clearTimeout(hideT);
      ['pointermove', 'pointerdown', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, wake, true); });
      stopSaver();
      session.locked = false;
      resetIdle();
    }
    var armed = false;
    setTimeout(function () { armed = true; }, 700);
    function wake(e) { if (!armed) return; if (dlg && dlg.contains(e.target)) return; showDlg(); }
    ['pointermove', 'pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, wake, true); });
  };

  session.boot = boot;
})(window.CDE);
