# CDE emulator — HP Visualize C200, HP-UX 11i (B.11.11)

A Common Desktop Environment emulator written in plain HTML5, CSS and JavaScript.

There's nothing to install and no dependencies: just open `index.html` in a modern browser and enjoy.

## Background

Over the 2026 Christmas holidays, I was feeling particularly nostalgic about HP-UX and CDE.

I worked at HP for many years in the early-to-mid 2000s, writing I/O interface drivers for HP-UX (SCSI, Fibre Channel and more). I spent a good part of my life glued to an HP Visualize workstation, writing kernel code, and HP-UX's default Broica CDE color scheme is burned into my brain.

With some old docs in hand, I asked Claude to help me build an HTML5 emulator of the CDE experience on an HP Visualize C200 workstation. And wouldn't you know it, here we are: a fully working Common Desktop Environment emulator that looks pretty darn close to the real deal (as far as I can remember).

This is a totally non-commercial project, just for phun.

## Screenshots

| | |
| --- | --- |
| ![Desktop with File Manager, Text Editor and Terminal](docs/desktop.png) | ![Calendar, Calculator, Mailer and xclock](docs/apps.png) |
| **Desktop**: File Manager, Text Editor and a Terminal running `uname -a`, `model` and `bdf` | **Apps**: Calendar, Calculator, Mailer and xclock |
| ![Style Manager with the Color dialog and the Personal Applications subpanel](docs/style-manager.png) | ![Application Manager, Help Viewer and the Workspace Menu](docs/appmgr-help.png) |
| **Style Manager**: the Color dialog with the HP-UX 11i Default palette, plus a Front Panel subpanel | **Application Manager**, **Help Viewer** and the **Workspace Menu** |
| ![dtlogin](docs/login.png) | ![PDC firmware boot](docs/boot-firmware.png) |
| **dtlogin** | **PDC firmware**, with the 10-second Boot Console Handler countdown |
| ![HP-UX start-up checklist](docs/boot-startup.png) | ![Qix screen saver](docs/qix.gif) |
| **HP-UX start-up** (`/sbin/rc`) | **Qix** screen saver (Style Manager ▸ Screen) |
| ![The 25 CDE backdrops](docs/backdrops.png) | ![The 41 CDE palettes](docs/palettes.png) |
| **Backdrops**: the real CDE backdrops, drawn in the workspace colors | **Palettes**: all 41 CDE palettes, with Motif-calculated shadows |

## Run

Open `index.html` in a browser. It works straight from `file://`.

`index.html` is a single self-contained file of about 740 KB. All the JavaScript, CSS, icons, backdrops and palettes are inside it, and it loads nothing from disk or the network. You can copy that one file anywhere and it runs.

- The machine boots through the PDC firmware, ISL and the HP-UX start-up list, then shows dtlogin.
  - Press **Esc** to skip the boot.
  - Press any key during the 10-second countdown to get the Boot Console Handler (`bo pri`, `in`, `sea`, …).
- At the login screen, any lower-case user name of up to 8 characters works, and any password is accepted.
  - `root` gets a `#` prompt and access to SAM.
- Options ▸ Command Line Login gives a console login.
- Options ▸ Session ▸ Failsafe gives a single terminal.

## URL options

| Option | Effect |
| --- | --- |
| `?fast` | Skip the boot and go straight to dtlogin |
| `?user=mark` | Log in automatically |
| `&open=terminal,filemanager` | Open these apps after login |
| `&ws=2` | Start in workspace 2 |
| `?reset` | Erase the saved file system, settings and sessions |

## What's inside

- **Workspace Manager (dtwm)**:
  - Motif frames with a window menu, minimize, maximize, resize handles and outline moves.
  - Four workspaces, Occupy Workspace, minimized icons and the Workspace Menu (right-click the backdrop).
  - Alt+F-key shortcuts.
- **Front Panel**: clock, calendar, Home, Text Editor, Mail, lock / busy lamp / workspace switch / EXIT, Printer, Style Manager, Application Manager, Help and Trash.
  - Subpanels, drag-and-drop onto Printer and Trash, and the panel can be dragged or minimized.
