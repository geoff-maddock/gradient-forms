const path=require('path'),{launch}=require('./browser.js');const PAGE='file://'+path.join(__dirname,'../../dist/index.html');
const open=async b=>{const p=await b.newPage({viewport:{width:1300,height:850}});p.on('console',m=>/Web Inspector|preconnected/.test(m.text())||console.log('   |',m.text().slice(0,500)));p.on('pageerror',e=>console.log('   PAGEERROR',e.message));p.on('crash',()=>console.log('   CRASH'));
 await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{window.thumbStep=()=>false;window.prewarmStep=()=>{};}));await p.route(/^https?:/,r=>r.abort());await p.goto(PAGE);await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);await p.addScriptTag({path:path.join(__dirname,'page.js')});return p;};
const T=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
(async()=>{
 for(let i=0;i<8;i++){console.log('AUTO',i);const b=await launch();try{const p=await open(b);
  await T(p.evaluate(async()=>{resize=()=>{};canvas.width=canvas.height=200;const bad={},at=w=>{const e=gl.getError();if(e){bad[w+e]=(bad[w+e]||0)+1;}};
   const wp=waitForPrograms;waitForPrograms=async(...a)=>{at('before wait ');const r=await wp(...a);at('wait ');return r;};let k=0;const zero=[];const af=autoFrame;autoFrame=(...a)=>{at('between ');const r=af(...a);at('frame ');k++;if(autoSpread(r.px)<.01)zero.push(k);return r;};const dr=draw;draw=(...a)=>{at('before draw ');const r=dr(...a);at('draw ');return r;};
   setLayers([layerFromDef({vis:'cutup',preset:0,blend:0,key:0})],0);setPlaying(false);delete SETTINGS.mouseXY.cutup;SETTINGS.mouseMode='off';
   await autoFormSetup(false);console.log('pair',JSON.stringify(SETTINGS.mouseXY.cutup),'frames',k,'blank',zero.slice(0,20).join(),'of',zero.length,JSON.stringify(bad));k=0;zero.length=0;
   loadScene(sceneList().findIndex(s=>s.name==='Relay bloom'));setPlaying(false);
   for(const kind of['parallax','fan','scatter','follow','strongest']){await autoStackSetup(kind);console.log(kind,LAYERS.map(l=>Object.keys(l.routes||{}).length).join(''),'frames',k,'blank',zero.join(),JSON.stringify(bad),autoNote);}
  }),60000);
 }catch(e){console.log('   THROW',e.message.slice(0,300));}await b.close();}
 for(const [long,sound] of [[64,0],[128,0],[240,0],[720,0],[1080,0],[64,1],[240,1],[720,1]]){console.log('MP4',long,sound?'sound':'silent');const b=await launch();try{const p=await open(b);
  await T(p.evaluate(async([long,sound])=>{RT.hold();RT.vis('truchet');S.aspect=1;S.g.loop=2;await RT.compile(['truchet']);
   const vc=[];for(const codec of['avc1.640034','avc1.4d0034','avc1.42001f'])for(const hw of['no-preference','prefer-software','prefer-hardware'])try{vc.push(codec+' '+hw+' '+(await VideoEncoder.isConfigSupported({codec,width:long,height:long,bitrate:4e6,framerate:30,hardwareAcceleration:hw,avc:{format:'avc'}})).supported);}catch(e){vc.push(codec+' '+e.message)}console.log(vc.join('; '));
   window.saveFile=async(n,b)=>{console.log('saved',b.size);if(sound){const d=await decodeAudioFile(b);console.log('sound',d.duration,RT.onsets(d.getChannelData(0),d.sampleRate).join());}return'saved';};AUDIO.file=RT.wav(4,RT.thumps([.5,1.1,1.75,2.5]));Object.assign(EXP,{format:'mp4',long,fps:30,speed:1,repeats:1,mbps:4,aa:1,blur:0,bake:!!sound,sound:!!sound});
   const real=setProgress;setProgress=(f,m)=>{console.log('step',m);real(f,m);};openExport();await startExport();console.log(expEl.querySelector('#eStatus').textContent);
  },[long,sound]),40000);}catch(e){console.log('   THROW',e.message.slice(0,300));}await b.close().catch(()=>{});}
 process.exit(0);
})();
