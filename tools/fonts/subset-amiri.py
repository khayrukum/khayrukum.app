#!/usr/bin/env python3
"""Subset the two «Amiri» files to the letters the site shows (VIS-05, owner 2026-12-23: «أميري» عريض للعناوين,
both Amiri files cut down to the Arabic letters used; NFR-PERF-02 the hub's first visit, OFF-05 the precache).

    python3 tools/fonts/subset-amiri.py [--src local-fonts] [--out site/assets/fonts]
    python3 tools/fonts/subset-amiri.py --letters      # print the letter set only

--src holds the files as distributed (github.com/google/fonts ofl/amiri, re-wrapped as WOFF2 with the same glyphs:
Amiri-Regular → amiri-400.woff2, Amiri-Bold → amiri-700.woff2). local-fonts/ is not in Git; when a file is not
there it is taken from Git history (commit 972cae3, the last with the whole files, under site/assets/fonts/) into it.
Their sha256 are below, so a subset is always cut from the same files.

The letter set is taken from the real text, never typed: every character that appears in the UI strings and page
code (site/assets/js), the pages (site/**/*.html, manifest) and the data the site shows (site/data/**/*.json string
values: the Tuhfa, the hadith, exam titles, the Tanzil text — «Amiri» is the Quran font's fallback and the render
check draws verses in it) and that the font has: the Arabic letters, marks, digits and punctuation used, and the
few signs a string uses (× of «×١», − of «−٠٫٥»). Basic Latin (U+0020–U+007E) is always kept, so digits or a Latin
word in a title never fall back to another face.
All OpenType layout features are kept (shaping, marks, ligatures), as are the names and the licence (OFL, no
Reserved Font Name: the subset may keep the name «Amiri»).

tests/unit/fonts-subset.test.mjs reads the shipped WOFF2 files and fails when the site's text has a letter that the
subset lacks: run this tool again after adding text in a new letter.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'site'
FULL_AT = '972cae3'  # the last commit with the whole files
SOURCES = {  # file → sha256 of the file as distributed
    'amiri-400.woff2': 'fa6b99faf1618c03313cb788afb6f89c526121c3717a5b866eda7541ec799e6b',
    'amiri-700.woff2': '4de9feb94e08fec5463103f6ca6f7d134338134b951286820146b942422eef37',
}
LATIN = range(0x20, 0x7F)


def strings_of(v, out):
    if isinstance(v, str): out.append(v)
    elif isinstance(v, dict): [strings_of(x, out) for x in v.values()]
    elif isinstance(v, list): [strings_of(x, out) for x in v]


def site_text():
    """Every text the site can show: UI strings and page code, pages, and the string values of the data files."""
    parts = []
    for p in sorted(SITE.rglob('*')):
        rel = p.relative_to(SITE).as_posix()
        if not p.is_file() or rel.startswith(('assets/asr/', 'assets/fonts/', 'audio/', 'data/audio/', 'data/mushaf/')):
            continue
        if p.suffix in ('.js', '.html', '.webmanifest', '.txt'):
            parts.append(p.read_text('utf-8'))
        elif p.suffix == '.json':
            strings_of(json.loads(p.read_text('utf-8')), parts)
    return ''.join(parts)


def letters():
    """The characters the site shows (those the font lacks are left out when the font is cut)."""
    return sorted({ord(ch) for ch in site_text() if ord(ch) > 0x7F} | set(LATIN))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=str(ROOT / 'local-fonts'))
    ap.add_argument('--out', default=str(SITE / 'assets/fonts'))
    ap.add_argument('--letters', action='store_true')
    a = ap.parse_args()
    cps = letters()
    if a.letters:
        print(''.join(chr(c) for c in cps if c > 0x7F)); print(len(cps), 'code points', file=sys.stderr); return
    from fontTools import subset
    from fontTools.ttLib import TTFont
    for name, want in SOURCES.items():
        src = Path(a.src) / name
        if not src.exists():
            try:
                blob = subprocess.run(['git', '-C', str(ROOT), 'show', f'{FULL_AT}:site/assets/fonts/{name}'], capture_output=True, check=True).stdout
            except (OSError, subprocess.CalledProcessError):
                sys.exit(f'{src} is missing and not in Git history: put the Amiri files as distributed there (see the head of this file)')
            src.parent.mkdir(parents=True, exist_ok=True); src.write_bytes(blob)
        if hashlib.sha256(src.read_bytes()).hexdigest() != want:
            sys.exit(f'{src}: sha256 differs from the file as distributed')
        opts = subset.Options()
        opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.name_languages = ['*']; opts.name_legacy = True
        opts.notdef_outline = True; opts.glyph_names = False; opts.flavor = 'woff2'; opts.hinting = True
        f = TTFont(str(src), recalcTimestamp=False)  # the same text gives the same bytes
        have = set(f.getBestCmap())
        s = subset.Subsetter(opts); s.populate(unicodes=[c for c in cps if c in have]); s.subset(f)
        dst = Path(a.out) / name; dst.parent.mkdir(parents=True, exist_ok=True)
        f.flavor = 'woff2'; f.save(str(dst))
        print(f'{name}: {src.stat().st_size} → {dst.stat().st_size} bytes, {len([c for c in cps if c in have])} code points')


if __name__ == '__main__':
    main()
