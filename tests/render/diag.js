const path=require('path'),{launch}=require('./browser.js');const PAGE='file://'+path.join(__dirname,'../../dist/index.html');
const Z='min(0, int(uPhase*.5))';
const V={
 none:s=>s, plain:s=>s.replace(/#define LOOP0 [^\n]*/,'#define LOOP0 0'),
 // the normal from one map call in a loop
 normal:s=>s.replace(/return normalize\(e\.xyy\*map\(p\+e\.xyy\)[^\n]*/,`vec3 n = vec3(0.); for(int i = ${Z}; i < 4; i++){ vec3 k = i == 0 ? e.xyy : i == 1 ? e.yyx : i == 2 ? e.yxy : e.xxx; n += k*map(p + k).x; } return normalize(n);`),
 // and mecha's edges and shadowing the same way
 calls:s=>V.normal(s).replace(/float mkSlope[\s\S]*?\n}\n/,'').replace(/float mkEdge\(vec3 p\)\{[^\n]*/,`float mkEdge(vec3 p){ vec3 a = vec3(0.), b = vec3(0.); for(int i = ${Z}; i < 8; i++){ int k = i & 3; vec3 e = k == 0 ? vec3(1., -1., -1.) : k == 1 ? vec3(-1., -1., 1.) : k == 2 ? vec3(-1., 1., -1.) : vec3(1.); float d = map(p + e*(i < 4 ? .0055 : .0012)).x; if(i < 4) a += e*d; else b += e*d; } return 1. - min(length(a)/.0055/max(length(b)/.0012, .01), 1.); }`)
   .replace(/ao = mix\(1\., \.5\*clamp\(map\(p \+ n\*\.05\)[^\n]*/,`{ float o = 0.; for(int i = ${Z}; i < 2; i++) o += .5*clamp(map(p + n*(i == 0 ? .05 : .14)).x/(i == 0 ? .04 : .1), 0., 1.); ao = mix(1., o, uAO); }`),
 // every loop starts at a number the compiler can't know, so it can't unroll it
 loops:s=>V.calls(s).replace(/for\((int \w+) = (-?\d+); /g,(m,v,n)=>`for(${v} = ${n} + ${Z}; `),
 // the pair of legs from one call
 legs:s=>V.loops(s).replace(/mkLeg\(q, -1\., hipY, liftA, fl\);\s*mkLeg\(q, 1\., hipY, liftB, fl\);/,`for(int i = ${Z}; i < 2; i++) mkLeg(q, i == 0 ? -1. : 1., hipY, i == 0 ? liftA : liftB, fl);`),
 // how long one copy of the model takes by itself: no normal, no shading
 bare:s=>s.replace(/return normalize\(e\.xyy\*map\(p\+e\.xyy\)[^\n]*/,'return vec3(0., 0., 1.);').replace('col = sceneShade(p, n, rd, m);','col = m;'),
};
(async()=>{
 const p=await (await launch()).newPage({viewport:{width:900,height:700}});p.setDefaultTimeout(900000);
 await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);
 await p.evaluate(()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{};setPlaying(false);});await p.waitForTimeout(3000);
 for(const c of process.env.CASE.split(' ')){const [id,v]=c.split(':'),was=await p.evaluate(i=>programSource(i),id),src=V[v](was);
  const r=await p.evaluate(async([src])=>{const t=performance.now(),{pr,fs}=beginProgram(VS,src+'\n//'+Math.random());while(pscExt&&!gl.getProgramParameter(pr,pscExt.COMPLETION_STATUS_KHR)&&performance.now()-t<300000)await new Promise(r=>setTimeout(r,50));gl.getProgramParameter(pr,gl.LINK_STATUS);const d=performance.now()-t;return d>=300000?'over 300 s':(d/1000).toFixed(1)+' s '+(gl.getProgramParameter(pr,gl.LINK_STATUS)?'':'FAILED '+gl.getShaderInfoLog(fs));},[src]);
  console.log('TIME',id,v,src===was&&v!=='none'?'UNCHANGED':'',r);}
 process.exit(0);})();
