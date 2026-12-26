const path=require('path'),{launch}=require('./browser.js');const PAGE='file://'+path.join(__dirname,'../../dist/index.html');
const open=async b=>{const p=await b.newPage({viewport:{width:1300,height:850}});p.on('console',m=>console.log('   |',m.text().slice(0,500)));p.on('pageerror',e=>console.log('   PAGEERROR',e.message));p.on('crash',()=>console.log('   CRASH'));
 await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{};}));await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);await p.addScriptTag({path:path.join(__dirname,'page.js')});return p;};
const T=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
(async()=>{
 for(let i=0;i<5;i++){console.log('AUTO',i);const b=await launch();try{const p=await open(b);
  await T(p.evaluate(async()=>{resize=()=>{};canvas.width=canvas.height=200;
   const seen={};for(const k in gl){if(typeof gl[k]!=='function'||k==='getError')continue;const f=gl[k].bind(gl);gl[k]=(...a)=>{const r=f(...a);const e=gl.getError();if(e){const w=k+' '+e+' '+(new Error().stack||'').split('\n').slice(1,7).map(s=>s.split('@')[0]).join('<');seen[w]=(seen[w]||0)+1;if(seen[w]===1){let st='';try{st=' FBstatus '+gl.checkFramebufferStatus(gl.FRAMEBUFFER)+' prog '+(()=>{const q=gl.getParameter(gl.CURRENT_PROGRAM);return q?gl.getProgramParameter(q,gl.LINK_STATUS)+' '+gl.getProgramInfoLog(q):'none'})()}catch(x){}console.log('GLERR',w,st);}}return r;};}
   setLayers([layerFromDef({vis:'cutup',preset:0,blend:0,key:0})],0);setPlaying(false);SETTINGS.mouseMode='off';await waitForPrograms(['cutup']);
   const c=autoCopies(LAYERS,0),hs=[];for(let j=0;j<6;j++){hs.push(autoSpread(autoFrame(c,.2).px).toFixed(2));}console.log('spreads',hs.join());
   await autoFormSetup(false);console.log('pair',JSON.stringify(SETTINGS.mouseXY.cutup),'note',autoNote);
   loadScene(sceneList().findIndex(s=>s.name==='Relay bloom'));setPlaying(false);await waitForPrograms(scenesInUse());
   for(let j=0;j<4;j++)console.log('background',LAYERS.map((l,k)=>+autoIsBackground(k)).join(''));
   console.log('errors',JSON.stringify(seen).slice(0,1500));}),60000);
 }catch(e){console.log('   THROW',e.message.slice(0,300));}await b.close();}
 for(const mode of ['encode','close early','reset early','96k','mono','delay','full','cancel']){console.log('AAC',mode);const b=await launch();try{const p=await open(b);
  await T(p.evaluate(async mode=>{
   const enc=(cfg,n,end)=>new Promise(async(r,j)=>{let k=0;const e=new AudioEncoder({output:()=>k++,error:x=>{console.log('encoder error',x.name,x.message);r('error');}});e.configure(cfg);const ch=cfg.numberOfChannels;for(let i=0;i<n;i++){const d=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:4800,numberOfChannels:ch,timestamp:i*100000,data:new Float32Array(4800*ch).map((_,q)=>Math.sin(q/20)*.3)});e.encode(d);d.close();}
     try{if(end==='close')e.close();else if(end==='reset'){e.reset();e.close();}else{await e.flush();e.close();}}catch(x){console.log('end',x.name,x.message)}await new Promise(r=>setTimeout(r,500));r(k+' chunks');});
   const cfg={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000};console.log('support',JSON.stringify(await AudioEncoder.isConfigSupported(cfg)));
   if(mode==='encode')console.log(await enc(cfg,20));if(mode==='close early')console.log(await enc(cfg,20,'close'));if(mode==='reset early')console.log(await enc(cfg,20,'reset'));if(mode==='96k')console.log(await enc({...cfg,bitrate:96000},20));if(mode==='mono')console.log(await enc({...cfg,numberOfChannels:1,bitrate:128000},20));
   if(mode==='delay'){const lib=await loadMuxer('mp4');console.log('delay',await soundDelay('mp4',await soundCodec('mp4'),lib));}
   if(mode==='full'||mode==='cancel'){RT.hold();RT.vis('truchet');S.aspect=1;S.g.loop=2;await RT.compile(['truchet']);window.saveFile=async(n,b)=>{console.log('saved',b.size);const d=await decodeAudioFile(b);console.log('sound',d.duration,RT.onsets(d.getChannelData(0),d.sampleRate).join());return'saved';};AUDIO.file=RT.wav(4,RT.thumps([.5,1.1,1.75,2.5]));Object.assign(EXP,{format:'mp4',long:64,fps:30,speed:1,repeats:1,mbps:4,aa:1,blur:0,bake:true,sound:true});
     const real=setProgress;setProgress=(f,m)=>{console.log('step',m);real(f,m);};openExport();if(mode==='cancel')setTimeout(()=>{if(exportJob)exportJob.cancel=true;},700);await startExport();console.log(expEl.querySelector('#eStatus').textContent);await new Promise(r=>setTimeout(r,800));}
  },mode),40000);}catch(e){console.log('   THROW',e.message.slice(0,300));}await b.close().catch(()=>{});}
 process.exit(0);
})();
