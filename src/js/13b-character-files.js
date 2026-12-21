// Only figure layers travel. Each imported entry is validated before the
// shelf is written, and importing never applies a look to the live canvas.
function characterEntry(name,parts){
  const layers=parts.filter(isFigureLayer).map(l=>{
    const st=clone(l.st);
    delete st.aspect; delete st.res;
    return {...layerProps(l),st};
  });
  return {name,layers};
}
const characterPack=characters=>({app:'gradient-forms',kind:'characters',v:1,characters});
function parseCharacters(data){
  const invalid=()=>{throw new Error('Invalid character file');};
  if(data?.app!=='gradient-forms' || data.kind!=='characters' || data.v!==1 ||
     !Array.isArray(data.characters) || !data.characters.length) invalid();
  return data.characters.map(entry=>{
    if(typeof entry?.name!=='string' || !entry.name.trim() || entry.name.length>48 ||
       !Array.isArray(entry.layers) || entry.layers.filter(l=>l?.st?.scene==='boneOracle').length!==1) invalid();
    for(const l of entry.layers){
      if(!isFigureLayer(l) || !l.st.p || !l.st.g) invalid();
      const {st}=l;
      for(const [obj,defs] of [[l,LAYER_DEFS],[st.p,SCENES[st.scene].params],[st.g,GLOBAL]]){
        for(const [key,,min,max,,type] of defs){
          const v=obj[key];
          if(v===undefined) continue;
          if(!Number.isFinite(v) || v<min || v>max || ((type===I || type===B) && !Number.isInteger(v))) invalid();
        }
      }
      if(!Number.isInteger(l.blend) || !BLENDS[l.blend] || typeof l.on!=='boolean' ||
         typeof l.lock!=='boolean' || !Number.isInteger(st.bank) ||
         !['c0','c1'].every(k=>/^#([a-f0-9]{3}|[a-f0-9]{6})$/i.test(st.bg?.[k]))) invalid();
      if(st.mo && (!Array.isArray(st.mo.mods) || st.mo.mods.some(m=>
        typeof m?.tgt!=='string' || typeof m.wave!=='string' ||
        ![m.amt,m.cyc,m.ph].every(Number.isFinite)))) invalid();
    }
    const {layers}=parseProjectLook(entry);
    return characterEntry(entry.name.trim(),layers);
  });
}
function mergeCharacters(current,incoming){
  const list=current.slice();
  const names=new Set(list.map(e=>e.name));
  for(const entry of incoming){
    let name=entry.name;
    for(let i=2;names.has(name);i++){
      const suffix=' ('+i+')';
      name=entry.name.slice(0,48-suffix.length)+suffix;
    }
    names.add(name);
    list.push({...entry,name});
  }
  return list;
}
async function exportCharacters(entries){
  const base=entries.length===1 ? entries[0].name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') : 'collection';
  const blob=new Blob([JSON.stringify(characterPack(entries))],{type:'application/json'});
  return saveFile((base||'figure')+'.characters.json',blob);
}

// Name, head, body, wings (-1 for none), right grip, left grip, action, colours.
const NIGHT_COURT=[
 ['Glass cantor',1,1,1,4,8,0,'#060c27 #265374 #4badb3 #fff6d6 #ff576e'],
 ['Ash collector',2,0,0,1,5,2,'#0c0a1b #55132a #cf3a21 #ffdf9e #fff263'],
 ['Orchid oracle',6,3,2,5,5,2,'#1b082f #79396e #fb7c96 #ffe8ce #7dffcc'],
 ['Salt knight',3,2,-1,2,7,1,'#091820 #2f5950 #8db993 #f4ffcf #dc4f24'],
 ['Gilded witness',4,0,2,6,4,1,'#1c0821 #5f1b49 #cf7926 #ffeb76 #ff3568'],
 ['Polar huntsman',5,1,1,3,0,0,'#0c1033 #34388c #7f67dc #e6e9ff #60fcff']
];
function nightCourtFigure(index){
 const [,face,body,wing,right,left,action,colors]=NIGHT_COURT[index];
 const pal=colors.split(' ');
 const layers=[];
 if(wing>=0) layers.push(figureLayer('thornWings',{kind:wing,span:.79,arch:.72,root:-.08,web:.83,pattern:.94,drop:.83,ribs:7,lift:.11}));
 layers.push(figureLayer('boneOracle',{face,body,size:.79,height:.21,horn:0,crest:.4,cloak:1,fire:1,wind:.14,turn:.115,breath:.049}));
 for(const side of [0,1]){
   const item=side?left:right;
   const l=figureLayer('relicBearer',{side,item,attach:1,action,splay:.64,bend:2.45,lift:.26,swing:.2,armour:body===1 ? .14 : .87,plate:.47,spark:1,reach:item===8 ? .47 : .61,pitch:item===6 ? -.1 : .09,beats:side?2:3,blade:.85},5);
   l.st.mo=motionFromSet('relicBearer',0,true); layers.push(l);
 }
 for(const l of layers) l.st.pal.stops=pal.slice();
 return layers;
}
