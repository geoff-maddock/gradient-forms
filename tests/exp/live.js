// plays each heavy form and times its frames before, while and after its settled program takes over; then compares the two pictures
const {launch}=require('../render/browser.js');const path=require('path');
(async()=>{const N=+(process.env.N||960);const b=await launch();const p=await b.newPage({viewport:{width:1440,height:1000}});p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/^https?:/,r=>r.abort());await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{}}));
await p.goto('file://'+path.resolve('dist/index.html'));await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);await p.addScriptTag({path:'tests/render/page.js'});
const ids=process.env.IDS?process.env.IDS.split(','):await p.evaluate(()=>[...SETTLED_FORMS]);
for(const id of ids){const r=await p.evaluate(async([id,N])=>{SETTINGS.morph=0;pscExt||={COMPLETION_STATUS_KHR:gl.LINK_STATUS};RT.hold();setPlaying(false);RT.vis(id);RT.size(N,1);await RT.compile(scenesInUse());const P=progCache[id];S.g.grain=0;
 const q=new Uint8Array(4),step=()=>new Promise(r=>requestAnimationFrame(()=>{const t=performance.now();phase=(phase+.002)%1;draw(phase,t/1000);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,q);r(performance.now()-t)}));
 playing=true;const T={before:[],compile:[],after:[]};const t0=performance.now();let started=0,ready=0,n=0,swap=[];
 while(performance.now()-t0<20000){const d=await step();if(P.settled?.length){if(!ready){ready=performance.now();T.compile.push(d)}else{T.after.push(d);if(T.after.length>=25)break}}else if(settling){started||=performance.now();T.compile.push(d)}else T.before.push(d)}
 const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:NaN;const Q=P.settled?.[0];
 const pic=X=>{const o=[];for(const ph of [.13,.47,.81]){const keep=P.settled;P.settled=X?keep:null;const s=settledAt.get(S);if(!X&&s)s.calm=1e9;draw(ph,1e6);o.push(RT.last);P.settled=keep}return o};
 let most=0,off=0,c=0;if(Q){const grab=on=>[.13,.47,.81].map(ph=>{const f=settledProgram;if(!on)settledProgram=(i,P)=>P;draw(ph,1);settledProgram=f;const a=new Uint8Array(N*N*4);gl.readPixels(0,0,N,N,gl.RGBA,gl.UNSIGNED_BYTE,a);return a});const A=grab(false),B=grab(true);A.forEach((x,k)=>{for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-B[k][i]);if(d>most)most=d;if(d>2)off++;c++}})}
 playing=false;return [med(T.before),med(T.after),med(T.before)/med(T.after),Math.max(...T.before.slice(3)),Math.max(...T.compile),T.after[0],ready-started,most,off/c*100].map(x=>+(+x).toFixed(3))},[id,N]).catch(e=>[String(e).slice(0,200)]);
 console.log(['LIVE',id,...r].join('\t'))}
console.log('id before after ratio worstBefore worstWhileCompiling+first firstAfter compileMs maxdiff %off');await b.close()})()
