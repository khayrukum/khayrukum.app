#!/usr/bin/env python3
# Fetches the text of a book from shamela.ws, page by page (CLAUDE.md rule 6: the mutashabihat references), for
# reading and citing. The text is kept out of Git (the edition's notes belong to its editor); the workflow
# books-fetch.yml uploads it as an artifact.
#   python3 tools/books/fetch_shamela.py BOOK_ID FIRST LAST OUT.json
import json, re, sys, time, html, urllib.request

def text_of(page):
    # the page body is in <div class="nass ...">; notes follow in <p class="hamesh">
    m = re.search(r'<div[^>]*class="[^"]*nass[^"]*"[^>]*>(.*?)</div>\s*(?:<div|<footer|<nav)', page, re.S)
    body = m.group(1) if m else page
    body = re.sub(r'<br\s*/?>|</p>', '\n', body)
    notes = '\n'.join(re.sub(r'<[^>]+>', '', n) for n in re.findall(r'<p[^>]*class="[^"]*hamesh[^"]*"[^>]*>(.*?)</p>', body, re.S))
    body = re.sub(r'<p[^>]*class="[^"]*hamesh[^"]*"[^>]*>.*?</p>', '', body, flags=re.S)
    t = html.unescape(re.sub(r'<[^>]+>', '', body))
    title = re.search(r'<title>(.*?)</title>', page, re.S)
    return {'title': html.unescape(title.group(1).strip()) if title else '', 'text': re.sub(r'\n{3,}', '\n\n', t).strip(), 'notes': html.unescape(notes).strip()}

book, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
res = {}
for p in range(a, b + 1):
    for tries in range(2):
        try:
            req = urllib.request.Request(f'https://shamela.ws/book/{book}/{p}', headers={'User-Agent': 'Mozilla/5.0 (khayrukum.app reference fetch)'})
            res[p] = text_of(urllib.request.urlopen(req, timeout=20).read().decode('utf-8', 'replace')); break
        except Exception as e:
            time.sleep(3 * (tries + 1)); res[p] = {'error': str(e)}
    time.sleep(0.7)
    if p == a: print(json.dumps(res[p], ensure_ascii=False)[:1500])
json.dump(res, open(out, 'w'), ensure_ascii=False)
print(book, 'pages', len(res), 'errors', sum(1 for v in res.values() if 'error' in v))
