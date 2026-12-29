const {launch}=require('../render/browser.js');const fs=require('fs'),path=require('path');
(async()=>{const b=await launch(['--enable-webgl-draft-extensions','--enable-privileged-webgl-extension']);const p=await b.newPage({viewport:{width:1280,height:800}});await p.route(/^https?:/,r=>r.abort());
await p.goto('file://'+path.resolve(process.env.PAGE_FILE||'dist/index.html'));await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);

const names=await p.evaluate(w=>w==='scenes'?SCENE_DEFS.map(d=>d.name):PICK_ORDER(),process.env.WHAT);const [part,of]=(process.env.PART||'1/1').split('/').map(Number);
for(let i=part-1;i<names.length;i+=of){const r=await p.evaluate(async([w,n])=>{BENCH_X=1;return runBenchmark({[w]:[n]},()=>{},{cancel:false})},[process.env.WHAT,names[i]]);const v=r[process.env.WHAT][names[i]];if(!i)console.log(r.gpu,r.method);console.log(['BENCH',process.env.WHAT,v?v.median:'?',v?v.p95:'',v&&v.compile||'',names[i]].join('\t'))}
await b.close();return;const r={};
console.log(r.gpu,r.method,r.failed.length);for(const k of ['visualizers','scenes'])for(const [n,v] of Object.entries(r[k]))console.log(['BENCH',k,v.median,v.p95,v.compile||'',n].join('\t'));await b.close()})().catch(e=>{console.log(String(e).slice(0,900));process.exit(1)})
