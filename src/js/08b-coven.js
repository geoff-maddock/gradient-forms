// Name, hood, gaze, headdress, body, intensity, cloth sweep, colours,
// optional wings, optional grip. Negative values omit the part entirely.
const COVEN=[
  ['The unspoken',1,0,0,0,.18,.42,'#030410 #24203b #716091 #c1bce7 #a880ff',-1,-1],
  ['Red confessor',3,1,1,0,.84,-.37,'#0d030a #7e0c25 #b63415 #ffc669 #ff3217',-1,4],
  ['Wormwood',2,3,2,3,.9,.28,'#030910 #145341 #508562 #dcff9e #97ff24',-1,-1],
  ['The hollow sun',2,2,3,0,.93,-.52,'#0b030c #472134 #a0592c #ffcc6b #ff3926',-1,5],
  ['Winter heretic',1,1,2,1,.72,.4,'#020b18 #153352 #4e789e #b7f9fc #3bbdff',1,-1],
  ['Mother of teeth',3,3,1,2,1,-.29,'#140419 #651263 #d7466a #ffe7bb #ff3497',2,5]
];
function covenParts(index){
  const part=(vis,p,preset=0)=>({vis,p,preset,...BOTTOM,bg:{mode:2}});
  const [,cowl,eyes,regalia,body,drama,wind,colors,wing,grip]=COVEN[index];
  const size=[.76,.69,.72,.66,.73,.66][index], height=.12, parts=[];
  if(wing>=0) parts.push(part('thornWings',{kind:wing,span:.82,root:-.11,arch:.73,web:.88,pattern:.96,drop:1.15,lift:.12}));
  const torso=part('boneOracle',{size,height,body,cloak:1,horn:0,turn:.044,wind,cowl,eyes,regalia,drama,
    peak:index===0 ? .78 : .57,silk:.35,fray:[1,.34,.83,.25,.87,.66][index],jewels:index===0 ? .1 : 1,hover:.065,hit:.85,fire:.96});
  parts.push(torso);
  if(grip>=0) parts.push(part('relicBearer',{side:grip===5?2:0,item:grip,attach:1,action:2,
    root:.31,reach:.62,bend:2.26,splay:.86,armour:1,plate:.12,lift:.24,swing:.18,delay:.48,spark:.86},5));
  for(const l of parts) l.pal=colors.split(' ');
  return parts;
}

function covenFigure(index){ return covenParts(index).map(layerFromDef); }

// The builder and Browse use the same figures. Each starter adds a setting
// and a foreground accent, which stay in place when the figure is swapped.
function covenScene([name],index){
  const skies=[
    ['#050612','#0c1025','#1c2446','#596e89','#ffecba'],
    ['#180418','#360819','#850c1e','#e34211','#ffda69'],
    ['#040e19','#062622','#16614e','#658c36','#fff566'],
    ['#0b0514','#27152b','#712949','#b64b39','#ff983b'],
    ['#020821','#0a1652','#284688','#548da3','#d7ffef'],
    ['#06041d','#251347','#52144a','#9e245e','#f37482']
  ];
  const sky={vis:'stormGround',...BOTTOM,p:{moon:index===0 ? .16 : 0,mx:-.42,my:.59,pool:1.65,focus:.18,curl:index%2?-1.8:1.7},pal:skies[index]};
  const backdrop=[
    {vis:'drownedKeep',preset:1,p:{height:.49,shore:-.51,gate:.39,flock:11,air:.48,windows:.4}},
    {vis:'underworld',preset:1,p:{horizon:-.42,opening:.67,depth:2}},
    {vis:'watchBriar',preset:5,p:{count:11,arc:.77,angle:.12,radius:.85,bind:1,barbs:5,size:.077}},
    {vis:'vigil',preset:2,p:{count:16,height:.46,horizon:-.79,bank:.92,gap:.23}},
    {vis:'underworld',preset:3,p:{depth:2,horizon:-.61,height:1.3}},
    {vis:'sunReliquary',preset:1,p:{radius:.61,cy:.05,points:77,length:.27,chains:7}}
  ][index];
  const front=[
    {vis:'phantomAir',preset:2,p:{fog:.56,level:-.78,spread:.39}},
    {vis:'vigil',preset:1,p:{count:11,rows:1,height:.23,horizon:-.98,bank:.78}},
    {vis:'phantomAir',preset:4,p:{embers:.21,fog:.46,level:-.81}},
    {vis:'phantomAir',preset:5,p:{embers:.26,fog:.19}},
    {vis:'phantomAir',preset:1,p:{embers:.32,size:.007},pal:['#091021','#346c98','#4ba9cc','#9bd6f8','#fffefe']},
    {vis:'charnelBank',preset:4,p:{floorY:-1.06,rise:.41,pitch:.19,rows:2}}
  ][index];
  return {name,aspect:1,layers:[sky,{...BOTTOM,bg:{mode:2},...backdrop},...covenParts(index),
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.016,protect:.88}},{...BOTTOM,bg:{mode:2},...front}]};
}

