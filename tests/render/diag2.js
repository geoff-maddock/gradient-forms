const path=require('path'),{launch}=require('./browser.js');const PAGE='file://'+path.join(__dirname,'../../dist/index.html');
const open=async b=>{const p=await b.newPage({viewport:{width:1300,height:850}});p.on('console',m=>/Web Inspector|preconnected/.test(m.text())||console.log('   |',m.text().slice(0,500)));p.on('pageerror',e=>console.log('   PAGEERROR',e.message));p.on('crash',()=>console.log('   CRASH'));
 await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{};}));await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);await p.addScriptTag({path:path.join(__dirname,'page.js')});return p;};
const T=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
const plain=async b=>{const c=await b.newContext({viewport:{width:1300,height:850},hasTouch:true}),p=await c.newPage();p.on('console',m=>/Web Inspector|preconnected/.test(m.text())||console.log('   |',m.text().slice(0,900)));p.on('pageerror',e=>console.log('   PAGEERROR',e.message));p.on('crash',()=>console.log('   CRASH'));
 await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);return p;};
const auto=async(n,quiet)=>{const b=await launch();try{const p=await(quiet?open(b):plain(b));
  const r=await T(p.evaluate(async()=>{const bad={},ops=[];let k=0;
   const at=w=>{const e=gl.getError();if(e){const m=w+' '+e;bad[m]=(bad[m]||0)+1;if(ops.length<6)ops.push(m+' frame '+k+' t '+Math.round(performance.now()));}};
   for(const [n,f] of Object.entries({autoFrame,draw,waitForPrograms,thumbStep,prewarmStep})){const w=(...a)=>{at('before '+n);const r=f(...a);at('in '+n);if(n==='autoFrame'){k++;const s=autoSpread(r.px).toFixed(1);if(k<=6||s==='0.0'&&zero.length<30)zero.push(k+':'+s);}return r;};if(n==='autoFrame')autoFrame=w;if(n==='draw')draw=w;if(n==='waitForPrograms')waitForPrograms=async(...a)=>{at('before wait');const r=await f(...a);at('in wait');return r;};if(n==='thumbStep')thumbStep=w;if(n==='prewarmStep')prewarmStep=w;}
   const zero=[],out=[];resize=()=>{};canvas.width=canvas.height=200;
   setLayers([layerFromDef({vis:'cutup',preset:0,blend:0,key:0})],0);setPlaying(false);delete SETTINGS.mouseXY.cutup;SETTINGS.mouseMode='off';
   await autoFormSetup(false);out.push('pair '+SETTINGS.mouseXY.cutup+' '+zero.join(' '));zero.length=0;k=0;
   loadScene(sceneList().findIndex(s=>s.name==='Relay bloom'));setPlaying(false);
   for(const kind of['parallax','follow']){await autoStackSetup(kind);out.push(kind+' '+LAYERS.map(l=>Object.keys(l.routes||{}).length).join('')+' '+zero.join(' '));zero.length=0;k=0;}
   return out.concat(JSON.stringify(bad),ops.join('; '),'failed '+Object.keys(progFailed),'lost '+gl.isContextLost());
  }),70000);console.log('AUTO '+n+(quiet?' quiet':' busy')+'\n   '+r.join('\n   '));
 }catch(e){console.log('AUTO',n,'THROW',e.message.slice(0,300));}await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);};
const h264=async o=>{const b=await launch();let last='';try{const p=await b.newPage();p.on('console',m=>{last=m.text();});p.on('crash',()=>{last+=' CRASH';});
  await p.goto('about:blank');await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);
  const r=await T(p.evaluate(async o=>{const n=o.n||240,c=document.createElement('canvas');c.width=c.height=n;let g,x;if(o.src==='gl'){g=c.getContext('webgl2',{preserveDrawingBuffer:true});}else x=c.getContext('2d');
   let out=0,err='';const e=new VideoEncoder({output:()=>{out++;},error:e=>{err=e.message;}});
   const cfg={codec:o.codec||'avc1.640034',width:n,height:n,bitrate:4e6,framerate:30,...(o.lat?{latencyMode:o.lat}:{}),...(o.hw?{hardwareAcceleration:o.hw}:{}),...(o.annexb?{}:{avc:{format:'avc'}})};
   console.log('configure');e.configure(cfg);await new Promise(r=>setTimeout(r,200));console.log('configured '+e.state+err);
   for(let i=0;i<12;i++){if(g){g.clearColor(i/12,0,.5,1);g.clear(g.COLOR_BUFFER_BIT);}else{x.fillStyle=`rgb(${i*20},0,99)`;x.fillRect(0,0,n,n);}
    const t={timestamp:i*33333,duration:33333};let f;if(o.src==='buf'){f=new VideoFrame(new Uint8Array(n*n*4).fill(i*20),{...t,format:'RGBA',codedWidth:n,codedHeight:n});}else f=new VideoFrame(c,{...t,...(o.noalpha?{}:{alpha:'discard'})});
    console.log('frame '+i+' '+f.format);e.encode(f,{keyFrame:i===0});f.close();console.log('encoded '+i);await new Promise(r=>setTimeout(r,10));}
   console.log('flush');await e.flush();console.log('flushed');e.close();return out+' chunks '+err;
  },o),12000);console.log('H264',JSON.stringify(o),'OK',r);
 }catch(e){console.log('H264',JSON.stringify(o),'FAILED after:',last,'|',e.message.slice(0,150));}await Promise.race([b.close().catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);};
const first=async n=>{const b=await launch();try{const p=await plain(b);
  const r=await T(p.evaluate(async()=>{const out=[];resize=()=>{};canvas.width=canvas.height=200;setPlaying(false);let k=0;
   const ids=Object.keys(SCENES).filter(s=>!isFx(s)&&!autoUntested(s)&&!progCache[s]&&BANKS[s]).slice(0,45);
   for(const vis of ids){const l=layerFromDef({vis,preset:0,blend:0,key:0}),c=autoCopies([l]);const s=[];
    await waitForPrograms([vis]);gl.getError();const was=progCache[vis]?.pr;
    for(let i=0;i<4;i++){const f=autoFrame(c,.2);const e=gl.getError();s.push(autoSpread(f.px).toFixed(1)+(e?'!'+e:''));if(i===1)await new Promise(r=>setTimeout(r,20));}
    k++;if(new Set(s).size>1)out.push(vis+' '+s.join(' '));}
   for(let i=0;i<60;i++){const c=autoCopies([layerFromDef({vis:ids[i%Math.min(10,ids.length)],preset:0,blend:0,key:0})]);for(const f of autoFB){gl.deleteFramebuffer(f.fb);gl.deleteTexture(f.tex);}autoFB.length=0;const s=[0,1].map(()=>autoSpread(autoFrame(c,.2).px).toFixed(1));if(s[0]!==s[1])out.push('new target '+ids[i%Math.min(10,ids.length)]+' '+s.join(' '));}
   return [k+' tried',...out];}),80000);console.log('FIRST '+n+'\n   '+r.join('\n   '));
 }catch(e){console.log('FIRST',n,'THROW',e.message.slice(0,300));}await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);};
(async()=>{for(let r=0;r<3;r++)await Promise.all([0,1,2].map(i=>first(r+'.'+i)));process.exit(0);})();
