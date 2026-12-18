// Optional integration test. Run with jsdom available on NODE_PATH, after npm run build.
const {JSDOM}=require('jsdom'), fs=require('node:fs'), assert=require('node:assert/strict');
const page=fs.readFileSync('dist/index.html','utf8');
const dom=new JSDOM(page,{url:'https://studio.test/',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
w.ResizeObserver=class {observe(){}};
w.requestAnimationFrame=fn=>{ w.nextFrame=fn; };
// Exercise the export lifecycle with stub GPU calls. No pixel or shader assertions here.
const gl=new Proxy({LINK_STATUS:1,ACTIVE_UNIFORMS:2,FRAMEBUFFER_COMPLETE:3,
  getExtension:()=>null, checkFramebufferStatus:()=>3, getProgramParameter:(_,id)=>id===2?0:true
},{get:(o,k)=>o[k]??(String(k).toUpperCase()===k?4:()=>({}))});
w.HTMLCanvasElement.prototype.getContext=kind=>kind==='webgl2'?gl:new Proxy({},{get:(o,k)=>o[k]||(()=>({addColorStop(){},width:8}))});
w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,AA==';
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.confirm=()=>true;
w.TextEncoder=TextEncoder;
w.TextDecoder=TextDecoder;
w.eval(w.document.querySelector('script:not([type])').textContent+
  '\nwindow.studio={get job(){return recording},set save(fn){saveFile=fn},set encode(fn){encodePngSequence=fn},startExport,EXP,resize,renderFrame,progFailed,progCache,canvas,tick,GRADE,projectData,parseProject,openProject,tlSeek,tlAdd,tlOpen,tlStop,tlLength,timelinePlan,openExport,closeExport,exportPlan,clipKeys,cleanKeys,palSample,bakeBands,loadScene,SCENE_DEFS,seqAdd,stageAdd,workspace,selectVisualizer,PICK_ORDER,get state(){return S}, get clips(){return TL.clips},get lanes(){return TL.lanes}, get fade(){return xfade},get blank(){return TL_BLANK},get overlays(){return TL_OVER},get head(){return tlHead},set job(x){exportJob=recording=x}};');
setImmediate(async()=>{
  try{
    const g=w.studio, by=id=>w.document.getElementById(id);
    assert.equal(typeof w.nextFrame,'function');
    w.nextFrame(50);
    // CSS must respect hidden even when the menu has a flex layout.
    function checkMenu(open){
      assert.equal(by('more').getAttribute('aria-expanded'),String(open));
      assert.equal(by('moreMenu').hidden,!open);
      assert.equal(w.getComputedStyle(by('moreMenu')).display,open?'flex':'none');
    }
    checkMenu(false);
    by('more').click(); checkMenu(true);
    by('more').click(); checkMenu(false);
    by('more').click(); by('stage').click(); checkMenu(false);
    by('more').click();
    w.document.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    checkMenu(false);
    assert.equal(w.document.activeElement,by('more'));
    by('more').click(); by('reset').click(); checkMenu(false);
    for(const mode of ['compose','perform','explore']) g.workspace(mode);
    for(const id of g.PICK_ORDER()){
      g.selectVisualizer(id,0);
      g.parseProject(g.projectData());
    }
    // A single ink is valid for Contour lines. Empty palettes still fail.
    g.selectVisualizer('fxContour',2);
    const topo = g.projectData();
    assert.deepEqual([...topo.look.layers[0].st.pal.stops],['#efe9dc']);
    g.parseProject(topo);
    topo.look.layers[0].st.pal.stops = [];
    assert.throws(()=>g.parseProject(topo),/Invalid or unsupported/);
    for(let i=0;i<g.SCENE_DEFS.length;i++){
      g.loadScene(i); g.parseProject(g.projectData());
    }
    g.selectVisualizer("flower",0); g.seqAdd(); g.stageAdd();
    by('stgLock').click(); assert.equal(by('stgAdd').disabled,true);
    assert.equal(w.document.querySelector('.stgFire').disabled,false);
    by('stgLock').click();
    g.tlOpen(true);
    for(const [start,end,track,off] of [[0,4,0,0],[3,6,0,0],[2,5,1,0],[7,8,0,1]]){
      const c=g.tlAdd(); Object.assign(c,{start,end,track,off,trans:'fade'});
    }
    g.lanes[1]=2;
    g.tlSeek(3.5);
    g.openExport();
    assert.equal(by('eSeq').value,'timeline');
    const plan=g.exportPlan();
    assert.equal(plan.total,240);
    assert.equal(g.timelinePlan(30,2).total,120);
    for(let i=0;i<240;i++){
      const ph=plan.phaseAt(i);
      assert.equal(g.blank,i>=180&&i<210);
      assert.equal(g.overlays.length,i>=60&&i<150?1:0);
      if(i===105) assert.equal(g.fade.k,.5);
      if(i===210) assert.ok(Math.abs(ph-1/g.clips[3].look.layers[0].st.g.loop)<.00001);
    }
    const original=g.state, previewWidth=g.canvas.width;
    let saves=0, sampled=0;
    g.save=async()=>{ saves++; return 'saved'; };
    g.EXP.format='png'; g.EXP.long=1350; g.EXP.aa=4; g.EXP.blur=.5;
    g.GRADE.shoulder=.5;
    g.encode=async plan=>{
      g.resize();
      assert.equal(g.canvas.width,plan.w);
      assert.equal(g.canvas.height,plan.h);
      w.nextFrame=null; g.tick(100);
      assert.equal(typeof w.nextFrame,'function');
      for(const i of [0,89,105,180,210,239]){
        g.renderFrame(plan.phaseAt(i),i/plan.fps,plan); sampled++;
      }
      return {size:128};
    };
    await g.startExport();
    assert.equal(sampled,6,by('eStatus').textContent);
    assert.equal(saves,1);
    assert.equal(g.canvas.width,previewWidth);
    assert.equal(g.state,original);
    g.encode=async()=>{ g.job.cancel=true; return null; };
    await g.startExport();
    assert.match(by('eStatus').textContent,/cancelled/);
    assert.equal(g.job,null);
    const id=plan.scenes[0];
    delete g.progCache[id]; g.progFailed[id]='test failure';
    await g.startExport();
    assert.match(by('eStatus').textContent,/test failure/); assert.equal(saves,1);
    delete g.progFailed[id];
    g.closeExport(); assert.equal(g.head,3.5);
    by('studioTools').click();
    const takes=w.document.querySelectorAll('.takes button');
    takes[0].click(); const first=JSON.stringify(g.state);
    takes[1].click(); takes[0].click(); assert.equal(JSON.stringify(g.state),first);
    by('studioTools').click();
    const keys=g.cleanKeys([{t:0,key:'scale',v:1,ease:'linear'},{t:2,key:'scale',v:2}]);
    assert.equal(g.clipKeys(keys,1).scale,1.5);
    const project=JSON.parse(JSON.stringify(g.projectData()));
    project.sequenceName='  Opening   set ';
    assert.equal(g.openProject(project),'Project opened.');
    assert.equal(g.projectData().sequenceName,'Opening set');
    delete project.sequenceName;
    assert.equal(g.openProject(project),'Project opened.');
    assert.equal(g.projectData().sequenceName,'');
    assert.equal(g.clips.length,4);
    const bad=structuredClone(project); bad.timeline.clips[0].look.layers[0].st.scene='missing';
    assert.match(g.openProject(bad),/Cannot/); assert.equal(g.clips.length,4);
    const ramp={mode:1,stops:['#000000','#ffffff','#ff0000'],positions:[0,.5,.5]};
    assert.equal(g.palSample(ramp,0,.5).join(','),'1,0,0');
    g.canvas.dispatchEvent(new w.Event('webglcontextlost',{cancelable:true}));
    g.canvas.dispatchEvent(new w.Event('webglcontextrestored'));
    assert.equal(Object.keys(g.progCache).length,0);
    g.job={cancel:false}; w.nextFrame(100);
    const pcm=Float32Array.from({length:48000},(_,i)=>i<24000?0:Math.sin(i*Math.PI/400));
    const bands=await g.bakeBands({sampleRate:48000,length:pcm.length,numberOfChannels:1,getChannelData:()=>pcm});
    assert.equal(bands[49].aBass,0); assert.equal(bands[50].aOnset,1);
    console.log('Studio integration passed');
  }finally{w.close();}
});
