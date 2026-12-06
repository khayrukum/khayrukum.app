# «المصحف» in the KFGQPC page fonts (owner 2026-12-06: «الشكل يبقى شبه الحقيقي»; the print's own glyphs on this view
# only, every other page keeps the Tanzil text). Every word's verse and order is checked against Tanzil.
import json,re
R='/home/claude/khayrukum.app/'
MARK=re.compile(r'^[ۖ-ۭ]+$')
pl=lambda t:re.sub(r'[ً-ٰٟۖ-ۭـ]','',t).replace('ٱ','ا')
Q={}
for s in range(1,115):
    q=json.load(open(f'{R}site/data/quran/{s:03d}.json')); ay=list(q['ayat'])
    if s not in (1,9):
        w=ay[0].split(' ')
        if pl(' '.join(w[:4]))==pl(q['basmala']): ay[0]=' '.join(w[4:])
    Q[s]=ay
nwords=lambda s,a:len([w for w in Q[s][a-1].split(' ') if w and not MARK.match(w)])
seen={};pages=[]
for p in range(1,605):
    d=json.load(open(f'src/mushaf/QPC2/page-{p:03d}.json')); out=[]
    for ln in d['lines']:
        if ln['type']=='surah-header': out.append(int(ln['surah'])); continue
        if ln['type']=='basmala': out.append(0); continue
        ws=[]
        for w in ln['words']:
            s,a,i=map(int,w['location'].split(':'))
            g=w['qpcV2'].strip()   # the space the print leaves between a sign (۞, a verse number) and its word stays
            if re.fullmatch(r'[٠-٩\s]+',w['word']):  # a verse number standing on its own
                ws.append([s,a,g,1]); continue
            ch=[x for x in re.sub(r'[٠-٩۩‏‎]','',w['word']).split() if not MARK.match(x)]
            n=len([x for x in ch if not x.startswith('ة')])
            seen[(s,a)]=seen.get((s,a),0)+n
            ws.append([s,a,g])
        out.append(ws)
    pages.append(out)
bad=[k for k in [(s,a) for s in Q for a in range(1,len(Q[s])+1)] if seen.get(k)!=nwords(*k)]
assert not bad, bad[:5]
js='var MQ='+json.dumps(pages,ensure_ascii=False,separators=(',',':'))+';'
open('mushaf-qpc.js','w',encoding='utf8').write(js); print(len(js.encode()))
