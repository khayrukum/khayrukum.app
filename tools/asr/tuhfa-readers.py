#!/usr/bin/env python3
"""REC-24: public recitations of the Tuhfa by other reciters, for measuring only: fetched where they are measured, never
committed, put in R2 or on the site.

  tuhfa-readers.py <reader: r1, r2> <folder>   downloads the reader's files from archive.org, checks each by its sha256,
                                               and writes one wav per bayt and clips.json, for bench.py --clips (REC-14)

tools/asr/tuhfa-readers.json holds the source, the licence as stated there, and where each bayt is in the files. The times
are kept there so that every run measures the same clips: a reader may say the chapters' titles (left out) or have the
last abyat in another order (each clip is named by its bayt in the site's text).
"""
import hashlib, http.client, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))


def checked(who, b, sha):
    """The bytes, or an error: a file that is not the one measured before is never used. The log is public, so an error
    names the reader by number only, never the item or the file."""
    if hashlib.sha256(b).hexdigest() != sha:
        raise SystemExit(f'{who}: a file is not the one measured before (sha256)')
    return b


def fetch(who, item, name, sha, tries=4):
    url = f'https://archive.org/download/{item}/{urllib.parse.quote(name)}'
    for t in range(tries):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
            break
        except (OSError, http.client.HTTPException) as e:
            if t == tries - 1:
                raise SystemExit(f'{who}: a file could not be downloaded after {tries} tries ({getattr(e, "code", type(e).__name__)})') from None
            time.sleep(5 * 2 ** t)
    return checked(who, b, sha)


def selftest():
    """A wrong file is refused, a failed download too, and neither error names the item or the file. No network."""
    good = hashlib.sha256(b'x').hexdigest()
    assert checked('r1', b'x', good) == b'x'

    def refused(f):
        try:
            f()
        except SystemExit as e:
            assert str(e).startswith('r1: ') and 'the-item' not in str(e) and 'the-file' not in str(e), 'the error names more than the reader'
            return True
        return False
    assert refused(lambda: checked('r1', b'y', good)), 'a file with another sha256 was accepted'
    was = urllib.request.urlopen

    def gone(req, timeout):
        raise urllib.error.HTTPError(req.full_url, 404, 'the-item/the-file.mp3', None, None)
    urllib.request.urlopen = gone
    try:
        assert refused(lambda: fetch('r1', 'the-item', 'the-file.mp3', good, tries=1)), 'a failed download went on'
    finally:
        urllib.request.urlopen = was
    print('tuhfa-readers.py: selftest ok')


def main():
    if sys.argv[1:] == ['--selftest']:
        return selftest()
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    from bench import SR, load, write_wav
    who, out = sys.argv[1:]
    man = json.load(open(os.path.join(HERE, 'tuhfa-readers.json'), encoding='utf-8'))['readers']
    if who not in man:
        sys.exit(f'no reader «{who}»: {", ".join(man)}')
    r = man[who]; src = os.path.join(out, 'src'); os.makedirs(src, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        for k, b in zip(r['files'], ex.map(lambda f: fetch(who, r['item'], f['name'], f['sha256']), r['files'].values())):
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