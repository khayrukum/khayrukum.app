# «المصحف» on the site (MSH): from a checkout of github.com/zonetecde/mushaf-layout (branch v2, the data of Quran.com
# for the KFGQPC page fonts «QPC v2», the newer Madinah print) write
#   site/data/mushaf/lNN.json   the lines of 50 pages each: a number = a sura heading, 0 = a basmala line, else the
#                               words of the line as [sura, aya, glyphs of that page's font] (a fourth element: the
#                               number of Tanzil words the item stands for, when not one — four items in the print)
#   site/data/mushaf/index.json the page each sura's heading is on, and the line of each page where a rub' begins
#   site/data/quran/meta.json   `pages`: the first verse of each page of that print
#   tools/mushaf/qpc2.json      the pinned commit, the sha256 of every font file (tools/mushaf/fetch-fonts.mjs) and
#                               the page starts (tools/import-tanzil.mjs keeps them when it rewrites meta.json)
# Every word is checked to stand for a word of the Tanzil text (rule 4: the glyphs are the print's, on this view only).
#   python3 tools/mushaf/import_site.py <checkout>
import json,re,sys,hashlib,subprocess,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')+'/'
SRC=sys.argv[1].rstrip('/')+'/'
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
seen={};pages=[];first=[]
for p in range(1,605):
    d=json.load(open(f'{SRC}mushaf/QPC2/page-{p:03d}.json')); out=[]; f=None
    for ln in d['lines']:
        if ln['type']=='surah-header': out.append(int(ln['surah'])); continue
        if ln['type']=='basmala': out.append(0); continue
        ws=[]
        for w in ln['words']:
            s,a,i=map(int,w['location'].split(':'))
            if f is None: f=[s,a]
            g=w['qpcV2'].strip()   # the space the print leaves between a sign (۞, a verse number) and its word stays
            if re.fullmatch(r'[٠-٩\s]+',w['word']): ws.append([s,a,g]); continue  # a verse number on its own
            ch=[x for x in re.sub(r'[٠-٩۩‏‎]','',w['word']).split() if not MARK.match(x)]
            n=len([x for x in ch if not x.startswith('ة')]); assert n>=1,(p,w['location'])
            seen[(s,a)]=seen.get((s,a),0)+n
            ws.append([s,a,g] if n==1 else [s,a,g,n])   # MSH-14: an item that stands for more than one word says how many
        out.append(ws)
    assert len(out)<=15, p
    pages.append(out); first.append(f)
bad=[k for k in [(s,a) for s in Q for a in range(1,len(Q[s])+1)] if seen.get(k)!=nwords(*k)]
assert not bad, bad[:5]
assert first==sorted(first) and first[0]==[1,1]
os.makedirs(R+'site/data/mushaf',exist_ok=True)
for c in range(0,604,50):
    open(f'{R}site/data/mushaf/l{c//50+1:02d}.json','w',encoding='utf8').write(json.dumps(pages[c:c+50],ensure_ascii=False,separators=(',',':'))+'\n')
# where each rub' begins (the first word of its verse) and the page of each sura heading
meta=json.load(open(R+'site/data/quran/meta.json',encoding='utf8'))
RUB={(r['sura'],r['aya']):r['n'] for r in meta['rubs']}; got=set(); rub=[]; sura=[0]*114
for pi,pg in enumerate(pages):
    for li,l in enumerate(pg):
        if isinstance(l,int):
            if l: sura[l-1]=pi+1
            continue
        for w in l:
            k=(w[0],w[1])
            if k not in got:
                got.add(k)
                if k in RUB: rub.append([pi+1,li,RUB[k]])
assert len(rub)==240 and all(sura), (len(rub),sura)
open(R+'site/data/mushaf/index.json','w').write(json.dumps({'schema':'mushaf-index','print':'QPC v2','sura':sura,'rub':rub},separators=(',',':'))+'\n')
# meta.json keeps its layout: only the rows of `pages` and the name of the print change
mp=R+'site/data/quran/meta.json'; txt=open(mp,encoding='utf8').read()
old=json.loads(txt)['pages']; changed=sum(1 for a,b in zip(old,first) if a!=b)
a=txt.index('  "pages": ['); b=txt.index('  ],',a)
txt=txt[:a]+'  "pages": [\n'+',\n'.join(f'    [{s},{v}]' for s,v in first)+'\n'+txt[b:]
txt=re.sub(r'"mushaf": "[^"]*"','"mushaf": "مصحف المدينة (الطبعة الجديدة)"',txt,count=1)
open(mp,'w',encoding='utf8').write(txt)
sha=lambda f:hashlib.sha256(open(f,'rb').read()).hexdigest()
files={f'p{p:03d}.woff2':f'fonts/QPC2/p{p:03d}.woff2' for p in range(1,605)}
files['bsml.ttf']='fonts/QPC2/QPC2BSML.ttf'; files['surahs.ttf']='fonts/Surahs.ttf'
commit=subprocess.check_output(['git','-C',SRC,'rev-parse','HEAD'],text=True).strip()
json.dump({'repo':'zonetecde/mushaf-layout','commit':commit,'mushaf':'مصحف المدينة (الطبعة الجديدة)','pages':first,'files':{k:[v,sha(SRC+v),os.path.getsize(SRC+v)] for k,v in files.items()}},open(R+'tools/mushaf/qpc2.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print('pages written; page starts changed in meta.json:',changed)