// Reuse the original layered settings, leaving the six still poses intact.
const REVELATIONS=[
  ['The last confession',1,0,2],
  ['Green hunger',2,3,1],
  ['Eclipse of the seer',3,4,2]
];
function revelationScene([name,index,face,ritual]){
  const scene=covenScene([name],index);
  const torso=scene.layers.find(l=>l.vis==='boneOracle');
  Object.assign(torso.p,{face,ritual,drama:1,cycles:1,seal:index});
  return scene;
}

// Start from a fitted coven pose and reuse its palette for every part.
function extremeVillain(previous){
  const pick=n=>Math.floor(Math.random()*n);
  const index=pick(COVEN.length);
  const parts=covenParts(index);
  const torso=parts.find(l=>l.vis==='boneOracle');
  const seal=previous ? 1+(previous+pick(2))%3 : 1+pick(3);
  Object.assign(torso.p,{mutation:1+pick(3),maw:pick(2),cuirass:1+pick(3),cape:1+pick(3),seal,familiar:1+pick(3),magic:1+pick(3),cowl:1+pick(3),eyes:1+pick(3),regalia:1+pick(3),
    ritual:2,face:pick(7),body:pick(4),size:.66,peak:.56,drama:1,hit:1,
    fire:1,fray:1,jewels:1,hover:.09});
  const wing=parts.find(l=>l.vis==='thornWings');
  if(wing) wing.p.kind=pick(3);
  const arm=parts.find(l=>l.vis==='relicBearer');
  if(arm) arm.p.item=pick(9);
  // Leave space for the silhouette. Keep the crown inside the antlers and
  // avoid doubling up skeletal wings with a second opaque pair.
  if(torso.p.mutation===3) torso.p.regalia=3;
  if(torso.p.mutation===2 && wing) parts.splice(parts.indexOf(wing),1);
  if(arm && torso.p.familiar!==2) torso.p.familiar=2;
  const layers=parts.map(layerFromDef);
  fitVillain(layers,S.aspect);
  return layers;
}

const CONJURATIONS=[
  ['The bone flock',0,1],
  ['The drowned grimoire',4,2],
  ['Hands of the hollow',2,3]
];
function conjurationScene([name,index,familiar]){
  const scene=covenScene([name],index);
  const body=scene.layers.find(l=>l.vis==='boneOracle');
  Object.assign(body.p,{familiar,magic:familiar,trigger:1,spell:1,ritual:1,drama:.88,size:.68,regalia:familiar===1?1:2});
  return scene;
}

const VESTMENTS=[
  ['The ivory scourge',1,1,6],
  ['The sunken emperor',0,2,-1],
  ['The ash herald',3,3,7]
];
function vestmentScene([name,index,cuirass,item]){
  const scene=covenScene([name],index);
  const body=scene.layers.find(l=>l.vis==='boneOracle');
  Object.assign(body.p,{cuirass,cape:cuirass,billow:1,ritual:1,regalia:cuirass,drama:1,
    jewels:.38,fray:.24,size:.65,height:.1,eyes:0});
  if(cuirass===3){
    scene.layers[0].pal=['#050413','#180d31','#481762','#aa4281','#ffe6ad'];
    body.pal=['#090512','#37203e','#a7456d','#ffe2ab','#ff6541'];
  }
  const arm=scene.layers.find(l=>l.vis==='relicBearer');
  if(arm) Object.assign(arm.p,{item,side:0,action:1,reach:.53});
  return scene;
}

const METAMORPHOSES=[
  ['The silk butcher',2,1,1],
  ['Saint of the last flight',0,2,0],
  ['The winter hart',4,3,.62]
];
function metamorphosisScene([name,index,mutation,maw]){
  const scene=covenScene([name],index);
  scene.layers=scene.layers.filter(l=>l.vis!=='thornWings');
  const body=scene.layers.find(l=>l.vis==='boneOracle');
  Object.assign(body.p,{mutation,maw,ritual:1,regalia:0,drama:.66,size:.59,height:.01,
    fray:.61,eyes:mutation===2?0:1,jewels:.34,hover:.046});
  return scene;
}

// Scale before rasterization. Shrinking a composited layer would leave
// cropped tips missing. Linked arms derive their zoom from the torso.
function fitVillain(parts,aspect){
  const zoom=Math.max(.3,Math.min(1,aspect)/1.16);
  for(const l of parts){
    l.x=0; l.y=0; l.scale=1;
    l.st.g.zoom=zoom;
  }
}
