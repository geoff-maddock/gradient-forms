// Reusable groups are snapshots in the project, never live references to a stack.
let layerGroups=[];
const groupStarters=[
  ['Marquee & marks','Soft circuit',['textMarquee','registration']],
  ['Pigment & embers','Cinder lake',['fxPigment','phantomAir']],
  ['Winged pilgrim','Signal pilgrim',['thornWings','boneOracle']]
];
function parseLayerGroups(groups=[]){
  const names=new Set();
  if(!Array.isArray(groups)) throw Error('Invalid groups');
  return groups.map(group=>{
    const name=group?.name;
    if(typeof name!=='string' || !name.trim() || name.length>48 || names.has(name)) throw Error('Invalid group name');
    names.add(name);
    const {layers}=parseProjectLook(group);
    return {name,layers};
  });
}
function groupWarnings(layers,base){
  const notes=[];
  const all=base.concat(layers), bodies=all.filter(l=>l.st.scene==='boneOracle');
  if(layers.some(l=>l.matte && !matteSource(l,layers))) notes.push('Include the matte source or the inserted copy will be unmasked.');
  if(layers.some(l=>l.displace && !matteSource(l,layers,'displace'))) notes.push('Include the displacement source or the inserted copy will be undistorted.');
  if(layers.some(l=>l.steer && !matteSource(l,layers,'steer'))) notes.push('Include the steering source or the inserted copy will not be steered.');
  if(layers.some(linkSpec)) notes.push('Linked colours follow layer 1 of the destination.');
  if(bodies.length!==1 && all.some(l=>l.st.scene==='thornWings' ||
     (l.st.scene==='relicBearer' && l.st.p.attach && !l.st.p.solo)))
    notes.push('Linked wings and arms need exactly one Bone oracle in the scene.');
  if(layers.some(l=>isFx(l.st.scene))) notes.push('Effects process all layers below them.');
  if(layers.some(l=>l.on && !l.mask && !l.key && l.opacity===1 && !l.blend && !isFx(l.st.scene) && !isTransparent(l.st)))
    notes.push('An opaque layer may cover the scene. Try Screen or lower its opacity.');
  return notes.join(' ');
}
function buildLayerGroups(box){
  box.innerHTML=`<summary>Reusable layers</summary>
    <select id="groupPick" aria-label="Saved layer group"></select>
    <div id="groupInfo" class="hint"></div>
    <div class="btns"><button id="groupInsert">Insert on top</button><button id="groupAbove">Above selected</button><button id="groupDelete">Delete</button></div>
    <details class="sub"><summary>Save layers as a group</summary>
      <div id="groupList"></div><div class="saveRow"><input id="groupName" type="text" maxlength="48" placeholder="Group name" aria-label="Group name"><button id="groupSave">Save group</button></div>
      <div class="hint">Use Save project to keep groups between sessions.</div>
    </details><div class="hint" role="status" id="groupStatus"></div>`;
  const q=id=>box.querySelector('#'+id), pick=q('groupPick'), name=q('groupName'), status=q('groupStatus');
  let selected, additions;
  function describe(){
    const i=pick.selectedIndex;
    selected=layerGroups[i];
    if(selected) additions=layersFromLook(selected);
    else{
      const [,scene,ids]=groupStarters[i-layerGroups.length];
      additions=SCENE_DEFS.find(s=>s.name===scene).layers.filter(l=>ids.includes(l.vis)).map(layerFromDef);
    }
    q('groupDelete').hidden=!selected;
    q('groupDelete').dataset.armed='';
    q('groupDelete').textContent='Delete';
    q('groupDelete').classList.remove('danger');
    status.textContent='';
    q('groupInfo').textContent=additions.map(l=>layerLabel(l)).join(' + ')+' '+groupWarnings(additions,LAYERS);
  }
  function refresh(index=0){
    pick.replaceChildren();
    for(const g of layerGroups) pick.add(new Option(g.name));
    for(const [title] of groupStarters) pick.add(new Option('Starter · '+title));
    pick.selectedIndex=index;
    describe();
  }
  function insert(at){
    flushPendingSave();
    const list=LAYERS.slice();
    placeCamera(additions,null);
    separateTracks(additions,list);
    remapMattes(additions,list);
    list.splice(at,0,...additions);
    CUR_SCENE=-1;
    SOLO=null;
    setLayers(list,at+additions.length-1);
    requestDraw();
  }
  pick.onchange=describe;
  q('groupInsert').onclick=()=>insert(LAYERS.length);
  q('groupAbove').onclick=()=>insert(ACTIVE+1);
  q('groupDelete').onclick=()=>confirmDelete(q('groupDelete'),()=>{
    if(!selected) return;
    layerGroups.splice(pick.selectedIndex,1);
    refresh(); scheduleProject();
    status.textContent='Group removed. Inserted layers are unchanged.';
  });
  const checks=LAYERS.map((l,i)=>{
    const label=document.createElement('label'), input=document.createElement('input');
    input.type='checkbox'; input.checked=i===ACTIVE;
    label.append(input,' '+(i+1)+'. '+layerLabel(l));
    q('groupList').prepend(label);
    return input;
  });
  q('groupSave').onclick=()=>{
    const title=name.value.trim();
    if(!title){ status.textContent='Enter a group name.'; name.focus(); return; }
    if(layerGroups.some(g=>g.name===title)){ status.textContent='Choose a different group name.'; return; }
    const layers=lookOfNow().layers.filter((_,i)=>checks[i].checked);
    if(!layers.length){ status.textContent='Select at least one layer.'; return; }
    layerGroups.push({name:title,layers});
    name.value='';
    refresh(layerGroups.length-1); scheduleProject();
    status.textContent='Saved to this project. '+groupWarnings(layers,[]);
  };
  saveOnEnter(name,q('groupSave'));
  refresh();
}
