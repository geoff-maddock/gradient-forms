const path=require('path'),{launch}=require('./browser.js');const PAGE='file://'+path.join(__dirname,'../../dist/index.html');
(async()=>{const [part,of]=(process.argv.find(a=>/^\d\/\d$/.test(a))||'0/1').split('/').map(Number);
 const b=await launch(),p=await b.newPage({viewport:{width:900,height:700}});p.setDefaultTimeout(600000);let t=Date.now();
 await p.addInitScript(()=>{const G=WebGL2RenderingContext.prototype;window.SLOW=[];for(const k of ['getProgramParameter','getShaderParameter','linkProgram','compileShader','drawArrays','drawArraysInstanced','readPixels','texImage2D','getUniformLocation','getActiveUniform']){const f=G[k];G[k]=function(...a){const t=performance.now(),r=f.apply(this,a),d=performance.now()-t;if(d>300)window.SLOW.push(k+' '+Math.round(d)+' at '+Math.round(t)+' '+(new Error().stack.split('\n').slice(2,5).map(s=>s.trim().split(' ')[1]).join('<')));return r;};}});
 await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);console.log('loaded',Date.now()-t);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);console.log('started',Date.now()-t);
 console.log(await p.evaluate(()=>SLOW.splice(0).join('\n')));
 const ids=await p.evaluate(()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{};setPlaying(false);return Object.keys(SCENES);});
 for(const id of ids.filter((_,i)=>i%of===part)){
  const r=await p.evaluate(async id=>{const t=performance.now();startsThisFrame=0;while(!progCache[id]&&!progFailed[id]&&performance.now()-t<240000){startsThisFrame=0;programState(id);pollPrograms();await new Promise(r=>setTimeout(r,30));}const c=performance.now()-t,o=[];
   for(let i=0;i<2;i++){const t=performance.now();try{setLayers([layerFromDef({vis:id,preset:0,blend:0,key:0})],0);setPlaying(false);canvas.width=canvas.height=160;draw(.3,1);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));}catch(e){o.push(e.message.slice(0,60));}o.push(Math.round(performance.now()-t));}
   return [Math.round(c),...o,progFailed[id]?'FAILED':'',SLOW.splice(0).join(' | ')];},id).catch(e=>['THROW',e.message.slice(0,100)]);
  if(r[0]==='THROW'||r[0]>1500||r[1]>1500)console.log('SLOW',id,...r);else console.log('ok',id,r[0],r[1],r[2]);}
 process.exit(0);})();
