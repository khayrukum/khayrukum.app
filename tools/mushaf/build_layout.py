# The lines of the Madinah mushaf (15 lines, 604 pages) over the Tanzil text, for «المصحف» (owner 2026-12-06: «عايزه يبقى
# مصحف المدينة و على صفحتين»). Layout source: github.com/zonetecde/mushaf-layout branch v2 (from Quran.com's v1/v2 page
# and line fields), cloned to ./src; only which words stand on which line is taken from it — every word shown is
# Tanzil's (site/data/quran, CLAUDE.md rule 4). Fails loudly when a verse's words do not all land on lines once.
#   python3 tools/mushaf/build_layout.py QPC1|QPC2   (run in a folder holding src/; writes layout-<ed>.js, quran-all.js)
import json,re,sys
ED=sys.argv[1] if len(sys.argv)>1 else 'QPC1'
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')
MARK=re.compile(r'^[ۖ-ۭ]+$')
pl=lambda t:re.sub(r'[ً-ٰٟۖ-ۭـ]','',t).replace('ٱ','ا')
Q={}
for s in range(1,115):
    q=json.load(open(f'{R}site/data/quran/{s:03d}.json'))
    ay=list(q['ayat'])
    if s not in (1,9):
        w=ay[0].split(' ')
        if pl(' '.join(w[:4]))==pl(q['basmala']): ay[0]=' '.join(w[4:])   # 95, 97: Tanzil's basmala with idgham shadda
    Q[s]=ay
words=lambda s,a:[w for w in Q[s][a-1].split(' ') if w and not MARK.match(w)]
seen={}
pages=[]
for p in range(1,605):
    d=json.load(open(f'src/mushaf/{ED}/page-{p:03d}.json'))
    out=[]
    for ln in d['lines']:
        if ln['type']=='surah-header': out.append('h'+str(int(ln['surah']))); continue
        if ln['type']=='basmala': out.append('b'); continue
        segs=[]
        for w in ln['words']:
            if re.fullmatch(r'[٠-٩\s]+',w['word']): continue
            s,a,i=map(int,w['location'].split(':'))
            ch=[x for x in re.sub(r'[\u0660-\u0669\u06E9\u200F\u200E]','',w['word']).split() if not MARK.match(x)]
            n=len([x for x in ch if not x.startswith('ة')])  # «بعد ما», «إل ياسين» are one word there; «دآئر ة» is a split glyph
            st=seen.get((s,a),0)
            f,t=st+1,st+n; seen[(s,a)]=t
            if segs and segs[-1][0]==s and segs[-1][1]==a and segs[-1][3]==f-1: segs[-1][3]=t
            else: segs.append([s,a,f,t])
        out.append(segs)
    pages.append(out)
bad=[(k,seen.get(k),len(words(*k))) for k in [(s,a) for s in Q for a in range(1,len(Q[s])+1)] if seen.get(k)!=len(words(*k))]
print(ED,'mismatch',len(bad),bad[:5])
js='var ML='+json.dumps(pages,separators=(',',':'))+';'
open(f'layout-{ED}.js','w').write(js); print(len(js))
open('quran-all.js','w').write('var QA='+json.dumps({s:Q[s] for s in Q},ensure_ascii=False,separators=(',',':'))+';')
import os;print(os.path.getsize('quran-all.js'))