- **Applications**: Terminal (an HP-UX shell with about 120 commands, pipes and redirection), File Manager, Application Manager, Trash, Text Editor, Calculator, Calendar, Mailer, Style Manager (all 9 panels), Help Viewer, Print Manager, SAM, xclock, xeyes and xload.
- **Style Manager ▸ Color**: all 41 palettes that ship with CDE (Alpine, Arizona, … Wheat). The default is `Broica`, the HP-UX 11i scheme (CDE's `Default` palette has the same colors).
  - That is an orange active frame, grey inactive frames, teal menubars, rose-tan windows, slate text areas and a steel-blue Front Panel.
  - Shadow, select and text colors are calculated with a port of Motif's `XmCalculateColorRGB`, as dtsession does.
- **Style Manager ▸ Backdrop**: the real CDE backdrops (Toronto, Concave, Pebbles, Crochet, WaterDrops, …). They are recolored per workspace the way dtwm does it.
- **Screen**: screen savers, screen lock, a native 1280×1024 mode and an optional CRT effect.

Everything you create is stored in `localStorage` under the `cde-c200.` prefix, including files, mail, appointments, settings and the last session.

## Project layout and building

`index.html` is generated, so don't edit it directly. The source is split up for editing:

| Path | What it is |
| --- | --- |
| `dev.html` | The page skeleton. It loads `css/` and `js/` as separate files, which makes it handy for development (open it directly). |
| `css/cde.css` | The Motif/CDE look |
| `js/*.js`, `js/apps/*.js` | The window manager, shell, Front Panel, session and applications |
| `js/cde-data.js` | CDE palettes and backdrops (generated by `tools/gen_cde_data.py`) |
| `build.py` | Inlines everything referenced by `dev.html` into `index.html` |
| `macos/` | The Qix screen saver as a native macOS `.saver` (see [`macos/README.md`](macos/README.md)) |

After changing anything in `dev.html`, `css/` or `js/`, rebuild the single file:

```
python3 build.py
```

## macOS screen saver

`macos/` holds a native Swift port of the Qix screen saver that runs as a real macOS screen saver. It uses the same motion and colors as the emulator's version, drawn with Core Animation so it uses almost no CPU. It runs on every display, and its Options sheet sets the number of qixes, the trail length and the speed.

It needs only the Xcode Command Line Tools (`xcode-select --install`). It builds for Apple silicon and runs on macOS 12 or later.

```
macos/build.sh            # builds macos/build/Qix.saver
macos/build.sh install    # also installs it into ~/Library/Screen Savers
```

Then choose **Qix** in System Settings ▸ Screen Saver. See [`macos/README.md`](macos/README.md) for details, including how to put it on another Mac.

## Credits and licenses

The palettes and backdrops in [`js/cde-data.js`](js/cde-data.js) come from the open-source
[Common Desktop Environment](https://sourceforge.net/p/cdesktopenv/code) (`cde/programs/palettes/*.dp` and `cde/programs/backdrops/*.pm`/`*.bm`).

- © 1993–1994 Hewlett-Packard Company, International Business Machines Corp., Sun Microsystems, Inc. and Unix System Labs, Inc.
- © 1993–2012 The Open Group, and 2012– CDE Project contributors.
- CDE is released under the GNU LGPL, version 2 or later. See [`docs/CDE-LICENSE.txt`](docs/CDE-LICENSE.txt).

The `SunLogo` backdrop is left out. To regenerate the data file from a CDE checkout, run:

```
python3 tools/gen_cde_data.py /path/to/cdesktopenv/cde js/cde-data.js
```

The color-set roles were taken from CDE's own dtwm source, `DefaultWsColorSetId()` and `_WmBackdropBgDefault`/`_WmBackdropFgDefault`. The rest of the emulator (HTML, CSS and JavaScript) is original code.

### License

The original code in this repository is released under the [MIT License](LICENSE).

The MIT License does **not** apply to third-party material, which keeps its original license and copyright:

- **CDE palettes and backdrops** in `js/cde-data.js`, and the same data where `build.py` inlines it into `index.html`, remain under the GNU LGPL (v2 or later) and the copyrights listed above.

See [`LICENSE`](LICENSE) for the full terms.

HP, HP-UX, VISUALIZE and other product names are trademarks of their respective owners. This project is not affiliated with or endorsed by HP, The Open Group or the CDE Project.

