#!/bin/bash
# MIT License
#
# Copyright (c) 2026 Mark Kolich
#
# Permission is hereby granted, free of charge, to any person obtaining a copy
# of this software and associated documentation files (the "Software"), to deal
# in the Software without restriction, including without limitation the rights
# to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
# copies of the Software, and to permit persons to whom the Software is
# furnished to do so, subject to the following conditions:
#
# The above copyright notice and this permission notice shall be included in all
# copies or substantial portions of the Software.
#
# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
# IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
# FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
# AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
# LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
# OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
# SOFTWARE.

# Builds Qix.saver, a macOS screen saver for Apple silicon Macs.
#
#   ./build.sh            build macos/build/Qix.saver
#   ./build.sh install    build, then install into ~/Library/Screen Savers
#
# Needs only the Xcode Command Line Tools (xcode-select --install).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
out="$here/build"
saver="$out/Qix.saver"
min_macos=12.0

rm -rf "$out"
mkdir -p "$saver/Contents/MacOS" "$saver/Contents/Resources" "$out/obj"

# Apple silicon only by default: recent Command Line Tools no longer ship the
# x86_64 Swift support libraries. Set ARCHS="arm64 x86_64" for a universal
# build with a toolchain that still has them.
archs=(${ARCHS:-arm64})
slices=()
for arch in "${archs[@]}"; do
  swiftc -O -swift-version 5 -module-name Qix \
    -target "$arch-apple-macos$min_macos" \
    -emit-library -Xlinker -bundle \
    -framework ScreenSaver -framework AppKit \
    -o "$out/obj/Qix-$arch" \
    "$here/QixView.swift"
  slices+=("$out/obj/Qix-$arch")
done
lipo -create "${slices[@]}" -output "$saver/Contents/MacOS/Qix"
rm -rf "$out/obj"

cp "$here/Info.plist" "$saver/Contents/Info.plist"
cp "$here"/Resources/* "$saver/Contents/Resources/" 2>/dev/null || true

# Ad-hoc signature: enough to run on this Mac. Sharing it with others needs a
# Developer ID signature and notarization.
codesign --force --sign - --timestamp=none "$saver"

echo "Built $saver"

if [ "${1:-}" = "install" ]; then
  dest="$HOME/Library/Screen Savers"
  mkdir -p "$dest"
  rm -rf "$dest/Qix.saver"
  cp -R "$saver" "$dest/"
  # The screen saver host caches loaded savers; restart it to pick up a new build.
  killall legacyScreenSaver 2>/dev/null || true
  echo "Installed to $dest/Qix.saver"
  echo "Choose it in System Settings > Screen Saver."
fi
