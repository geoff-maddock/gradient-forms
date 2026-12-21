// Recipes produce ordinary Explore looks. Only the generation remembers the
// recipe, so a project remains editable without replaying the generator.
const RECIPE_ROLES=['Background','Subject','Texture','Type'];
const EX_RECIPES=[
  {name:'Acid press',loop:6,words:['OFFSET','DUPLEX','CUT OUT','OVERPRINT'],fonts:['Anton','Archivo Black','Syne'],
    inks:[['#fff2c9','#ff411b','#1a28e5','#151026'],['#ffe5ee','#ec166b','#3724ba','#180726'],['#edffc4','#059b72','#f84518','#101133']]},
  {name:'Eclipse',loop:12,words:['Vesper','Nocturne','Solstice','Afterglow'],fonts:['Cinzel','Pirata One','Bodoni Moda'],
    inks:[['#100925','#572152','#ff5924','#ffea9b'],['#070e21','#114356','#21948e','#fff4bb'],['#16071b','#502664','#ec5181','#fff1cd']]},
  {name:'Phase scope',loop:8,words:['PHASE','SIGNAL','PULSE','SINE'],fonts:['Orbitron','Unbounded','Space Grotesk'],
    inks:[['#06071e','#282368','#35fede','#e3ff58'],['#0b0d1d','#222852','#ff3fa1','#6bffff'],['#070d13','#173c39','#9eff37','#fff3d1']]}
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
