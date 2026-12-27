// Recipes produce ordinary Explore looks. Only the generation remembers the
// recipe, so a project remains editable without replaying the generator.
const RECIPE_ROLES=['Background','Subject','Texture','Type'];
const EX_RECIPES=[
  {name:'Acid press',loop:6,words:['OFFSET','DUPLEX','CUT OUT','OVERPRINT'],fonts:['Anton','Archivo Black','Syne'],
    inks:[['#fff2c9','#ff411b','#1a28e5','#151026'],['#ffe5ee','#ec166b','#3724ba','#180726'],['#edffc4','#059b72','#f84518','#101133']]},
  {name:'Eclipse',loop:12,words:['Vesper','Nocturne','Solstice','Afterglow'],fonts:['Cinzel','Pirata One','Bodoni Moda'],
    inks:[['#100925','#572152','#ff5924','#ffea9b'],['#070e21','#114356','#21948e','#fff4bb'],['#16071b','#502664','#ec5181','#fff1cd']]},
  {name:'Phase scope',loop:8,words:['PHASE','SIGNAL','PULSE','SINE'],fonts:['Orbitron','Unbounded','Space Grotesk'],
    inks:[['#06071e','#282368','#35fede','#e3ff58'],['#0b0d1d','#222852','#ff3fa1','#6bffff'],['#070d13','#173c39','#9eff37','#fff3d1']]},
  {name:'Robot poster',loop:8,words:['FIELD UNIT','IRON GAIT','DAY SHIFT','LOADER'],fonts:['Anton','Archivo Black','Big Shoulders Display'],
    inks:[['#ffd23f','#ff8a3a','#2456c8','#1b1a2e'],['#f3e6cb','#e0b98c','#1f6f78','#241a1e'],['#ff8fae','#ff4f7d','#2b3fd6','#170f2b'],['#7fe0d0','#25a99c','#f2643d','#10222b']]},
  {name:'Fortune teller',loop:8,words:['THE WHEEL','ASK TWICE','OPEN DOOR','NINE LIVES','GOOD OMEN'],fonts:['Anton','Bodoni Moda','Archivo Black'],
    inks:[['#f3e6cf','#e0a526','#c2562e','#1d2440'],['#ffd9e2','#ff5d8f','#18a6b9','#2b1650'],['#efe4cc','#c9a24b','#7a1f2b','#17121f'],['#fff1b8','#2fb59b','#f2643d','#132a3a']]}
];
// Robots for the poster: parts, pose and framing that stand clear of each other and of the frame's edges.
// size and y place the robot; every one is checked at 9:16, 1:1 and 16:9 in tests/render (robotPoster).
const POSTER_BOTS=[
  {size:.86,y:.1,p:{legs:0,body:0,head:0,armR:2,armL:1,back:0,turn:-.55,aim:.75}},
  {size:1,y:.1,p:{legs:0,body:3,head:1,armR:1,armL:4,back:1,turn:.5,aim:.5}},
  {size:.95,y:.1,p:{legs:1,body:1,head:2,armR:3,armL:0,back:3,turn:-.5,aim:.6}},
  {size:.95,y:.1,p:{legs:1,body:2,head:3,armR:1,armL:1,back:0,turn:.6,aim:.45}},
  {size:.74,y:.08,p:{legs:2,body:2,head:0,armR:0,armL:0,back:3,turn:.55,aim:.5}},
  {size:.74,y:.08,p:{legs:2,body:1,head:1,armR:2,armL:0,back:0,turn:-.45,aim:.55}},
  {size:.92,y:.08,p:{legs:3,body:0,head:1,armR:1,armL:3,back:1,turn:-.6,aim:.6}},
  {size:.92,y:.08,p:{legs:3,body:3,head:2,armR:4,armL:1,back:2,turn:.5,aim:.5}}
];
function recipeLook(id,seed,index,figure=false,locks=[]){
  const recipe=EX_RECIPES[id];
  const rnd=variationRng(Math.imul(seed,0x9e3779b1)^Math.imul(index+1,0x85ebca6b));
  const pick=list=>list[Math.floor(rnd()*list.length)];
  const [paper,mid,accent,ink]=pick(recipe.inks);
  const txt={str:pick(recipe.words),font:pick(recipe.fonts)};
  const clear={mode:2};
  const lines={vis:'lines',preset:2,p:{mode:pick([0,1,2]),spacing:pick([.018,.032,.05]),duty:.08,scroll:0,inkPos:.5,paperPos:0,invert:0},pal:[paper,mid]};
  const texture={vis:'texture',blend:5,opacity:.76,p:{neutral:0,leaks:0,grain:.18+rnd()*.36,scratches:rnd()*.28,vignette:.1}};
  let ground,subject,type;
  if(id===0){
    ground=lines;
    subject={vis:'kineticStamps',bg:clear,p:{stamp:pick([0,1,3,4]),layout:0,count:pick([5,8,12,16]),radius:.47,size:.26+rnd()*.21,
      orbit:pick([-1,1]),spin:pick([-2,1,2]),cuts:24,jitter:.045,pulse:.18,hinge:.35},pal:[mid,accent]};
    type={vis:'textMarquee',mask:3,mSize:.17,mSoft:0,mPos:0,scale:1.15,
      txt:{...txt,str:txt.str+'  /  '},bg:{mode:0,c0:ink,c1:ink},pal:[paper,paper],
      p:{tsize:.145,rowGap:1,angle:0,wave:0,scroll:pick([1,2]),alt:0,fill:0,skew:0,wordGap:.4}};
  }else if(id===1){
    ground={vis:'stormGround',p:{moon:0,focus:.15,pool:1.18+rnd()*.7,curl:pick([-2,-1.3,1.5,2.4]),wind:.21},pal:[paper,mid,accent,ink]};
    subject={vis:'sunReliquary',preset:1,bg:clear,p:{cy:.2,radius:.26+rnd()*.21,points:pick([24,36,64,84]),chains:pick([0,3,5]),
      length:.16+rnd()*.18,width:.006,eclipse:.44+rnd()*.52},pal:[paper,mid,accent,ink]};
    texture.p.vignette=.6;texture.p.leaks=.18;
    type={vis:'textEcho',txt,y:-.52,bg:clear,pal:[paper,paper,mid,ink],
      p:{tsize:.88,copies:pick([4,6,9]),spacing:.04,angle:-1.57,flow:1,front:1,frontShift:.75,fade:.85,wave:.04,glow:.3}};
  }else if(id===3){
    const bot=pick(POSTER_BOTS);
    ground=pick([
      {vis:'shape',bg:{mode:0,c0:paper,c1:mid},p:{shape:3,sides:pick([9,12]),size:1.5,inner:.3,cy:.1,spin:0,pulse:0,repeat:0,outline:0,round:0,colStep:0},pal:[mid,mid]},
      {vis:'shape',bg:{mode:0,c0:paper,c1:paper},p:{shape:0,size:.5,cy:.16,spin:0,pulse:.03,repeat:0,outline:0,colStep:0},pal:[mid,mid]},
      {...lines,p:{...lines.p,mode:pick([0,2]),spacing:pick([.05,.09]),duty:.4,angle:pick([0,.785])}}]);
    subject={vis:'mechkit',bg:clear,y:bot.y,scale:bot.size,g:{zoom:1,orbit:0,elev:.04},pal:[accent,mid,paper,ink,'#fff2c9',mid],
      p:{hullW:1,hullH:1,hullD:1,legLen:1,limb:1,armLen:.95,shoulder:.8+rnd()*.5,...bot.p,kit:Math.floor(rnd()*100),angular:rnd(),asym:rnd()*.35,
        walkCycles:pick([1,2]),stride:.35,spinCycles:0,look:.35,lean:.04,shadow:.35,paint:rnd()*.8}};
    texture.blend=4; texture.p.halftone=.45; texture.p.dotScale=pick([5,7]); texture.p.scratches=0; texture.p.vignette=0;
    type={vis:'textReveal',txt,y:-.8,mask:3,mPos:-.8,mSize:.24,mSoft:0,bg:{mode:0,c0:ink,c1:ink},pal:[paper,paper],
      p:{tsize:.55,mode:6,hold:.75,stagger:.3,glow:0,colorStep:0,fill:0}};
  }else if(id===4){   // Portal behind, a wheel or a totem of glyphs in front
    const family=pick([0,1,3,5,6,10,11]), wall=[ink,mid,accent,paper], still={swaps:pick([0,2,4]),family};
    ground=pick([
      {vis:'portal',pal:wall,p:{...still,view:2,rows:pick([2,3,4]),slide:pick([4,6,-5]),archShape:pick([0,1,5,6]),walls:pick([0,2,3]),framePos:0,inlayPos:.75,inlay2Pos:.5,lightPos:.75,light:.3,ringStep:0,lineW:.005}},
      {vis:'portal',bg:{mode:0,c0:mid,c1:paper},pal:wall,p:{view:1,travel:pick([4,6]),archShape:pick([0,2,3,6]),mixed:pick([0,1]),walls:pick([0,1,2]),bend:pick([0,.4]),framePos:0,inlayPos:.75,inlay2Pos:.5,lightPos:.25,light:.6,haze:.25,ringStep:.25,lineW:.006}},
      {vis:'rays',bg:{mode:0,c0:paper,c1:mid},pal:[mid,accent]}]);
    subject=pick([
      {vis:'glyphs',bg:clear,scale:.68,y:.12,pal:[ink,paper,accent,mid],p:{...still,layout:4,disc:1,rings:pick([2,3]),petals:pick([6,8,10,12]),turn:pick([-1,1]),symScale:1.12,tone:.25,tilt:0}},
      {vis:'glyphs',bg:clear,scale:1,y:.1,pal:[ink,paper,accent,mid],p:{...still,layout:5,tiles:3,wings:pick([0,.35,.5]),split:pick([.2,.6]),tone:.25,tilt:0}}]);
    texture.p.scratches=0; texture.p.vignette=.15; texture.p.grain=.12;
    type={vis:'textReveal',txt,y:-.8,mask:3,mPos:-.8,mSize:.24,mSoft:0,bg:{mode:0,c0:ink,c1:ink},pal:[paper,paper],
      p:{tsize:txt.font==='Anton'?.36:.5,mode:6,hold:.75,stagger:.3,glow:0,colorStep:0,fill:0}};
  }else{
    ground=lines;
    subject={vis:'lissajous',bg:clear,p:{mode:pick([0,2,3]),a:pick([3,5,7,9]),b:pick([2,4,6]),phaseCycles:pick([-2,1,2]),
      size:.74,stretch:1.04,lineW:.009,glow:.4},pal:[accent,mid,ink]};
    texture.p.scanlines=.6;texture.p.lines=pick([120,180,240]);texture.p.scratches=0;
    type={vis:'textTopo',txt,bg:clear,pal:[ink,accent,mid],
      p:{tsize:.77,flow:pick([-3,2,4]),warp:.04+rnd()*.12,spacing:.08,reach:.62,fade:.9,lineW:.2,inside:0,fillShift:0}};
  }
  if(figure) subject={vis:'boneOracle',bg:clear,p:{height:.18,face:pick([0,2,4,6]),veil:.62+rnd()*.38,cloak:1,breath:.05,turn:.08},pal:id===0?[ink,accent,mid,paper]:[paper,mid,accent,ink]};
  const layers=[ground,subject,texture,type].map((def,i)=>{
    if(locks[i]) return clone(locks[i]);
    const l=layerFromDef({...BOTTOM,...def,label:RECIPE_ROLES[i],g:{loop:recipe.loop,grain:0,palCycles:0}});
    delete l.st.aspect; delete l.st.res;
    return l;
  });
  return {layers,active:3};
}
function recipeSet(id,seed,figure=false,locks=[]){
  const tiles=Array.from({length:EX_N},(_,i)=>recipeLook(id,seed,i,figure,locks));
  const g=exPush(tiles,EX_RECIPES[id].name+' '+seed);
  g.recipe={id,seed,figure,keep:locks.map(l=>l?1:0)};
  return g;
}
function buildRecipeControls(){
  const select=exBar.querySelector('#exRecipe'), form=exBar.querySelector('#recipeForm');
  EX_RECIPES.forEach((r,i)=>select.add(new Option(r.name,String(i))));
  const seed=form.querySelector('#recipeSeed'), figure=form.querySelector('#recipeFigure');
  const choices=RECIPE_ROLES.map(role=>{
    const label=document.createElement('label'), pick=document.createElement('select');
    label.append(role+' ',pick);
    pick.add(new Option('Vary','0'));
    for(let i=1;i<=EX_N;i++) pick.add(new Option('#'+i,String(i)));
    pick.onchange=()=>{
      const g=exCur(), k=choices.indexOf(pick);
      g.recipe.keep[k]=+pick.value;
      if(k===1){
        figure.disabled=!!+pick.value;
        if(figure.disabled) figure.checked=g.recipe.figure;
      }
    };
    form.querySelector('#recipeKeep').append(label);
    return pick;
  });
  select.onchange=()=>{
    if(select.value==='') exBased(null);
    else recipeSet(+select.value,1);
    exRefresh();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const g=exCur(), r=g.recipe;
    const locks=r.keep.map((n,k)=>n ? g.tiles[n-1].layers[k] : null);
    const value=(seed.valueAsNumber+(e.submitter?.id==='recipeNext'?1:0))%1000000;
    recipeSet(r.id,value,figure.checked,locks);
    exRefresh();
  };
  return ()=>{
    const r=exCur()?.recipe;
    exBar.classList.toggle('recipeMode',!!r);
    select.value=r?String(r.id):'';
    form.hidden=!r;
    if(!r) return;
    seed.value=r.seed;
    figure.checked=r.figure;
    figure.disabled=!!r.keep[1];
    choices.forEach((s,i)=>s.value=String(r.keep[i]||0));
  };
}
