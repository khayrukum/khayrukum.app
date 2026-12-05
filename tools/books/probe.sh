#!/bin/sh
# Which hosts answer from GitHub Actions (books-fetch): status, size and the first characters of the text.
for u in "https://shamela.ws/book/3580/4" "https://read.shamela.ws/book/3580/4" "https://old.shamela.ws/index.php/book/3580" "https://www.islamweb.net/ar/library/content/" "https://al-maktaba.org/book/3580/4" "https://archive.org/advancedsearch.php?q=%D8%A7%D9%84%D8%A8%D8%B1%D9%87%D8%A7%D9%86+%D9%81%D9%8A+%D8%AA%D9%88%D8%AC%D9%8A%D9%87+%D9%85%D8%AA%D8%B4%D8%A7%D8%A8%D9%87&fl[]=identifier&fl[]=title&rows=20&output=json" "https://archive.org/advancedsearch.php?q=%D8%AF%D8%B1%D8%A9+%D8%A7%D9%84%D8%AA%D9%86%D8%B2%D9%8A%D9%84&fl[]=identifier&fl[]=title&rows=20&output=json"; do
  echo "== $u"; curl -sSL -m 30 -A "Mozilla/5.0" -o /tmp/p -w "%{http_code} %{size_download}\n" "$u"; head -c 1500 /tmp/p | tr '\n' ' '; echo
done
