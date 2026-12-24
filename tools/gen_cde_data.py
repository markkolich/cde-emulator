#!/usr/bin/env python3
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

"""Convert CDE palettes (.dp) and backdrops (.pm XPM / .bm XBM) into one JS data file."""
import json, os, re, sys

src, out = sys.argv[1], sys.argv[2]
pal_dir = os.path.join(src, 'programs/palettes')
bd_dir = os.path.join(src, 'programs/backdrops')
SKIP = {'SunLogo'}          # vendor logo, not a generic backdrop

def hex16(s):
    s = s.strip().lstrip('#')
    n = len(s) // 3
    return '#' + ''.join(s[i * n:i * n + 2] for i in range(3)).lower()

palettes = {}
NAMED = {'black': '#000000', 'white': '#ffffff', 'red': '#ff0000', 'green': '#00ff00', 'blue': '#0000ff',
         'yellow': '#ffff00', 'cyan': '#00ffff', 'magenta': '#ff00ff', 'gray': '#bebebe', 'grey': '#bebebe'}
DYN = {'background': 'bg', 'foreground': 'fg', 'topShadowColor': 'ts', 'bottomShadowColor': 'bs', 'selectColor': 'sel'}
for f in sorted(os.listdir(pal_dir)):
    if not f.endswith('.dp'): continue
    cols = []
    for l in open(os.path.join(pal_dir, f)):
        l = l.strip()
        if l.startswith('#'): cols.append(hex16(l))
        elif l.lower() in ('black', 'white'): cols.append('#000000' if l.lower() == 'black' else '#ffffff')
    if len(cols) == 8: palettes[f[:-3]] = cols


backdrops = {}
for f in sorted(os.listdir(bd_dir)):
    name, ext = os.path.splitext(f)
    if name in SKIP or ext not in ('.pm', '.bm'): continue
    text = open(os.path.join(bd_dir, f), encoding='latin-1').read()
    if ext == '.pm':
        strs = re.findall(r'"([^"\n]*)"', text)
        w, h, nc, cpp = [int(v) for v in strs[0].split()[:4]]
        assert cpp == 1, f
        colors = {}
        for line in strs[1:1 + nc]:
            ch, rest = line[0], line[1:]
            sym = re.search(r'\bs\s+(\S+)', rest)
            col = re.search(r'\bc\s+(\S+)', rest)
            c = col.group(1) if col else 'black'
            c = hex16(c) if c.startswith('#') else NAMED.get(c.lower(), 'none' if c.lower() == 'none' else '#808080')
            d = DYN.get(sym.group(1)) if sym else None
            colors[ch] = d or c
        rows = strs[1 + nc:1 + nc + h]
        assert len(rows) == h and all(len(r) == w for r in rows), f
        if name == 'NoBackdrop' and name in backdrops: continue
        backdrops[name] = {'t': 'pm', 'w': w, 'h': h, 'c': colors, 'd': ''.join(rows)}
    else:
        w = int(re.search(r'_width\s+(\d+)', text).group(1))
        h = int(re.search(r'_height\s+(\d+)', text).group(1))
        body = text[text.index('{'):]
        bytes_ = [int(b, 16) for b in re.findall(r'0x([0-9a-fA-F]{2})', body)]
        assert len(bytes_) == ((w + 7) // 8) * h, f
        if name == 'NoBackdrop': backdrops[name] = {'t': 'none'}; continue
        backdrops[name] = {'t': 'bm', 'w': w, 'h': h, 'd': ''.join('%02x' % b for b in bytes_)}

hdr = """/* Palettes and backdrops from the Common Desktop Environment, converted from
 * cde/programs/palettes/*.dp and cde/programs/backdrops/*.{pm,bm}
 * (https://sourceforge.net/p/cdesktopenv/code).
 *
 * (c) Copyright 1993, 1994 Hewlett-Packard Company, International Business Machines Corp.,
 *     Sun Microsystems, Inc., Unix System Labs, Inc.
 * (c) Copyright 1993-2012 The Open Group; 2012- CDE Project contributors.
 * CDE is released under the GNU LGPL v2 or later; see docs/CDE-LICENSE.txt.
 * Generated file: do not edit by hand.
 */
"""
with open(out, 'w') as o:
    o.write(hdr)
    o.write('window.CDE = window.CDE || {};\n')
    o.write('CDE.CDE_PALETTES = ' + json.dumps(palettes, separators=(',', ':')) + ';\n')
    o.write('CDE.CDE_BACKDROPS = ' + json.dumps(backdrops, separators=(',', ':')) + ';\n')
print(len(palettes), 'palettes;', len(backdrops), 'backdrops:', ' '.join(backdrops))
