// draws each visualizer's first preset with its own program and with one whose settled sliders are constants: time and picture
const {launch}=require('../render/browser.js');const path=require('path');
(async()=>{const N=+(process.env.N||960);let b=null,p=null,used=0;
const open=async()=>{if(b)await b.close();b=await launch();p=await b.newPage({viewport:{width:900,height:700}});await p.route(/^https?:/,r=>r.abort());await p.goto('file://'+path.resolve(process.env.PAGE_FILE||'dist/index.html'));await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);await p.addScriptTag({path:'tests/render/page.js'});
await p.evaluate(()=>{RT.hold();setPlaying(false);SETTINGS.morph=0;grainOverride=0;
window.bakeSource=(src,pr,skip)=>src.replace(/^uniform (float|int) ([^;\[\]]+);/gm,(all,type,names)=>{const keep=[],out=[];for(const n of names.split(',').map(s=>s.trim())){if(/^(uPhase|uTime|uSeed|uGrain)$/.test(n)||skip.has(n)){keep.push(n);continue}const l=gl.getUniformLocation(pr,n);if(!l){keep.push(n);continue}const v=gl.getUniform(pr,l);out.push(type==='int'?`const int ${n} = ${v};`:`const float ${n} = ${glNum(v)};`)}return (keep.length?`uniform ${type} ${keep.join(', ')};`:'')+out.join(' ')});
window.glNum=x=>{const s=String(+x);return /[.e]/.test(s)?s:s+'.'};
window.timeIt=(ph0,n=5)=>{const q=new Uint8Array(4);const one=i=>{draw(ph0+i*.013,1);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,q)};one(0);one(1);const t=[];for(let i=0;i<n;i++){const a=performance.now();one(i);t.push(performance.now()-a)}t.sort((x,y)=>x-y);return t[n>>1]};
})};await open();
const ids=(process.env.IDS||'').split(',').filter(Boolean),all=await p.evaluate(()=>PICK_ORDER().filter(id=>!SCENES[id].points&&!SCENES[id].sim));
const [part,of]=(process.env.PART||'1/1').split('/').map(Number);
for(const id of (ids.length?ids:all).filter((_,i)=>i%of===part-1)){if(++used%20===0)await open();
 const r=await p.evaluate(async([id,N])=>{RT.vis(id);RT.size(N,1);await RT.compile(scenesInUse());const own=progCache[id];RT.frame(.3);RT.frame(.3);
  const skip=new Set();
  const src=bakeSource(programSource(id),own.pr,skip);const t0=performance.now();const {pr,fs}=beginProgram(VS,src);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return {err:shaderError(fs,src).message.slice(0,300)};
  const baked={pr,loc:activeLocs(pr),pts:null};const compile=performance.now()-t0;
  const a=timeIt(.1),A=[.13,.47,.81].map(ph=>RT.frame(ph,1));progCache[id]=baked;const b=timeIt(.1),B=[.13,.47,.81].map(ph=>RT.frame(ph,1));progCache[id]=own;const a2=timeIt(.1);progCache[id]=baked;const b2=timeIt(.1);progCache[id]=own;
  let most=0,off=0,n=0;A.forEach((x,k)=>{for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-B[k][i]);if(d>most)most=d;if(d>2)off++;n++}});
  return {a:Math.min(a,a2),b:Math.min(b,b2),compile,most,off:off/n}},[id,N]).catch(e=>({err:String(e).slice(0,200)}));
 console.log(r.err?`BAKE\t${id}\tERR ${r.err}`:['BAKE',(r.a/r.b).toFixed(2),r.a.toFixed(1),r.b.toFixed(1),'c'+r.compile.toFixed(0),'max'+r.most,(r.off*100).toFixed(3)+'%',id].join('\t'))}
await b.close()})().catch(e=>{console.log(String(e).slice(0,900));process.exit(1)})
