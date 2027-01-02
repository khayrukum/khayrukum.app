// NFR-TYP-09: Quran text as an element in the Quran face draws it — and the way back for a selection copied by hand.
// Which face the page view draws in is decided once, before anything is drawn (core/ui.js `initPage` calls `khQf`,
// which only the pages that import this module have, and not the hub's: it draws no Quran text, NFR-PERF-02),
// and never changed (no re-render, no layout jump). `<html data-qf="h">`: the Complex's Hafs font has arrived; the
// stylesheet names it, and `qdraw` maps the text, only then. «a»: «Amiri Quran» and Tanzil's own characters — the build
// has no Hafs face, the file failed, or it did not come within 1.5 s (a font that comes later swaps nothing).
// What is stored, compared, counted, copied by a button or drawn in another face is Tanzil's own (DATA-69).
// (Written close: the precache counts every byte, OFF-05c.)
import { joinPauses, toHafs, fromHafs } from './refs.js';

const doc=globalThis.document;
// (with it comes «Amiri», which draws the verse number and what the Hafs font lacks: a view that sizes its text
// before that face is in would be sized too large and cut — STG-04, the tester 2026-12-28)
if(doc)globalThis.khQf=()=>Promise.race([Promise.all([doc.fonts.load('1em "KFGQPC Hafs"','\u0628'),doc.fonts.load('1em Amiri','\uFD3F\u0665').catch(()=>0)]).then(x=>x[0]),new Promise(r=>setTimeout(r,1500,[]))])
  .catch(()=>[]).then(x=>{doc.documentElement.dataset.qf=x.length?'h':'a';});
export const qdraw=text=>(doc?.documentElement.dataset.qf==='h'?toHafs(joinPauses(text)):joinPauses(text));

// a selection that touches text in the Hafs face goes to the clipboard as plain text, widened to whole words, with
// Tanzil's characters put back in those parts only (on our own text a sukun would become the round zero)
const hf=t=>t.nodeType===3&&getComputedStyle(t.parentNode).fontFamily.startsWith('"KF');
doc?.addEventListener('copy',e=>{
  const s=getSelection();if(doc.documentElement.dataset.qf!=='h'||s.isCollapsed)return;
  const r=s.getRangeAt(0).cloneRange(),{startContainer:a,startOffset:i,endContainer:b,endOffset:j}=r;
  if(hf(a)&&/\S/.test(a.data[i]||''))r.setStart(a,a.data.slice(0,i).search(/\S*$/));   // only an edge inside a word is widened
  if(hf(b)&&/\S/.test(b.data[j-1]||''))r.setEnd(b,j+b.data.slice(j).search(/\s|$/));
  s.removeAllRanges();s.addRange(r);
  const w=document.createTreeWalker(r.commonAncestorContainer.parentNode,4);
  let out=''+s,at=0,hit;
  for(let t;(t=w.nextNode());){
    if(!r.intersectsNode(t)||!hf(t)||getComputedStyle(t.parentNode).userSelect==='none')continue;
    const p=t.data.slice(t===r.startContainer?r.startOffset:0,t===r.endContainer?r.endOffset:t.length).trim(),k=out.indexOf(p,at),q=fromHafs(p);
    if(k>=0){out=out.slice(0,k)+q+out.slice(k+p.length);at=k+q.length;hit=1;}
  }
  if(hit){e.clipboardData.setData('text/plain',out);e.preventDefault();}
});
