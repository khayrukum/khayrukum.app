#!/usr/bin/env python3
"""REC-24: public recitations of the Tuhfa by other reciters, for measuring only: fetched where they are measured, never
committed, put in R2 or on the site.

  tuhfa-readers.py <reader: r1, r2> <folder>   downloads the reader's files from archive.org, checks each by its sha256,
                                               and writes one wav per bayt and clips.json, for bench.py --clips (REC-14)

tools/asr/tuhfa-readers.json holds the source, the licence as stated there, and where each bayt is in the files. The times
are kept there so that every run measures the same clips: a reader may say the chapters' titles (left out) or have the
last abyat in another order (each clip is named by its bayt in the site's text).
"""
import hashlib, json, os, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))


def fetch(item, name, sha, tries=4):
    """→ the file's bytes, or an error: a file that is not the one measured before is never used."""
    url = f'https://archive.org/download/{item}/{urllib.parse.quote(name)}'
    for t in range(tries):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
            break
        except OSError as e:
            if t == tries - 1:
                raise SystemExit(f'{item}: a file could not be downloaded after {tries} tries ({e})')
            time.sleep(5 * 2 ** t)
    if hashlib.sha256(b).hexdigest() != sha:
        raise SystemExit(f'{item}: a file is not the one measured before (sha256)')
    return b


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    from bench import SR, load, write_wav
    who, out = sys.argv[1:]
    man = json.load(open(os.path.join(HERE, 'tuhfa-readers.json'), encoding='utf-8'))['readers']
    if who not in man:
        sys.exit(f'no reader «{who}»: {", ".join(man)}')
    r = man[who]; src = os.path.join(out, 'src'); os.makedirs(src, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        for k, b in zip(r['files'], ex.map(lambda f: fetch(r['item'], f['name'], f['sha256']), r['files'].values())):
            open(os.path.join(src, k + '.mp3'), 'wb').write(b)
    items, waves = [], {}
    for ref, f, a, b in r['clips']:
        x = waves[f] if f in waves else waves.setdefault(f, load(os.path.join(src, f + '.mp3')))
        name = f'{who}-{ref.replace(":", "")}.wav'
        write_wav(os.path.join(out, name), x[round(a * SR):None if b is None else round(b * SR)])
        items.append({'file': name, 'reader': who, 'ref': ref, 'case': 'ok'})
    json.dump({'schema': 'asr-clips', 'version': '1', 'set': f'tuhfa-{who}', 'note': 'a public recitation, for measuring only', 'items': items},
              open(os.path.join(out, 'clips.json'), 'w', encoding='utf-8'))
    print(f'{who}: {len(items)} abyat from {len(r["files"])} files', file=sys.stderr)


if __name__ == '__main__':
    main()