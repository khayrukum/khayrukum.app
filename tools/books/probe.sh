#!/bin/sh
# archive.org copies of the two mutashabihat references (shamela.ws answers bots with a challenge, which is not bypassed).
for q in 'title:(البرهان متشابه)' 'title:(أسرار التكرار)' 'title:(اسرار التكرار)' 'title:(درة التنزيل)' 'title:(درة التنزيل وغرة التأويل)' 'الكرماني متشابه القرآن' 'الإسكافي درة التنزيل'; do
  echo "== $q"
  curl -sSG -m 30 'https://archive.org/advancedsearch.php' --data-urlencode "q=$q" --data-urlencode 'fl[]=identifier' --data-urlencode 'fl[]=title' --data-urlencode 'rows=30' --data-urlencode 'output=json' \
    | python3 -c "import sys,json; [print(d['identifier'],'|',d.get('title')) for d in json.load(sys.stdin)['response']['docs']]"
done
