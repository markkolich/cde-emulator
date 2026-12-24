# Qix screen saver for macOS

A native Swift port of the CDE emulator's Qix screen saver, built as a real macOS `.saver` bundle. It uses the same motion and colors as the browser version: two or more qixes, each a pair of bouncing end points that leaves a fan of fading, color-cycling lines.

![The Qix screen saver](../docs/qix.gif)

*Recorded from the emulator's Qix saver in the browser. The macOS saver uses the same motion and colors.*

- It draws with Core Animation, so it uses almost no CPU.
- It runs on every display.
- It has an Options sheet for the number of qixes (1–6), the trail length (8–96) and the speed (0.25–3×).

## Requirements

- A Mac with Apple silicon, running macOS 12 or later.
- The Xcode Command Line Tools. You don't need the full Xcode app. Install them with:

  ```
  xcode-select --install
  ```

## Build

From the repository root:

```
macos/build.sh
```

This produces `macos/build/Qix.saver`. The `build/` folder is ignored by git, and each build replaces it.

The script:

1. Compiles `QixView.swift` with `swiftc` into a loadable bundle.
2. Assembles the bundle from `Info.plist` and the thumbnails in `Resources/`.
3. Signs it ad hoc with `codesign --sign -`.

## Install

```
macos/build.sh install
```

This builds the saver, copies it into `~/Library/Screen Savers/`, and restarts the screen saver host (`legacyScreenSaver`) so a new build takes effect. Then choose **Qix** in System Settings ▸ Screen Saver, and click **Options…** to change its settings.

To install it by hand instead, double-click `macos/build/Qix.saver`.

If you rebuild while System Settings is open, quit it and open it again to see the new build.

To uninstall, delete `~/Library/Screen Savers/Qix.saver`.

## Put it on another Mac

The ad-hoc signature is enough for your own Mac. The simplest way to put it on another Mac is to clone the repository there and run `macos/build.sh install`.

To copy a build instead, zip it in a way that keeps the bundle and its signature intact:

```
ditto -c -k --keepParent macos/build/Qix.saver Qix.zip
```

Some ways of copying it over mark the file as downloaded ("quarantined"), and Gatekeeper then blocks it. This includes AirDrop, Messages, email and web downloads. To allow it on the other Mac, try it once and then click **Open Anyway** in System Settings ▸ Privacy & Security. Or clear the mark in Terminal:

```
xattr -dr com.apple.quarantine ~/Library/Screen\ Savers/Qix.saver
```

Installing with no warnings on anyone's Mac needs a Developer ID signature and Apple notarization, which require an Apple Developer Program membership.

## Intel Macs

By default the script builds for Apple silicon (`arm64`) only, because recent Command Line Tools no longer include the x86_64 Swift support libraries. With a toolchain that still has them, you can make a universal build:

```
ARCHS="arm64 x86_64" macos/build.sh
```

## Files

| File | What it is |
| --- | --- |
| `QixView.swift` | The screen saver view, the qix animation and the Options sheet |
| `Info.plist` | Bundle metadata. `NSPrincipalClass` names the view class (`QixView`) |
| `Resources/thumbnail*.png` | The thumbnail shown in System Settings, rendered from the saver itself |
| `build.sh` | Builds, signs and optionally installs `Qix.saver` |

## Notes

- Since macOS 14, third-party screen savers run inside `legacyScreenSaver`, which can keep them running after the screen saver ends. Qix listens for the `com.apple.screensaver.willstop` notification and stops animating, so it doesn't keep using CPU in the background.
- Motion is tuned in points per frame for a full-size screen at 60 fps. The small preview in System Settings scales the motion down to match its size.
