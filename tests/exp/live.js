// how the page runs on this machine: first picture, hitches in the first half minute, and the page's own work per frame for a few looks
const {launch}=require('../render/browser.js');const path=require('path');
(async()=>{const b=await launch();const p=await b.newPage({viewport:{width:1440,height:900}});await p.route(/^https?:/,r=>r.abort());
await p.addInitScript(()=>{window.LT=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LT.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true});window.FR=[];const f=t=>{FR.push(t);requestAnimationFrame(f)};requestAnimationFrame(f);});
const t0=Date.now();await p.goto('file://'+path.resolve(process.env.PAGE_FILE||'dist/index.html'));await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0&&LAYERS.every(l=>progCache[l.st.scene])&&!drawPending);
console.log('first picture',Date.now()-t0,'ms',await p.evaluate(()=>gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)));
const hitch=()=>p.evaluate(()=>{const d=FR.slice(1).map((t,i)=>t-FR[i]).sort((a,b)=>a-b);const r={frames:d.length,median:+d[d.length>>1].toFixed(1),p95:+d[Math.floor(d.length*.95)].toFixed(1),p99:+d[Math.floor(d.length*.99)].toFixed(1),max:+d[d.length-1].toFixed(0),over33:d.filter(x=>x>33).length,over100:d.filter(x=>x>100).length,long:LT.length,longMs:LT.reduce((s,x)=>s+x[1],0),programs:Object.keys(progCache).length,scale:renderScale(),size:canvas.width+'x'+canvas.height};FR.length=0;LT.length=0;return r});
await p.waitForTimeout(3000);console.log('load + 3 s',JSON.stringify(await hitch()));
for(let i=0;i<3;i++){await p.waitForTimeout(10000);console.log('next 10 s',JSON.stringify(await hitch()))}
const c=await p.context().newCDPSession(p);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:200});
for(const s of ['@petalVortex','Rave stack','Totem duet','@fever','@songform','@crossing','@mascots','Mercury seal']){
 await p.evaluate(async s=>{if(s[0]==='@')setLayers([layerFromDef({vis:s.slice(1),preset:0,blend:0,key:0})],0);else loadScene(SCENE_DEFS.findIndex(d=>d.name===s));await waitForPrograms(scenesInUse());window.prewarmStep=()=>{};window.thumbStep=()=>false},s);
 await p.waitForTimeout(2500);await hitch();await p.evaluate(()=>{window.TT=[];window.tick0??=tick;window.tick=n=>{const t=performance.now();tick0(n);TT.push(performance.now()-t)}});
 await c.send('Profiler.start');await p.waitForTimeout(4000);const {profile:pr}=await c.send('Profiler.stop');const h=await hitch();
 const tick=await p.evaluate(()=>{const d=TT.sort((a,b)=>a-b);window.tick=tick0;return [d[d.length>>1],d[Math.floor(d.length*.95)]].map(x=>+x.toFixed(2))});
 const F={},N=new Map(pr.nodes.map(n=>[n.id,n]));pr.samples.forEach((x,i)=>{const k=N.get(x).callFrame.functionName||'(anon)';F[k]=(F[k]||0)+pr.timeDeltas[i]/1000/h.frames});
 console.log(s,'tick ms',tick.join('/'),'frame',h.median,h.p95,'n',h.frames,h.size,'|',Object.entries(F).filter(([k])=>!/idle|program/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+' '+v.toFixed(3)).join(', '))}
await b.close()})().catch(e=>{console.log(String(e).slice(0,900));process.exit(1)})
