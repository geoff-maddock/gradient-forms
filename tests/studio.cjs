// Optional integration test. Run with jsdom available on NODE_PATH, after npm run build.
const {JSDOM}=require('jsdom'), fs=require('node:fs'), assert=require('node:assert/strict');
const page=fs.readFileSync('dist/index.html','utf8');
{
  const manual=fs.readFileSync('dist/help.html','utf8');
  assert.equal(Buffer.from(page.match(/atob\('([a-zA-Z0-9+/=]+)'\)/)[1],'base64').toString(),manual);
  const ref=new JSDOM(manual,{runScripts:'outside-only'}).window;
  const doc=ref.document;
  ref.eval(doc.querySelector('script').textContent);
  const field=doc.getElementById('filter');
  field.value='K'; field.oninput();
  assert.equal(doc.querySelectorAll('.row:not([hidden])').length,1);
  field.value='loop length'; field.oninput();
  assert.ok(doc.querySelector('details:not([hidden])'));
  ref.onbeforeprint();
  assert.equal(doc.querySelectorAll('details:not([open])').length,0);
  ref.onafterprint();
  assert.equal(doc.querySelectorAll('details[open]').length,0);
  ref.close();
}
const dom=new JSDOM(page,{url:'https://studio.test/',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
w.document.querySelector('script:not([type])').append(`
window.cues={stageCueTick,parseStageTake,stageFire,runTarget,
  get pending(){return stagePending},get bank(){return STAGE.slots},
  get due(){return stageDue},get events(){return stageEvents},
  get replay(){return stageReplay},set ready(v){stageReady=v}};`);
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
// Expose the recipe helpers in the same scope as the studio script.
w.document.querySelector('script:not([type])').append('\nwindow.recipes={recipeLook,exValid,exCur,exSyncTiles};');
w.TextEncoder=TextEncoder;
w.TextDecoder=TextDecoder;
w.eval(w.document.querySelector('script:not([type])').textContent+
  '\nwindow.studio={cameraPose,cleanCamera,cleanTrack,strokeHandles,strokePoint,routedLayer,cleanRoutes,routeValue,cleanRepeater,copyTransforms,linkObject,layerOrientation,SCENES,scenesInUse,matteSource,trackPose,trackOwner,figurePulse,stepTestBeat,AUDIO,audioStart,audioStop,audioStep,audioWave,extremeVillain,revealPose,compactLook,expandLook,characterPack,characterEntry,parseCharacters,shoulderParent,shoulderPose,setMouseMode,setActiveLayer,get layers(){return LAYERS},get job(){return recording},set save(fn){saveFile=fn},set encode(fn){encodePngSequence=fn},startExport,EXP,resize,renderFrame,progFailed,progCache,canvas,tick,GRADE,projectData,parseProject,openProject,tlSeek,tlAdd,tlOpen,tlStop,tlLength,timelinePlan,openExport,closeExport,exportPlan,clipKeys,cleanKeys,palSample,bakeBands,loadScene,SCENE_DEFS,stageAdd,setTab,selectVisualizer,PICK_ORDER,get state(){return S}, get clips(){return TL.clips},get lanes(){return TL.lanes}, get fade(){return xfade},get blank(){return TL_BLANK},get overlays(){return TL_OVER},get head(){return tlHead},set job(x){exportJob=recording=x}};');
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
    {
      const before=JSON.stringify(g.projectData());
      by('studioHelp').focus();
      by('studioHelp').click();
      assert.equal(w.document.activeElement,by('helpSearch'));
      assert.ok(by('helpOverview').open);
      function searchHelp(q){
        by('helpSearch').value=q;
        by('helpSearch').dispatchEvent(new w.Event('input'));
        return [...by('help').querySelectorAll('.howTo:not([hidden])')];
      }
      assert.equal(searchHelp('unicorn xyz').length,0);
      assert.equal(by('noGuides').hidden,false);
      assert.ok(searchHelp('animated poster').length);
      assert.ok(searchHelp('split screen').length);
      const duration=searchHelp('How do I change my loop length?')[0];
      assert.ok(duration);
      duration.querySelector('button').click();
      assert.ok(by('help').hidden);
      assert.equal(w.document.activeElement,by('loopSeconds'));
      by('play').focus();
      w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'k'}));
      assert.ok(by('help').classList.contains('keysOnly'));
      searchHelp('shift r');
      const matches=by('help').querySelectorAll('.hk:not([hidden])');
      assert.equal(matches.length,1);
      assert.match(matches[0].textContent,/Randomise every/);
      by('helpKeys').dispatchEvent(new w.KeyboardEvent('keydown',{key:'k',bubbles:true}));
      assert.ok(by('help').hidden);
      by('studioHelp').click(); by('helpKeys').click();
      by('helpGuides').click();
      assert.ok(!by('help').classList.contains('keysOnly'));
      assert.ok(by('helpOverview').open);
      by('helpClose').click();
      by('studioHelp').click(); by('helpKeys').click();
      assert.ok(by('shortcutGuide').open);
      w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));
      assert.equal(w.document.activeElement,by('play'));
      w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'?'}));
      assert.ok(!by('help').hidden);
      searchHelp('reusable layers')[0].querySelector('button').click();
      assert.ok(by('layerGroups').open);
      function follow(term){
        by('studioHelp').click();
        searchHelp(term)[0].querySelector('.followGuide').click();
        assert.equal(by('walkthrough').hidden,false);
        assert.equal(by('help').hidden,true);
        assert.equal(by('walkCount').textContent,'1 / 3');
      }
      follow('loop length');
      by('walkShow').click();
      assert.equal(w.document.activeElement,by('loopSeconds'));
      by('walkNext').click();
      by('walkShow').click();
      assert.ok(by('tempo').open);
      assert.equal(w.document.activeElement,by('bpm'));
      by('tempo').open=false;
      by('walkFold').click();
      assert.ok(by('walkBody').hidden);
      by('walkFold').click();
      assert.equal(by('walkCount').textContent,'2 / 3');
      by('walkBack').click();
      assert.ok(by('walkBack').disabled);
      by('walkClose').click();
      assert.equal(w.document.activeElement,by('studioHelp'));
      follow('animated poster');
      by('walkExample').click();
      assert.equal(w.document.activeElement.textContent,'Phase loom');
      assert.ok(w.document.activeElement.classList.contains('guideFocus'));
      assert.equal(JSON.stringify(g.projectData()),before);
      by('walkNext').click();
      assert.ok(by('walkExample').hidden);
      by('walkNext').click();
      assert.equal(by('walkNext').textContent,'Done');
      by('walkNext').click();
      assert.ok(by('walkthrough').hidden);

      assert.equal(JSON.stringify(g.projectData()),before);
    }
    for(const tab of ['layers','live','look']) g.setTab(tab);
    // Simulate delayed permission, context startup, a bass hit and failed playback.
    {
      const audio=g.AUDIO, requests=[];
      const stream=()=>{
        const track=new w.EventTarget();
        track.stop=()=>{ track.stopped=true; };
        return {track,getTracks:()=>[track]};
      };
      Object.defineProperty(w.navigator,'mediaDevices',{configurable:true,value:{
        getUserMedia:()=>new Promise(resolve=>requests.push(resolve))
      }});
      const source=()=>({connect(){},disconnect(){}});
      audio.ctx={sampleRate:48000,resume:async()=>{},createMediaStreamSource:source,createMediaElementSource:source,
        createAnalyser:()=>({frequencyBinCount:1024,getByteFrequencyData:b=>b.fill(255,1,7),getByteTimeDomainData:b=>b.fill(128)})};
      const late=stream(), live=stream();
      by('auMic').click();
      assert.equal(by('auStop').disabled,false);
      by('auStop').click();
      requests.shift()(late);
      await new Promise(setImmediate);
      assert.equal(late.track.stopped,true);
      assert.equal(audio.analyser,null);
      let resume;
      audio.ctx.resume=()=>new Promise(resolve=>{resume=resolve;});
      const first=g.audioStart(), interrupted=stream();
      requests.shift()(interrupted);
      await new Promise(setImmediate);
      audio.ctx.resume=async()=>{};
      const next=g.audioStart();
      requests.shift()(live);
      assert.equal(await next,true);
      resume();
      assert.equal(await first,false);
      assert.equal(interrupted.track.stopped,true);
      assert.equal(audio.stream,live);
      g.audioStep(audio.last+100);
      assert.ok(g.audioWave('aBass')>.9);
      assert.equal(audio.hits,1);
      live.track.dispatchEvent(new w.Event('ended'));
      assert.equal(audio.analyser,null);
      assert.equal(audio.hits+audio.bass+audio.onset,0);
      assert.ok(audio.spec.every(x=>x===0));
      const Audio=w.Audio;
      let revoked;
      w.Audio=class {pause(){} removeAttribute(){} async play(){throw Error('decode failed');}};
      w.URL.createObjectURL=()=>'blob:test';
      w.URL.revokeObjectURL=url=>{revoked=url;};
      await assert.rejects(g.audioStart({}),/decode failed/);
      assert.equal(revoked,'blob:test');
      assert.equal(audio.src,null);
      assert.equal(audio.pending,'');
      audio.ctx=null;
      w.Audio=Audio;
      delete w.navigator.mediaDevices;
      delete w.URL.createObjectURL;
      delete w.URL.revokeObjectURL;
    }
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
      const entry=g.characterEntry(g.SCENE_DEFS[i].name,g.layers);
      if(entry.layers.filter(l=>l.st.scene==='boneOracle').length===1){
        const pack=JSON.parse(JSON.stringify(g.characterPack([entry])));
        assert.equal(g.parseCharacters(pack)[0].layers.length,entry.layers.length,entry.name);
      }
    }
    {
      // Build over a landscape, split the mirrored hands, then reuse the
      // same figure in a different scene without replacing its weather.
      const choose=(id,v)=>{
        const el=by(id); assert.ok(el && !el.disabled,id);
        el.value=String(v); el.dispatchEvent(new w.Event('change'));
      };
      const loadNamed=name=>g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name===name));
      {
        const json=JSON.stringify;
        for(let id=0;id<3;id++){
          const a=w.recipes.recipeLook(id,42,0), b=w.recipes.recipeLook(id,42,0,true);
          assert.ok(w.recipes.exValid(a) && w.recipes.exValid(b));
          assert.equal(json(a),json(w.recipes.recipeLook(id,42,0)));
          assert.notEqual(json(a),json(w.recipes.recipeLook(id,43,0)));
          assert.notEqual(a.layers[1].st.scene,'boneOracle');
          assert.equal(b.layers[1].st.scene,'boneOracle');
          for(const i of [0,2,3]) assert.equal(json(a.layers[i]),json(b.layers[i]));
          for(const l of a.layers){
            for(const [k,v] of Object.entries(l.st.p)){
              const def=g.SCENES[l.st.scene].params.find(d=>d[0]===k);
              assert.ok(def && v>=def[2] && v<=def[3],l.st.scene+' '+k+' '+v);
            }
          }
        }
        by('ovBtn').click();
        w.document.querySelector('[data-m="explore"]').click();
        choose('exRecipe',1);
        const batch=w.recipes.exCur().tiles;
        assert.equal(batch.length,9);
        const pins=by('recipeKeep').querySelectorAll('select');
        pins[0].value='2'; pins[0].onchange();
        pins[3].value='4'; pins[3].onchange();
        by('recipeFigure').click();
        by('recipeNext').click();
        const next=w.recipes.exCur().tiles;
        assert.equal(by('recipeSeed').value,'2');
        for(const c of next){
          assert.equal(json(c.layers[0]),json(batch[1].layers[0]));
          assert.equal(json(c.layers[3]),json(batch[3].layers[3]));
          assert.equal(c.layers[1].st.scene,'boneOracle');
        }
        assert.notEqual(next[0].layers[0].st,next[1].layers[0].st);
        by('exBack').click();
        assert.equal(pins[0].value,'2');
        assert.equal(by('recipeSeed').value,'1');
        w.recipes.exSyncTiles(batch.map(()=>({x:0,y:0,w:160,h:200})));
        w.document.querySelector('.exTile .exGo').click();
        assert.equal(g.layers.length,4);
        assert.equal(g.state.scene,'textEcho');
        const saved=g.parseProject(JSON.parse(json(g.projectData()))).current.layers;
        assert.equal(saved[3].st.text.str,batch[0].layers[3].st.text.str);
        assert.equal(saved[0].st.g.loop,12);
        const plan=g.exportPlan();
        assert.equal(plan.perLoop,12*plan.fps);
        assert.equal(plan.phaseAt(plan.perLoop),0);
      }
      // The transport edits layer 1 even when an upper layer is active.
      loadNamed('Soft circuit');
      const seconds=by('loopSeconds');
      const editSeconds=(value,key='Enter')=>{
        seconds.focus();
        seconds.value=String(value);
        seconds.dispatchEvent(new w.Event('input'));
        seconds.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      };
      const upper=g.layers.at(-1).st.g.loop;
      assert.equal(seconds.value,'10');
      editSeconds(7.5);
      assert.equal(g.layers[0].st.g.loop,7.5);
      assert.equal(g.layers.at(-1).st.g.loop,upper);
      assert.equal(w.document.querySelector('input[title^="Main loop (s)"]').value,'7.5');
      by('loopDouble').click();
      assert.equal(seconds.value,'15');
      by('undo').click();
      assert.equal(seconds.value,'7.5');
      editSeconds(12,'Escape');
      assert.equal(seconds.value,'7.5');
      editSeconds(2);
      assert.equal(by('loopHalf').disabled,true);
      editSeconds(60);
      assert.equal(by('loopDouble').disabled,true);
      editSeconds(61);
      assert.equal(seconds.value,'60');
      by('bpm').value='127';
      by('bars').value='4';
      by('barsApply').click();
      assert.equal(seconds.value,'7.559');
      by('loopHalf').click();
      assert.equal(g.layers[0].st.g.loop,480/127);
      by('bpm').value='120';
      loadNamed('Soft circuit');
      by('studioHelp').click();
      const posterGuide=[...by('help').querySelectorAll('.howTo')].find(d=>d.textContent.includes('Make an animated poster'));
      posterGuide.querySelector('.followGuide').click();
      by('walkNext').click();
      g.setActiveLayer(2);
      by('walkShow').click();
      assert.equal(w.document.activeElement.parentElement.dataset.title,'Text');
      assert.equal(by('walkCount').textContent,'2 / 3');
      by('walkClose').click();
      g.setActiveLayer(3);
      g.setTab('layers');
      const groupChecks=()=>[...by('groupList').querySelectorAll('input')];
      groupChecks()[1].checked=true;
      const marquee=g.layers[2];
      marquee.palLink=2; marquee.rate=3; marquee.off=.25;
      by('groupName').value='Type strip';
      by('groupSave').click();
      assert.match(by('groupStatus').textContent,/layer 1/);
      by('groupSave').click();
      assert.match(by('groupStatus').textContent,/name/);
      const data=JSON.parse(JSON.stringify(g.projectData()));
      assert.equal(data.layerGroups.length,1);
      const old={...data}; delete old.layerGroups;
      assert.equal(g.parseProject(old).layerGroups.length,0);
      assert.throws(()=>g.parseProject({...data,layerGroups:[{name:'Broken',layers:[]}]}));
      assert.equal(g.openProject(data),'Project opened.');
      loadNamed('Phase loom');
      const dest=g.layers.slice(), loop=dest[0].st.g.loop;
      g.setActiveLayer(1);
      by('groupAbove').click();
      assert.equal(g.layers.length,dest.length+2);
      assert.equal(g.layers[4],dest[2]);
      assert.equal(g.layers[2].st.scene,'textMarquee');
      assert.equal(g.layers[3].st.scene,'registration');
      assert.equal(g.layers[0].st.g.loop,loop);
      assert.deepEqual([g.layers[2].mask,g.layers[2].rate,g.layers[2].off,g.layers[2].palLink],[3,3,.25,2]);
      by('undo').click();
      assert.equal(g.layers.length,dest.length);
      by('groupInsert').click();
      g.layers[4].st.text.str='New title';
      by('groupInsert').click();
      assert.equal(g.layers[6].st.text.str,marquee.st.text.str);
      by('groupDelete').click(); by('groupDelete').click();
      assert.equal(g.projectData().layerGroups.length,0);
      assert.equal(g.layers.length,8);
      for(let i=0;i<3;i++){
        loadNamed('Phase loom');
        by('groupPick').selectedIndex=i;
        by('groupPick').dispatchEvent(new w.Event('change'));
        by('groupInsert').click();
        assert.equal(g.layers.length,6);
        g.parseProject(g.projectData());
      }
      groupChecks().forEach((el,i)=>{ el.checked=i===1; });
      by('groupName').value='Wings';
      by('groupSave').click();
      assert.match(by('groupStatus').textContent,/Bone oracle/);
      by('groupDelete').click(); by('groupDelete').click();
      for(const [name,fonts] of [
        ['Double bill',['Bodoni Moda','Syne']],
        ['Subcarrier',['Barlow Condensed']],
        ['Vesper tide',['Pirata One']]
      ]){
        loadNamed(name);
        assert.equal(g.state.aspect,.8);
        assert.equal(g.layers[0].st.g.loop,8);
        const saved=g.parseProject(g.projectData()).current.layers;
        assert.deepEqual(Array.from(saved.filter(l=>l.st.text),l=>l.st.text.font),fonts);
        assert.deepEqual(saved.map(l=>l.label),g.layers.map(l=>l.label));
      }
      loadNamed('Double bill');
      g.setActiveLayer(2);
      assert.ok(by('tBatch').hidden);
      by('tStr').value='ONE / TWO / ';
      by('tStr').dispatchEvent(new w.Event('input'));
      assert.equal(g.layers[0].st.text.str,'&');
      assert.equal(g.layers[2].st.text.str,'ONE / TWO / ');
      loadNamed('Sun dial');
      g.setActiveLayer(1);
      {
        const get=()=>g.layers[1].repeater;
        assert.equal(by('repeatMode').value,'ring');
        assert.equal(get().count,16);
        assert.equal(g.cleanRepeater({mode:'unknown'}),undefined);
        assert.equal(g.cleanRepeater({mode:'grid',count:1000}).count,24);
        assert.equal(g.cleanRepeater({mode:'grid',columns:-1}).columns,1);
        for(const mode of ['ring','grid','spiral']){
          choose('repeatMode',mode);
          const start=Array.from(g.copyTransforms(get(),0));
          assert.equal(start.length,64);
          assert.ok(start.every(Number.isFinite));
          assert.deepEqual(start,Array.from(g.copyTransforms(get(),1)));
          assert.notDeepEqual(start,Array.from(g.copyTransforms(get(),.125)));
          assert.equal(g.linkObject().L[1].repeater.mode,mode);
          assert.equal(g.parseProject(g.projectData()).current.layers[1].repeater.mode,mode);
        }
        const grid=g.cleanRepeater({mode:'grid',columns:3,count:5});
        const coords=g.copyTransforms(grid,0);
        assert.equal(coords[12],-coords[16]);
        by('layerRepeater').querySelector('input[type=checkbox]').click();
        by('layerDuplicate').click();
        assert.equal(g.layers[2].repeater.mirror,1);
        assert.notEqual(g.layers[2].repeater,get());
        choose('repeatMode','');
        assert.equal(g.layers[2].repeater,undefined);
        assert.equal(get().mode,'spiral');
        by('undo').click();
        assert.equal(g.layers[2].repeater.mode,'spiral');
      }
      loadNamed('Night shift');
      g.setActiveLayer(3);
      assert.equal(g.state.p.mode,6);
      assert.equal(g.state.p.timing,0);
      w.document.querySelector('[aria-label="Timing"] button[data-k="1"]').click();
      by('tStr').value='NIGHT SHIFT\nSIDE B';
      by('tStr').oninput();
      const poster=g.parseProject(JSON.parse(JSON.stringify(g.projectData()))).current.layers;
      assert.equal(poster[3].st.text.str,'NIGHT SHIFT\nSIDE B');
      assert.equal(poster[3].st.text.font,'Anton');
      assert.equal(poster[3].st.p.timing,1);
      assert.equal(poster[3].st.p.bend,1);
      assert.equal(poster[4].st.p.bend,-1);
      loadNamed('Mirror press');
      g.setActiveLayer(2);
      {
        const panel=()=>by('orientation');
        const flips=()=>panel().querySelectorAll('input[type=checkbox]');
        assert.ok(flips()[0].checked && !flips()[1].checked);
        const angle=panel().querySelector('input[type=range]');
        angle.value='90'; angle.oninput();
        const matrix=g.layerOrientation(g.layers[2]);
        assert.deepEqual(Array.from(matrix,x=>Math.round(x)||0),[0,-1,-1,0]);
        flips()[1].click();
        by('layerDuplicate').click();
        const saved=g.parseProject(g.projectData()).current.layers;
        for(const i of [2,3]){
          assert.equal(saved[i].turn,90);
          assert.equal(saved[i].flipX,1);
          assert.equal(saved[i].flipY,1);
        }
        flips()[0].click();
        assert.equal(g.layers[3].flipX,0);
        assert.equal(g.layers[2].flipX,1);
        by('undo').click();
        assert.equal(g.layers[3].flipX,1);
      }
      loadNamed('Signal pilgrim');
      {
        const wing=g.layers.findIndex(l=>l.st.scene==='thornWings');
        g.setActiveLayer(wing);
        const body=g.layers.find(l=>l.st.scene==='boneOracle');
        by('orientation').querySelector('input[type=checkbox]').click();
        assert.equal(body.flipX,1);
        assert.equal(g.layers[wing].flipX,0);
      }
      const textScenes=Object.keys(g.SCENES).filter(id=>g.SCENES[id].text && !g.SCENES[id].textFor);   // textFor: the Text section shows only with one of its settings
      assert.ok(textScenes.length>=13);
      for(const id of textScenes){
        g.selectVisualizer(id,0);
        assert.equal(by('tFont').options.length,49,id);
        assert.equal(by('tFont').value,g.state.text.font,id);
      }
      loadNamed('Echo press');
      g.setActiveLayer(2);
      assert.equal(by('tBatch').hidden,false);
      assert.match(by('tTargets').textContent,/Cyan plate.*Black key/);
      const inks=()=>g.layers.slice(1,4).map(l=>l.st.text);
      const originalFonts=inks().map(t=>t.font);
      const palettes=JSON.stringify(g.layers.map(l=>l.st.pal));
      by('tTogether').click();
      by('tFont').value='Syne';
      by('tFont').dispatchEvent(new w.Event('change'));
      assert.equal(by('tSample').style.fontWeight,'800');
      assert.ok(inks().every(t=>t.font==='Syne'));
      by('tNext').click();
      assert.ok(inks().every(t=>t.font==='Manrope'));
      by('tPrev').click();
      by('tStr').value='PULSE';
      by('tStr').dispatchEvent(new w.Event('input'));
      assert.equal(by('tSample').textContent,'PULSE');
      assert.ok(inks().every(t=>t.str==='PULSE' && t.font==='Syne'));
      assert.equal(JSON.stringify(g.layers.map(l=>l.st.pal)),palettes);
      assert.ok(g.parseProject(g.projectData()).current.layers.slice(1,4).every(l=>l.st.text.font==='Syne'));
      by('undo').click();
      assert.deepEqual(inks().map(t=>t.font),originalFonts);
      by('redo').click();
      g.setActiveLayer(1);
      assert.equal(by('tTogether').checked,false);
      by('tStr').value='SOLO';
      by('tStr').dispatchEvent(new w.Event('input'));
      g.setActiveLayer(2);
      assert.equal(inks()[0].str,'SOLO');
      assert.equal(by('tStr').value,'PULSE');
      assert.doesNotMatch(by('tTargets').textContent,/Cyan plate/);
      g.layers[3].st.text.useImage=1;
      g.setActiveLayer(0);
      g.setActiveLayer(2);
      assert.ok(by('tBatch').hidden);
      loadNamed('Echo press');
      g.setActiveLayer(2);
      const renameLayer=name=>{
        by('layerLabel').value=name;
        by('layerLabel').dispatchEvent(new w.Event('input'));
        by('layerRename').click();
      };
      renameLayer('  <em>Red ink</em>  ');
      for(const el of [by('groupList'),by('sharedMotion'),w.document.querySelector('.lyr.on .ln b')]){
        assert.ok(el.textContent.includes('<em>Red ink</em>'));
        assert.equal(el.querySelector('em'),null);
      }
      assert.equal(g.parseProject(g.projectData()).current.layers[2].label,'<em>Red ink</em>');
      by('layerDuplicate').click();
      assert.equal(g.layers[3].label,'<em>Red ink</em> copy');
      assert.notEqual(g.layers[3].st,g.layers[2].st);
      assert.notEqual(g.layers[3].st.pal,g.layers[2].st.pal);
      assert.notEqual(g.layers[3].track,g.layers[2].track);
      assert.equal(g.layers[3].track.id,1);
      by('undo').click();
      assert.equal(g.layers.length,5);
      by('redo').click();
      assert.equal(g.layers.length,6);
      g.setActiveLayer(3);
      renameLayer('');
      assert.ok(!g.layers[3].label);
      loadNamed('Liquid type');
      g.setActiveLayer(1);
      renameLayer('Letter mask');
      by('layerDuplicate').click();
      assert.ok(!g.layers[2].matteId);
      assert.equal(g.matteSource(g.layers[3],g.layers),g.layers[1]);
      g.setActiveLayer(3);
      assert.ok(by('matteSource').textContent.includes('Letter mask'));
      by('layerDuplicate').click();
      assert.equal(g.matteSource(g.layers[4],g.layers),g.layers[1]);
      loadNamed('Liquid type');
      g.setActiveLayer(2);
      assert.equal(by('matteSource').value,'1');
      assert.ok(g.scenesInUse().includes('textMarquee'));
      assert.equal(g.layers[1].on,false);
      const layerAction=(i,kind)=>w.document.querySelector('.lyr[data-i="'+i+'"] [data-a="'+kind+'"]').click();
      layerAction(1,'up');
      assert.equal(by('matteSource').value,'2');
      assert.equal(g.matteSource(g.layers[1],g.layers),g.layers[2]);
      by('layerMatte').querySelector('[data-k="1"]').click();
      by('layerMatte').querySelector('input[type=checkbox]').click();
      const savedMatte=g.parseProject(JSON.parse(JSON.stringify(g.projectData()))).current.layers;
      assert.equal(savedMatte[1].matteLuma,1);
      assert.equal(savedMatte[1].matteInvert,1);
      assert.equal(g.matteSource(savedMatte[1],savedMatte),savedMatte[2]);
      g.setActiveLayer(2);
      assert.ok(by('matteSource').disabled);
      layerAction(2,'x');
      assert.equal(g.layers[1].matte,undefined);
      by('undo').click();
      assert.equal(g.matteSource(g.layers[1],g.layers),g.layers[2]);
      groupChecks().forEach((el,i)=>{el.checked=i===1 || i===2;});
      by('groupName').value='Moving type';
      by('groupSave').click();
      by('groupInsert').click();
      assert.equal(g.matteSource(g.layers[4],g.layers),g.layers[5]);
      assert.notEqual(g.layers[5].matteId,g.layers[2].matteId);
      by('groupDelete').click(); by('groupDelete').click();
      loadNamed('Phase loom');
      g.setActiveLayer(1);
      choose('matteSource',2);
      assert.equal(g.matteSource(g.layers[1],g.layers),g.layers[2]);
      choose('matteSource','');
      assert.equal(g.layers[1].matte,undefined);
      loadNamed('Glass harbour');
      {
        const c=g.layers[0].camera, near=g.layers[3], frame=g.layers[4];
        const pose=(l,t,w=420,h=420)=>Array.from(g.cameraPose(c,l,t,w,h));
        assert.equal(by('cameraFixed').checked,true);
        assert.deepEqual(pose(frame,.25),[0,0,1,0]);
        assert.deepEqual(pose(near,0),pose(near,1));
        for(const [w,h] of [[360,640],[640,360],[420,420],[336,420]]){
          const [x,y,a,b]=pose(near,.5,w,h);
          assert.ok(Math.abs(x+(a*c.focusX+b*c.focusY*h/w)/2-c.focusX/2)<1e-8);
          assert.ok(Math.abs(y+(a*c.focusY-b*c.focusX*w/h)/2-c.focusY/2)<1e-8);
        }
        assert.ok(pose(near,.5)[2]<pose(g.layers[0],.5)[2]);
        assert.equal(g.cleanCamera({cycles:45}).cycles,8);
        by('cameraOn').click();
        assert.deepEqual(pose(near,.25),[0,0,1,0]);
        by('cameraOn').click();
        g.setActiveLayer(3);
        const depth=by('sceneCamera').querySelectorAll('input[type=range]');
        depth[depth.length-1].value='1.23';
        depth[depth.length-1].oninput();
        by('cameraFixed').click();
        const saved=g.parseProject(JSON.parse(JSON.stringify(g.projectData()))).current.layers;
        assert.equal(saved[3].cameraFixed,true);
        assert.equal(saved[3].cameraDepth,1.23);
        assert.equal(saved[0].camera.focusX,c.focusX);
        layerAction(0,'up');
        assert.equal(g.layers[0].camera.panX,c.panX);
        layerAction(0,'x');
        assert.equal(g.layers[0].camera.panX,c.panX);
      }
      loadNamed('Pressure type');
      assert.equal(g.layers[0].camera,undefined);
      {
        // Format layout: one format's own placement, and a focal point shared by all of them
        const shape=v=>{ by('aspect').value=v; by('aspect').onchange(); };
        const drag=(id,k,v)=>{ const r=by(id).querySelectorAll('input[type=range]')[k]; r.value=v; r.oninput(); };
        shape('1.7778'); g.setActiveLayer(2);
        const L=()=>g.layers[2], x=L().x, on=L().on;
        assert.match(by('formatLayout').textContent,/16:9/);
        by('formatOnly').click();
        drag('formatLayout',1,'.4');
        assert.equal(L().x,x); assert.equal(L().formats['16:9'].x,.4);
        assert.match(by('formatLayout').querySelector('.row label').textContent,/in 16:9/);
        assert.ok(![...by('lyProps').querySelectorAll('label')].some(l=>l.textContent==='Offset X'));
        const show=()=>w.document.querySelector('.lyr[data-i="2"] input[type=checkbox]');
        show().click();
        assert.equal(L().on,on); assert.equal(L().formats['16:9'].on,!on);
        shape('0.5625');
        assert.equal(show().checked,on);
        assert.ok(!by('formatOnly').checked);
        by('focalOn').click();
        assert.equal(by('focalMark').hidden,false);
        by('focalMark').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));
        assert.deepEqual([g.layers[0].camera.focusX,g.layers[0].camera.hold],[.1,'9:16']);
        const kept=g.parseProject(JSON.parse(JSON.stringify(g.projectData()))).current.layers;
        assert.deepEqual([kept[0].camera.hold,kept[2].formats['16:9'].x,kept[2].formats['16:9'].on],['9:16',.4,!on]);
        by('focalOn').click();
        assert.equal(by('focalMark').hidden,true);
        shape('1.7778'); by('formatOnly').click();
        assert.equal(L().formats,undefined);
      }
      loadNamed('Pressure type');
      g.setActiveLayer(2);
      assert.equal(by('displaceSource').value,'1');
      assert.equal(g.layers[1].on,false);
      assert.ok(g.scenesInUse().includes('stormGround'));
      assert.equal(g.matteSource(g.layers[1],g.layers,'displace'),null);
      assert.ok(!by('displaceSource').querySelector('option[value="2"]'));
      by('previewField').click();
      assert.ok(!g.scenesInUse().includes('registration'));
      by('previewField').click();
      by('layerDisplace').querySelector('[data-k="2"]').click();
      const axes=by('layerDisplace').querySelectorAll('input[type=range]');
      axes[0].value='-.12'; axes[0].oninput();
      axes[1].value='0'; axes[1].oninput();
      layerAction(1,'up');
      assert.equal(by('displaceSource').value,'2');
      const warped=g.parseProject(JSON.parse(JSON.stringify(g.projectData()))).current.layers;
      assert.equal(g.matteSource(warped[1],warped,'displace'),warped[2]);
      assert.deepEqual([warped[1].warpX,warped[1].warpY,warped[1].warpEdge],[-.12,0,2]);
      g.setActiveLayer(2);
      assert.ok(by('displaceSource').disabled);
      layerAction(2,'x');
      assert.equal(g.layers[1].displace,undefined);
      by('undo').click();
      assert.equal(g.matteSource(g.layers[1],g.layers,'displace'),g.layers[2]);
      g.setActiveLayer(1);
      choose('displaceSource','');
      assert.equal(g.layers[1].displace,undefined);
      choose('displaceSource',0);
      assert.equal(g.matteSource(g.layers[1],g.layers,'displace'),g.layers[0]);
      loadNamed('Counterform');
      g.setActiveLayer(4);
      {
        const layer=()=>g.layers[4], route=k=>layer().routes[k];
        const add=k=>{by('routeTarget').value=k;by('routeAdd').click();};
        const rows=()=>by('layerRoutes').querySelectorAll('.layerRoute');
        add('scale'); add('opacity');
        rows()[1].querySelector('button').click();
        const before=JSON.stringify(layer());
        const low=g.routedLayer(layer(),0,0), high=g.routedLayer(layer(),.5,.5);
        assert.equal(low.scale,.6);
        assert.equal(high.scale,1);
        assert.equal(low.opacity,1);
        assert.equal(high.opacity,.25);
        assert.equal(JSON.stringify(layer()),before);
        const wave={...route('scale'),smooth:.3,cycles:4};
        assert.equal(g.routeValue(wave,0,0),g.routeValue(wave,1,8));
        assert.equal(g.parseProject(g.projectData()).current.layers[4].routes.opacity.from,1);
        assert.equal(g.cleanRoutes({scale:{source:'unknown'}}),undefined);
        assert.equal(g.cleanRoutes({x:{source:'wave',cycles:0,smooth:9}}).x.smooth,.5);
        const source=rows()[0].querySelector('select');
        source.value='pointerX'; source.onchange();
        g.canvas.dispatchEvent(new w.MouseEvent('pointermove',{clientX:0,clientY:0}));
        assert.equal(g.routedLayer(layer(),0,1).scale,.6);
        g.job={};
        assert.equal(g.routedLayer(layer(),0,1).scale,layer().scale);
        const bass={source:'aBass',from:0,to:1,smooth:0};
        assert.equal(g.routeValue(bass,0,1),undefined);
        g.job={bands:{aBass:.8},routeBands:[{aBass:.8},{aBass:.2}],routeIndex:0};
        assert.equal(g.routeValue(bass,0,1),.8);
        assert.ok(g.routeValue({...bass,smooth:.1},0,1)<.8);
        g.job=null;
        rows()[0].querySelectorAll('button')[1].click();
        assert.equal(g.routedLayer(layer(),0,2).scale,layer().scale);
        rows()[0].querySelectorAll('button')[2].click();
        assert.equal(route('scale'),undefined);
        by('undo').click();
        assert.ok(route('scale').bypass);
        choose('repeatMode','ring');
        const project=g.projectData();
        assert.equal(g.openProject(project),'Project opened.');
        assert.equal(layer().repeater.mode,'ring');
        assert.equal(route('opacity').from,1);
        assert.equal(g.linkObject().L[4].routes.scale.source,'pointerX');
        // a route on one of the form's own sliders: listed, saved, and dropped for a form without that slider
        const scene=layer().st.scene, own=g.SCENES[scene].params.map(d=>'p.'+d[0]).find(k=>g.cleanRoutes({[k]:{source:'wave'}},scene));
        assert.ok([...by('routeTarget').options].some(o=>o.value===own));
        add(own);
        const [,,lo,hi]=g.SCENES[scene].params.find(d=>'p.'+d[0]===own);
        assert.equal(route(own).from,lo); assert.equal(route(own).to,hi);
        assert.equal(g.linkObject().L[4].routes[own].to,hi);
        assert.equal(g.openProject(g.projectData()),'Project opened.');
        assert.equal(route(own).source,'wave');
        assert.equal(g.cleanRoutes({'p.noSuchSlider':{source:'wave'},'p.constructor':{source:'wave'}},scene),undefined);
        assert.equal(g.cleanRoutes({[own]:{source:'wave'}}),undefined);
      }
      loadNamed('Counterform');
      g.setTab('layers'); g.setActiveLayer(4);
      {
        const inner=()=>g.layers.slice(4,7).map(l=>l.track);
        const offsets=inner().map(t=>t.phase);
        const original=JSON.stringify(g.layers.slice(1,4));
        const spin=g.layers[4].st.p.spin;
        assert.equal(by('trackPlayback').value,'reverse');
        assert.equal(by('sharedMotion').querySelectorAll('.trackPlot circle').length,3);
        const plot=by('sharedMotion').querySelector('.trackPlot .selected');
        assert.equal(plot.querySelector('text').textContent,'5');
        const start=plot.getAttribute('transform');
        by('sharedMotion').updatePlot(.25,true);
        assert.notEqual(plot.getAttribute('transform'),start);
        for(const path of ['orbit','eight','triangle','clover']){
          const t={...inner()[0],path,cycles:3};
          const forward={...t,playback:'forward'};
          const swing={...t,playback:'swing'};
          const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-10);
          assert.ok(close(g.trackPose(t,.12),g.trackPose(forward,.88)));
          assert.ok(close(g.trackPose(swing,.12),g.trackPose(swing,.88)));
          assert.ok(close(g.trackPose(swing,1/6),g.trackPose(forward,1/6)));
          for(const mode of [forward,t,swing]) assert.deepEqual(g.trackPose(mode,0),g.trackPose(mode,1));
        }
        choose('trackPlayback','swing');
        assert.ok(inner().every(t=>t.playback==='swing'));
        assert.deepEqual(inner().map(t=>t.phase),offsets);
        assert.equal(g.layers[4].st.p.spin,spin);
        assert.equal(JSON.stringify(g.layers.slice(1,4)),original);
        assert.equal(g.parseProject(g.projectData()).current.layers[5].track.playback,'swing');
        by('undo').click();
        assert.equal(by('trackPlayback').value,'reverse');
        by('redo').click();
        assert.equal(by('trackPlayback').value,'swing');
        choose('trackPlayback','forward');
        assert.ok(inner().every(t=>t.playback===undefined));
      }
      loadNamed('Relay bloom');
      g.setActiveLayer(2);
      const blooms=()=>Array.from(g.layers.slice(1,6),l=>l.track);
      const phases=()=>blooms().map(t=>t.phase);
      assert.deepEqual(phases(),[0,.2,.4,.6,.8]);
      assert.equal(by('path-eight').getAttribute('aria-pressed'),'true');
      const poses=new Set();
      for(const path of ['orbit','eight','triangle','clover']){
        by('path-'+path).click();
        assert.ok(blooms().every(t=>(t.path || 'orbit')===path));
        const t=blooms()[0];
        assert.deepEqual(g.trackPose(t,0),g.trackPose(t,1));
        poses.add(JSON.stringify(g.trackPose(t,.125)));
        assert.deepEqual(phases(),[0,.2,.4,.6,.8]);
      }
      assert.equal(poses.size,4);
      assert.equal(g.parseProject(g.projectData()).current.layers[2].track.path,'clover');
      by('trackSync').click();
      assert.deepEqual(phases(),[0,0,0,0,0]);
      by('undo').click();
      assert.deepEqual(phases(),[0,.2,.4,.6,.8]);
      by('redo').click();
      by('trackSpread').click();
      assert.deepEqual(phases(),[0,.2,.4,.6,.8]);
      assert.ok(!g.layers[0].track && !g.layers[6].track);
      {
        const editor=()=>{
          by('drawTrack').click();
          const svg=w.document.querySelector('.strokeDraft svg');
          svg.getBoundingClientRect=()=>({left:0,top:0,width:230,height:140});
          svg.setPointerCapture=()=>{};
          return (kind,x,y,id=1)=>svg['onpointer'+kind]({button:0,clientX:x,clientY:y,pointerId:id});
        };
        const pen=editor();
        pen('down',11,70); pen('move',15,70); pen('move',115,12);
        pen('move',115,128,2); pen('up',219,70);
        assert.ok(!by('applyTrack').disabled);
        assert.equal(blooms()[0].path,'clover');
        by('applyTrack').click();
        assert.ok(blooms().every(t=>t.path==='drawn' && t.points.length===3));
        assert.deepEqual(phases(),[0,.2,.4,.6,.8]);
        const touch=editor();
        touch('down',115,12); touch('up',115,128);
        touch('down',115,128); touch('move',115,60); touch('cancel',115,60);
        by('applyTrack').click();
        assert.equal(blooms()[0].points[1][1],-1);
        const t={...blooms()[0]};
        for(const playback of ['forward','swing','reverse']){
          choose('trackPlayback',playback);
          const cur=blooms()[0];
          assert.deepEqual(g.trackPose(cur,0),g.trackPose(cur,1));
          const pos=g.trackPose(cur,.25);
          const ref=g.trackPose(t,playback==='reverse' ? .75 : .25);
          if(playback!=='swing') assert.ok(pos.every((v,i)=>Math.abs(v-ref[i])<1e-9));
          else assert.ok(Math.abs(g.trackPose(cur,.5)[0]-t.dx)<1e-9);
        }
        assert.equal(g.strokePoint([[0,0],[.1,0],[1,0]],.5,true)[0],.5);
        assert.ok(g.strokeHandles(Array.from({length:300},(_,i)=>[i/300,Math.sin(i)])).length<=32);
        assert.equal(g.cleanTrack({...t,points:[[0,0],[0,0]]}).path,undefined);
        assert.equal(g.cleanTrack({...t,points:[[0,0],[NaN,1]]}).path,undefined);
        const saved=g.parseProject(g.projectData()).current.layers;
        assert.deepEqual(saved[2].track.points,t.points);
        assert.deepEqual(g.linkObject().L[2].track.points,t.points);
        by('clearTrack').click();
        assert.ok(blooms().every(t=>!t.path && !t.points));
        by('undo').click();
        assert.deepEqual(blooms()[0].points,t.points);
        editor();
        by('resetStroke').click();
        assert.ok(by('applyTrack').disabled);
        by('cancelTrack').click();
        assert.deepEqual(blooms()[0].points,t.points);
      }
      loadNamed('Tidal observatory');
      g.setActiveLayer(3);
      assert.equal(by('path-orbit').getAttribute('aria-pressed'),'true');
      by('trackSpread').click();
      assert.equal(g.layers[0].track.depth,.16);
      assert.equal(g.layers[3].track.phase,.75);
      const track=g.layers[3].track;
      assert.deepEqual(g.trackPose(track,0),g.trackPose(track,1));
      assert.notDeepEqual(g.trackPose(track,0),g.trackPose(track,.25));
      const travel=by('sharedMotion').querySelector('input[type=range]');
      travel.value='.3'; travel.oninput();
      assert.ok(g.layers.slice(0,4).every(l=>l.track.dx===.3));
      assert.equal(g.layers[0].track.depth,.16);
      assert.equal(g.layers[4].track,undefined);
      const saved=g.parseProject(JSON.parse(JSON.stringify(g.projectData())));
      assert.deepEqual(saved.current.layers[3].track,track);
      by('sharedMotion').querySelector('.trackMember input').click();
      assert.equal(g.layers[0].track,undefined);
      by('undo').click();
      assert.equal(g.layers[0].track.dx,.3);
      choose('trackSelect','new');
      assert.notEqual(g.layers[3].track.id,g.layers[0].track.id);
      choose('trackSelect',1);
      assert.equal(g.layers[3].track.dx,.3);
      groupChecks().forEach((el,i)=>{ el.checked=i===1 || i===2; });
      by('groupName').value='Orbit';
      by('groupSave').click();
      by('groupInsert').click();
      assert.equal(g.layers[5].track.id,g.layers[6].track.id);
      assert.notEqual(g.layers[5].track.id,g.layers[3].track.id);
      by('groupDelete').click(); by('groupDelete').click();
      loadNamed('Signal pilgrim'); g.setTab('layers');
      const stack=by('figurePlacement').closest('details');
      assert.equal(stack.nextElementSibling,by('characterBuilder').closest('details'));
      const figure=()=>g.layers.filter(l=>['boneOracle','thornWings','relicBearer'].includes(l.st.scene));
      const base=()=>g.layers.filter(l=>!figure().includes(l));
      const originalBase=base();
      const place=idx=>{
        by('figurePlace').selectedIndex=idx;
        by('figurePlace').dispatchEvent(new w.Event('change'));
      };
      place(1);
      assert.ok(figure().every(l=>l.x===-.52 && l.scale===.46));
      place(2);
      assert.ok(figure().every(l=>l.x===0 && l.scale===1));
      place(3);
      assert.ok(figure().every(l=>l.x===.52 && l.scale===.46));
      const toggleLock=()=>w.document.querySelector('.lyr[data-i="3"] [data-a="lock"]').click();
      toggleLock();
      assert.ok(by('figurePlace').disabled && by('figurePlacement').lastChild.disabled);
      toggleLock();
      by('figurePlacement').lastChild.click();
      assert.equal(figure().length,0);
      assert.deepEqual(g.layers,originalBase);
      assert.equal(g.layers[0].st.g.loop,16);
      by('undo').click();
      assert.equal(figure().length,2);
      assert.equal(figure()[0].x,.52);
      choose('charCoven',6);
      assert.equal(figure().length,3);
      assert.ok(figure().every(l=>l.x===.52 && l.scale===.46 && l.y===-.14));
      for(const name of ['Phase loom','Soft circuit']){
        loadNamed(name);
        assert.equal(figure().length,0);
        assert.equal(by('figurePlace'),null);
        assert.ok(g.layers.some(l=>l.rate>1));
      }
      loadNamed('Cinder lake'); g.setTab('layers');
      assert.equal(by('characterBuilder').closest('details').hidden,false);
      by('charAdd').click();
      choose('charHead',6); choose('charBody',3); choose('charWings',3);
      by('charSplit0').click();
      choose('charGrip0',8); choose('charGrip1',7); choose('charAction1',1);
      assert.deepEqual(Array.from(g.layers.filter(l=>l.st.scene==='relicBearer'),l=>l.st.p.side),[0,1]);
      by('charName').value='<Orbit>'; by('charSave').click();
      assert.equal(by('charSaved').selectedOptions[0].textContent,'<Orbit>');
      const original=g.layers.find(l=>l.st.scene==='boneOracle');
      original.lock=true;
      const before=JSON.stringify(original.st);
      by('charRandom').click();
      assert.equal(JSON.stringify(original.st),before);
      assert.equal(by('charLoad').disabled,true);
      loadNamed('Violet conduit');
      const scenery=()=>JSON.stringify(g.layers.filter(l=>['stormGround','underworld','phantomAir','fxPigment'].includes(l.st.scene)));
      const world=scenery();
      by('charLoad').click();
      assert.equal(scenery(),world);
      assert.equal(by('charHead').value,'6'); assert.equal(by('charBody').value,'3');
      assert.equal(by('charWings').value,'3');
      assert.equal(by('charGrip0').value,'8'); assert.equal(by('charGrip1').value,'7');
      assert.equal(by('charAction1').value,'1');
      by('charEnv2').click();
      assert.equal(by('charEnv2').getAttribute('aria-pressed'),'true');
      assert.equal(by('charGrip0').value,'8');
      by('undo').click();
      assert.equal(by('charEnv1').getAttribute('aria-pressed'),'true');
      by('charPose').click();
      assert.equal(by('moveFigure').getAttribute('aria-pressed'),'true');
      g.setMouseMode('off');
      by('charDelete').click(); assert.equal(by('charSaved'),null);
      // Export through the builder and re-import without changing the look.
      let download;
      g.save=async(filename,blob)=>{
        const reader=new w.FileReader();
        download=await new Promise(resolve=>{
          reader.onload=()=>resolve(JSON.parse(reader.result)); reader.readAsText(blob);
        });
        assert.equal(filename,'orbit.characters.json');
        return 'saved';
      };
      by('charName').value='Orbit';
      await by('charExport').onclick();
      assert.equal(download.characters.length,1);
      assert.deepEqual(download.characters[0].layers.map(l=>l.st.scene),
        ['thornWings','boneOracle','relicBearer','relicBearer']);
      const importPack=async pack=>{
        const file=by('charFile');
        Object.defineProperty(file,'files',{configurable:true,value:[{text:async()=>JSON.stringify(pack)}]});
        await file.onchange();
      };
      const live=JSON.stringify(g.projectData().look);
      await importPack(download);
      await importPack(download);
      assert.deepEqual(Array.from(by('charSaved').options,o=>o.textContent),['Orbit','Orbit (2)']);
      assert.equal(JSON.stringify(g.projectData().look),live);
      const bad=JSON.parse(JSON.stringify(download.characters[0]));
      bad.layers[1].st.p.face=500;
      await importPack({...download,characters:[download.characters[0],bad]});
      assert.match(by('charStatus').textContent,/No characters/);
      assert.equal(by('charSaved').options.length,2);
      assert.throws(()=>g.parseCharacters(g.projectData()));
      assert.throws(()=>g.parseCharacters({...download,v:2}));
      const badLayer=JSON.parse(JSON.stringify(download));
      badLayer.characters[0].layers[0].st.scene='stormGround';
      assert.throws(()=>g.parseCharacters(badLayer));
      loadNamed('Cinder lake'); by('charLoad').click();
      assert.equal(by('charGrip0').value,'8');
      assert.equal(by('charHead').value,'6');
      const lake=scenery();
      const moved=g.layers.find(l=>l.st.scene==='boneOracle');
      moved.x=.52; moved.scale=1.4;
      by('charFit').click();
      assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
      assert.equal(moved.x,0);
      assert.equal(moved.scale,1);
      assert.equal(moved.st.g.zoom,Math.min(g.state.aspect,1)/1.16);
      moved.lock=true;
      g.setTab('layers');
      assert.ok(by('charFit').disabled);
      assert.ok(by('charTile0').disabled);
      moved.lock=false;
      g.setTab('layers');
      const aspect=g.state.aspect;
      g.state.aspect=.5625;
      for(let sample=0;sample<24;sample++){
        const parts=g.extremeVillain(0);
        const body=parts.find(l=>l.st.scene==='boneOracle');
        assert.ok(parts.every(l=>l.st.g.zoom===.5625/1.16));
        if(body.st.p.mutation===2) assert.ok(!parts.some(l=>l.st.scene==='thornWings'));
        if(body.st.p.mutation===3) assert.equal(body.st.p.regalia,3);
        if(parts.some(l=>l.st.scene==='relicBearer')) assert.equal(body.st.p.familiar,2);
      }
      g.state.aspect=aspect;
      by('charFold').click();
      assert.equal(by('characterBuilder').querySelectorAll('.charGroup[open]').length,0);
      choose('charJump','gallery');
      assert.ok(by('charGroup-gallery').open);
      assert.equal(by('characterBuilder').querySelectorAll('.charPortrait').length,6);
      by('charCollection1').click();
      assert.equal(by('charTile0').textContent,'Glass cantor');
      by('charTile0').click();
      assert.equal(by('charHead').value,'1');
      assert.equal(by('charCollection1').getAttribute('aria-pressed'),'true');
      assert.equal(by('charGroup-arms').open,false);
      assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
      by('charCollection0').click();
      by('charTile1').click();
      assert.equal(by('charHood').value,'3');
      choose('charJump','transform');
      assert.ok(by('charGroup-transform').open);
      choose('charMutation',2);
      assert.ok(by('charGroup-transform').open);
      assert.ok(by('charGroup-magic').contains(by('charFamiliar')));
      assert.ok(by('charGroup-arms').contains(by('charGrip0')));
      assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
      for(let i=1;i<=6;i++){
        choose('charCourt',i);
        assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
        const entry=g.characterEntry('Sample',g.layers);
        assert.equal(g.parseCharacters(g.characterPack([entry])).length,1);
        assert.equal(entry.layers.filter(l=>l.st.scene==='relicBearer').length,2);
      }
      assert.equal(by('charHead').value,'5');
      by('undo').click();
      assert.equal(by('charHead').value,'4');
      for(let i=1;i<=6;i++){
        choose('charCoven',i);
        assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
        assert.equal(by('charHead'),null);
        const entry=g.characterEntry('Hood',g.layers);
        const copy=g.parseCharacters(g.characterPack([entry]))[0];
        const body=copy.layers.find(l=>l.st.scene==='boneOracle');
        assert.equal(+by('charHood').value,body.st.p.cowl);
        assert.ok(g.shoulderPose(body.st,.25).lift>0);
        assert.ok(g.shoulderPose(body.st,.75).lift<0);
      }
      choose('charCoven',1);
      assert.equal(by('charEyes').value,'0');
      choose('charMutation',3);
      const maw=by('characterBuilder').querySelector('input[title^="Jaw extension"]');
      maw.value='.73';
      maw.oninput();
      choose('charArmour',2);
      choose('charCape',3);
      const billow=()=>by('characterBuilder').querySelector('input[title^="Cape billow"]');
      billow().value='.57';
      billow().oninput();
      choose('charFamiliar',2);
      choose('charMagic',3);
      choose('charTrigger',1);
      choose('charRitual',2);
      by('charBindBeat').click();
      assert.equal(by('charRitual').value,'4');
      assert.equal(by('charTrigger').value,'2');
      const oracle=g.layers.find(l=>l.st.scene==='boneOracle').st;
      const beforeBeat=JSON.stringify(g.projectData());
      by('charTestBeat').click();
      g.stepTestBeat(100);
      assert.equal(g.figurePulse(oracle),1);
      assert.equal(g.figurePulse({}),0);
      g.stepTestBeat(200);
      assert.ok(Math.abs(g.figurePulse(oracle)-Math.exp(-.7))<1e-6);
      by('charTestCast').click();
      g.stepTestBeat(300);
      assert.equal(g.figurePulse(oracle),1);
      g.stepTestBeat(1300);
      assert.equal(g.figurePulse(oracle),0);
      assert.equal(JSON.stringify(g.projectData()),beforeBeat);
      by('undo').click();
      assert.equal(by('charRitual').value,'2');
      assert.equal(by('charTrigger').value,'1');
      choose('charTrigger',2);
      const rate=()=>by('characterBuilder').querySelector('input[title^="Casts / loop"]');
      assert.equal(rate(),null);
      choose('charTrigger',1);
      rate().value='5';
      rate().oninput();
      const light=by('characterBuilder').querySelector('input[title^="Spell light"]');
      light.value='.42';
      light.oninput();
      choose('charSeal',3);
      choose('charRitual',4);
      assert.ok(by('charFace'));
      assert.equal(by('characterBuilder').querySelector('input[title^="Transformations / loop"]'),null);
      choose('charRitual',2);
      choose('charFace',5);
      choose('charRitual',3);
      const scrub=by('characterBuilder').querySelector('input[title^="Manual reveal"]');
      scrub.value='.65';
      scrub.oninput();
      const revealed=g.characterEntry('Unmasked',g.layers);
      const restoredBody=g.parseCharacters(g.characterPack([revealed]))[0].layers.find(l=>l.st.scene==='boneOracle');
      assert.equal(restoredBody.st.p.familiar,2);
      assert.equal(restoredBody.st.p.spell,.42);
      assert.equal(restoredBody.st.p.mutation,3);
      assert.equal(restoredBody.st.p.maw,.73);
      assert.equal(restoredBody.st.p.cuirass,2);
      assert.equal(restoredBody.st.p.cape,3);
      assert.equal(restoredBody.st.p.billow,.57);
      choose('charCape',0);
      assert.equal(billow(),null);
      assert.equal(by('charArmour').value,'2');
      assert.equal(restoredBody.st.p.magic,3);
      assert.equal(restoredBody.st.p.trigger,1);
      assert.equal(restoredBody.st.p.casts,5);
      choose('charFamiliar',0);
      assert.equal(by('charMagic'),null);
      assert.equal(by('charTrigger'),null);
      assert.equal(rate(),null);
      assert.equal(by('characterBuilder').querySelector('input[title^="Spell light"]'),null);
      assert.equal(restoredBody.st.p.seal,3);
      assert.equal(restoredBody.st.p.stage,.65);
      assert.equal(restoredBody.st.p.face,5);
      assert.equal(restoredBody.st.p.ritual,3);
      choose('charRitual',0);
      assert.equal(by('charFace'),null);
      by('charDramamax').click();
      assert.equal(by('charEyes').value,'3');
      assert.equal(by('charRegalia').value,'1');
      by('undo').click();
      assert.equal(by('charEyes').value,'0');
      choose('charHood',0);
      assert.ok(by('charHead'));
      by('charExtreme').click();
      assert.deepEqual(JSON.parse(scenery()),JSON.parse(lake));
      assert.ok([1,2].includes(+by('charSeal').value));
      assert.equal(by('charRitual').value,'2');
      assert.ok(+by('charRegalia').value>0);
      assert.ok(+by('charMutation').value>0);
      assert.ok(+by('charFamiliar').value>0);
      assert.ok(+by('charArmour').value>0 && +by('charCape').value>0);
      assert.equal(g.layers.find(l=>l.st.scene==='boneOracle').st.p.drama,1);
      by('undo').click();
      assert.ok(by('charHead'));
    }
    for(const name of ['Cinder lake','The hollow nave','Violet conduit']){
      g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name===name));
      const terrain=g.layers.find(l=>l.st.scene==='underworld');
      const air=g.layers.filter(l=>l.st.scene==='phantomAir');
      const settings=JSON.stringify(air.map(l=>l.st.p));
      const next=1-terrain.st.p.realm;
      terrain.st.p.realm=next;
      assert.equal(g.openProject(JSON.parse(JSON.stringify(g.projectData()))),'Project opened.');
      assert.equal(g.layers.find(l=>l.st.scene==='underworld').st.p.realm,next);
      assert.equal(JSON.stringify(g.layers.filter(l=>l.st.scene==='phantomAir').map(l=>l.st.p)),settings);
    }
    for(const [name,face,items,action] of [
      ['The chain warden',4,[6],1],['Keeper of embers',5,[7,8],0],['Moth invocation',6,[5],2]
    ]){
      g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name===name));
      assert.equal(g.openProject(JSON.parse(JSON.stringify(g.projectData()))),'Project opened.');
      const body=g.layers.find(l=>l.st.scene==='boneOracle');
      assert.equal(body.st.p.face,face);
      const arms=g.layers.filter(l=>l.st.scene==='relicBearer');
      assert.deepEqual(Array.from(arms,l=>l.st.p.item),items);
      for(const arm of arms){
        assert.equal(arm.st.p.action,action);
        assert.equal(g.shoulderParent(arm,g.layers),body);
      }
    }
    for(const [index,name] of ['Marrow herald','Iron vesper','Coil keeper'].entries()){
      g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name===name));
      assert.equal(g.openProject(JSON.parse(JSON.stringify(g.projectData()))),'Project opened.');
      const body=g.layers.find(l=>l.st.scene==='boneOracle');
      assert.equal(body.st.p.body,index+1);
      const arms=g.layers.filter(l=>l.st.scene==='relicBearer');
      assert.ok(arms.length);
      for(const arm of arms){
        assert.equal(g.shoulderParent(arm,g.layers),body);
        assert.equal(g.shoulderParent(arm,[arm]),null);
        assert.equal(g.shoulderParent(arm,[...g.layers,body]),null);
        arm.st.p.attach=0;
        assert.equal(g.shoulderParent(arm,g.layers),null);
        arm.st.p.attach=1;
      }
      body.st.mo.on=false;
      Object.assign(body.st.p,{height:.35,size:.5,breath:.06});
      const pose=g.shoulderPose(body.st,.25);
      assert.equal(pose.height,.7);
      assert.equal(pose.zoom,.5*body.st.g.zoom);
      assert.equal(pose.breath,.12);
    }
    g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name==='The iron oath'));
    g.setActiveLayer(2); g.setMouseMode('drag');
    by('moveFigure').click();
    assert.equal(by('moveFigure').getAttribute('aria-pressed'),'true');
    const canvas=g.canvas, rect=canvas.getBoundingClientRect;
    canvas.getBoundingClientRect=()=>({left:0,top:0,width:400,height:500});
    canvas.setPointerCapture=()=>{};
    const drag=()=>{
      for(const [type,x,y] of [['pointerdown',200,250],['pointermove',240,200],['pointerup',240,200]])
        canvas.dispatchEvent(new w.MouseEvent(type,{clientX:x,clientY:y,button:0,cancelable:true}));
    };
    drag();
    for(const i of [2,3,4]){
      assert.ok(Math.abs(g.layers[i].x-.2)<1e-6);
      assert.ok(Math.abs(g.layers[i].y-.2)<1e-6);
    }
    assert.equal(g.layers[0].x,0);
    canvas.dispatchEvent(new w.WheelEvent('wheel',{deltaY:-100,cancelable:true}));
    assert.ok(g.layers[2].scale>1);
    assert.equal(g.layers[2].scale,g.layers[3].scale);
    g.layers[3].lock=true;
    const x0=g.layers[2].x; drag(); assert.equal(g.layers[2].x,x0);
    g.layers[3].lock=false;
    const independent=g.layers[3].st.p.height;
    by('linkShoulders').click();
    assert.equal(g.layers[3].st.p.attach,1);
    assert.equal(g.layers[4].st.p.attach,1);
    assert.equal(by('fitShoulders'),null);
    by('linkShoulders').click();
    assert.equal(g.layers[3].st.p.attach,0);
    assert.equal(g.layers[3].st.p.height,independent);
    by('fitShoulders').click();
    assert.equal(g.layers[4].st.p.height,g.layers[2].st.p.height-.30*g.layers[2].st.p.size);
    g.parseProject(g.projectData());
    g.loadScene(g.SCENE_DEFS.findIndex(d=>d.name==='The silk butcher'));
    by('charManual').click();
    assert.equal(by('charRitual').value,'3');
    const torso=()=>g.layers.find(l=>l.st.scene==='boneOracle').st.p;
    const beforePad=[torso().stage,torso().maw];
    const pad=by('revealPad');
    pad.getBoundingClientRect=()=>({left:10,top:20,width:200,height:100});
    pad.setPointerCapture=()=>{};
    for(const [type,x,y] of [['pointerdown',10,20],['pointermove',220,140],['pointermove',160,95],['pointerup',160,95]])
      pad.dispatchEvent(new w.MouseEvent(type,{clientX:x,clientY:y,button:0,cancelable:true}));
    assert.deepEqual([torso().stage,torso().maw],[.75,.25]);
    assert.equal(pad.querySelector('output').textContent,'75% / 25%');
    by('undo').click();
    assert.deepEqual([torso().stage,torso().maw],beforePad);
    by('revealPad').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));
    assert.equal(torso().stage,.01);
    by('charPlayXY').click();
    assert.equal(by('mouseX').value,'stage');
    assert.equal(by('mouseY').value,'maw');
    drag();
    assert.deepEqual([torso().stage,torso().maw],[.6,.6]);
    assert.equal(by('revealPad').querySelector('output').textContent,'60% / 60%');
    const posed=g.characterEntry('Posed',g.layers);
    const savedPose=g.parseCharacters(g.characterPack([posed]))[0].layers.find(l=>l.st.scene==='boneOracle').st.p;
    assert.deepEqual([savedPose.ritual,savedPose.stage,savedPose.maw],[3,.6,.6]);
    const pathBody=()=>g.layers.find(l=>l.st.scene==='boneOracle').st;
    const recorder=by('revealPad');
    recorder.getBoundingClientRect=pad.getBoundingClientRect;
    recorder.setPointerCapture=()=>{};
    by('recordReveal').click();
    for(const [type,x,y,t] of [['pointerdown',10,120,0],['pointermove',210,20,500],['pointermove',160,95,900],['pointerup',160,95,1000]]){
      const event=new w.MouseEvent(type,{clientX:x,clientY:y,button:0,cancelable:true});
      Object.defineProperty(event,'timeStamp',{value:t});
      recorder.dispatchEvent(event);
    }
    const track=pathBody().revealTrack;
    assert.equal(track.play,true);
    assert.equal(track.points.length,192);
    assert.ok(g.revealPose(track.points,.4375)[0]>.98);
    assert.deepEqual([...g.revealPose(track.points,0)],[0,0]);
    assert.deepEqual([...g.revealPose(track.points,1)],[0,0]);
    assert.deepEqual([...g.revealPose(track.points,.875)],[.75,.25]);
    assert.deepEqual(g.expandLook(g.compactLook(pathBody())).revealTrack,track);
    const entryWithPath=g.characterEntry('Gesture',g.layers);
    const loaded=g.parseCharacters(g.characterPack([entryWithPath]))[0].layers.find(l=>l.st.scene==='boneOracle');
    assert.deepEqual(loaded.st.revealTrack,track);
    const touch=(type,id,x,y)=>{
      const event=new w.MouseEvent(type,{clientX:x,clientY:y,button:0,cancelable:true});
      Object.defineProperty(event,'pointerId',{value:id});
      recorder.dispatchEvent(event);
    };
    for(const end of ['pointercancel','lostpointercapture','pointerup']){
      by('recordReveal').click();
      touch('pointerdown',1,110,70);
      touch('pointermove',2,210,20);
      touch('pointerup',2,210,20);
      assert.deepEqual([torso().stage,torso().maw],[.5,.5]);
      assert.equal(by('clearReveal').disabled,true);
      if(end!=='pointerup') touch('pointermove',1,210,20);
      touch(end,1,110,70);
      assert.deepEqual([torso().stage,torso().maw],[.75,.25]);
      assert.equal(by('clearReveal').disabled,false);
      assert.equal(pathBody().revealTrack,track);
      assert.equal(track.play,true);
    }
    by('undo').click();
    assert.equal(pathBody().revealTrack,undefined);
    by('redo').click();
    by('playReveal').click();
    assert.equal(pathBody().revealTrack.play,false);
    by('clearReveal').click();
    assert.equal(pathBody().revealTrack,undefined);
    canvas.getBoundingClientRect=rect;
    g.setMouseMode('off');
    g.selectVisualizer("flower",0); g.stageAdd();
    by('stgLock').click(); assert.equal(by('stgAdd').disabled,true);
    assert.equal(w.document.querySelector('.stgFire').disabled,false);
    by('stgLock').click();
    {
      const c=w.cues, i=c.bank.length-1;
      g.selectVisualizer('petalVortex',0);
      const initial=g.state.scene;
      const mode=n=>{by('cueTiming').value=String(n);by('cueTiming').onchange();};
      mode(4);
      c.runTarget({t:'stage',i},{key:'note:1',press:true});
      assert.equal(c.pending,i);
      assert.equal(g.state.scene,initial);
      assert.equal(by('cueMonitor').hidden,false);
      by('cueCancel').click();
      assert.equal(c.pending,-1);
      by('takeRecord').click();
      c.stageFire(i);
      mode(2);
      by('cueSync').click();
      const due=c.due;
      c.ready=false;
      c.stageCueTick(due);
      assert.equal(c.pending,i);
      assert.ok(c.due>due);
      c.ready=true;
      c.stageCueTick(c.due-1);
      assert.equal(c.pending,i);
      c.stageCueTick(c.due);
      assert.equal(c.pending,-1);
      assert.equal(g.state.scene,c.bank[i].look.layers[c.bank[i].look.active].st.scene);
      mode(3); c.stageFire(i);
      by('cueGo').click();
      by('takeRecord').click();
      assert.equal(c.events.length,3);
      const saved=JSON.parse(JSON.stringify({kind:'stage-take',v:1,events:c.events}));
      assert.equal(c.parseStageTake(saved).length,3);
      assert.ok(!('audio' in saved.events[1]));
      assert.equal(c.events[1].dur,c.bank[i].dur);
      assert.notEqual(c.events[1].look,c.bank[i].look);
      saved.events[1].at=-1;
      assert.throws(()=>c.parseStageTake(saved));
      by('takeReplay').click();
      assert.equal(g.state.scene,initial);
      c.stageCueTick(c.replay.start+c.events[2].at+10);
      assert.equal(c.replay,null);
      assert.equal(g.state.scene,c.events[2].look.layers[c.events[2].look.active].st.scene);
      mode(0);
    }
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
    {
      const preview=by('previewProofs'),save=by('saveProofs'),status=by('proofStatus');
      assert.ok(save.disabled);
      const original=[g.canvas.width,g.canvas.height,...g.layers.map(l=>l.st.aspect)];
      preview.click();
      assert.equal(save.disabled,false,status.textContent);
      const proofs=[...w.document.querySelectorAll('.proofs canvas')];
      assert.deepEqual(proofs.map(c=>[c.width,c.height]),[[236,420],[336,420],[420,420],[420,236]]);
      assert.deepEqual([g.canvas.width,g.canvas.height,...g.layers.map(l=>l.st.aspect)],original);
      const proto=w.HTMLCanvasElement.prototype, get=proto.getContext, encode=proto.toBlob;
      const copies=[],labels=[];
      proto.getContext=()=>{throw new Error('test allocation failure');};
      preview.click();
      assert.match(status.textContent,/Previous proofs kept/);
      assert.equal(w.document.querySelector('.proofs canvas'),proofs[0]);
      proto.getContext=()=>({fillRect(){},drawImage(c){copies.push(c);},fillText(label){labels.push(label);}});
      const blob=new w.Blob(['test'],{type:'image/png'});
      let result,dim;
      g.save=async(name,data)=>{result={name,data};return 'saved';};
      proto.toBlob=cb=>cb(null);
      await save.onclick();
      assert.match(status.textContent,/PNG encoding failed/);
      assert.ok(!save.disabled && !preview.disabled && !result);
      copies.length=labels.length=0;
      proto.toBlob=function(cb,type){dim=[this.width,this.height,type];cb(blob);};
      await save.onclick();
      assert.deepEqual(dim,[980,1060,'image/png']);
      assert.deepEqual(copies,proofs);
      assert.deepEqual(labels,proofs.map(c=>c.parentNode.textContent));
      assert.match(result.name,/-proofs.png$/);
      assert.equal(result.data,blob);
      assert.deepEqual([g.canvas.width,g.canvas.height,...g.layers.map(l=>l.st.aspect)],original);
      proto.getContext=get;proto.toBlob=encode;
    }
    by('studioTools').click();
    const keys=g.cleanKeys([{t:0,key:'scale',v:1,ease:'linear'},{t:2,key:'scale',v:2}]);
    assert.equal(g.clipKeys(keys,1).scale,1.5);
    const project=JSON.parse(JSON.stringify(g.projectData()));
    // a project from before has a sequence: beside a timeline it is kept under Saved, and by itself it opens as the timeline
    project.sequenceName='  Opening   set ';
    project.sequence=[{name:'one',loops:2,trans:'cut',look:project.look},{name:'two',loops:1,trans:'fade',look:project.look}];
    assert.match(g.openProject(project),/^Project opened\. Its sequence is in Timeline → Saved as "Opening set"\.$/);
    assert.equal(g.clips.length,4);
    const {clips}=project.timeline;
    project.timeline.clips=[];
    assert.equal(g.openProject(project),'Project opened.');
    assert.deepEqual([g.clips.map(c=>c.name).join(),g.projectData().timeline.name,g.projectData().sequence.length],['one,two','Opening set',0]);
    {
      const count=()=>w.document.querySelectorAll('.tlPick .tlLibRow').length;
      if(by('tlDock').hidden) by('tlBtn').click();
      by('tlSavedB').click();
      assert.equal(count(),1);
      assert.match(w.document.querySelector('.tlPick .tlLibRow').textContent,/Opening set2 clips · .* · open/);
      const name=w.document.querySelector('.tlPick input');
      name.value='Second'; w.document.querySelector('.tlPick [data-a="save"]').click();
      assert.equal(count(),2);
      w.document.querySelector('.tlPick [data-a="new"]').click();
      assert.equal(g.clips.length,0);
      w.document.querySelectorAll('.tlPick .tlLibRow')[1].querySelector('[data-a="open"]').click();
      assert.equal(g.clips.length,2);
      by('tlBtn').click();
    }
    delete project.sequenceName; delete project.sequence;
    project.timeline.clips=clips;
    assert.equal(g.openProject(project),'Project opened.');
    assert.equal(g.clips.length,4);
    {
      // the reusable layers guide above needed a hidden control, so it turned them on
      const all=()=>w.document.body.classList.contains('allControls');
      const hidden=id=>!!by(id).closest('.adv');
      assert.ok(all()); by('allControls').click(); assert.ok(!all());
      g.loadScene(g.SCENE_DEFS.findIndex(s=>s.name==='Phase loom'));
      assert.ok(hidden('sharedMotion') && hidden('layerRepeater') && hidden('sceneCamera'));
      g.loadScene(g.SCENE_DEFS.findIndex(s=>s.name==='Relay bloom'));
      assert.ok(!hidden('sharedMotion') && hidden('layerRepeater'));
      g.loadScene(g.SCENE_DEFS.findIndex(s=>s.name==='Glass harbour'));
      assert.ok(!hidden('sceneCamera'));
      // the scenes are in Browse, once, and the forms make way for them
      assert.equal(w.document.querySelectorAll('#scGroups').length,1);
      assert.ok(by('scenePick').contains(by('scGroups')));
      w.document.querySelector('#browseTabs [data-b=scenes]').click();
      assert.ok(by('presets').hidden && !by('scenePick').hidden);
      w.document.querySelector('#browseTabs [data-b=forms]').click();
      assert.ok(!by('presets').hidden && by('scenePick').hidden);
      // a formula palette is edited as stops, and stays a formula until it is
      g.selectVisualizer('bands',0); g.state.pal.mode=0; by('aspect').onchange();
      const stop=w.document.querySelector('.stops input');
      assert.ok(stop); assert.equal(g.state.pal.mode,0);
      stop.value='#123456'; stop.oninput();
      assert.equal(g.state.pal.mode,1); assert.equal(g.state.pal.stops.length,6); assert.equal(g.state.pal.stops[0],'#123456');
    }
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
