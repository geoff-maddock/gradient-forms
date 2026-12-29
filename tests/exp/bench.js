const {launch}=require('../render/browser.js');const fs=require('fs'),path=require('path');
(async()=>{const b=await launch(['--enable-webgl-draft-extensions','--enable-privileged-webgl-extension']);const p=await b.newPage({viewport:{width:1280,height:800}});await p.route(/^https?:/,r=>r.abort());
await p.goto('file://'+path.resolve(process.env.PAGE_FILE||'dist/index.html'));await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);
const r=await p.evaluate(()=>runBenchmark('all',()=>{},{cancel:false}));
console.log(r.gpu,r.method,r.failed.length);for(const k of ['visualizers','scenes'])for(const [n,v] of Object.entries(r[k]))console.log(['BENCH',k,v.median,v.p95,v.compile||'',n].join('\t'));await b.close()})().catch(e=>{console.log(String(e).slice(0,900));process.exit(1)})
