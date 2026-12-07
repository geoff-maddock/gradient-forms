/* ============================================================================
   Preset banks: every visualizer gets its built-in presets (from PRESETS) plus
   deliberately different variants. A variant starts from bank entry `base`
   (default 0) and overrides form (p), global (g), palette and background.
   ========================================================================== */
const PALS = {
  neon:['#ff2d95','#ffb000','#20e3b2','#2f6bff','#b84dff'],
  sunset:['#2a0845','#ff2e63','#ff8a00','#ffd56b','#6a2c70'],
  ocean:['#001f3f','#0074d9','#39cccc','#b4f8ff','#2ecc71'],
  ember:['#0d0000','#7a0b00','#ff4500','#ffb347','#fff1c1'],
  pastel:['#ffd6e0','#c1e7ff','#d4fcd2','#fff4b8','#e4d1ff'],
  acid:['#c6ff00','#00ffa3','#00b3ff','#ff00e6','#fffb00'],
  candy:['#ff5fa2','#ffe3f1','#7afcff','#feff9c','#ff9cee'],
  forest:['#0b2e13','#2e7d32','#a5d6a7','#f9a825','#3e2723'],
  ice:['#0b132b','#1c2541','#5bc0be','#e0fbfc','#9bb1ff'],
  vapor:['#ff71ce','#01cdfe','#05ffa1','#b967ff','#fffb96'],
  gold:['#1a1206','#5c4314','#d4a017','#fff3b0','#8a6d1e'],
  mono:['#f4f4f4','#1a1a1a'],
  rgb:['#ff0040','#00ff80','#0040ff'],
  copper:['#2b1408','#b87333','#ffd2a6','#5a2d0c','#e8b07a'],
  blood:['#120004','#8a0010','#ff1e3c','#ffc2cc'],
  royal:['#14004d','#5a2dff','#ffd400','#ffffff','#a000ff'],
  retro:['#ef476f','#ffd166','#06d6a0','#118ab2','#073b4c'],
  // pop-surreal (Roadmap 3): deep indigo, teal, moss, hot pink, blood red, cyan, cream; stop k sits at k/7
  popSurreal:['#1b1457','#0f8b8d','#5d7a2c','#ff2e93','#a3001b','#2ee6f0','#f6ecd2'],
};
/* Gradient presets for the Colour section's picker, by family: [name, stops]. The gradient is
   cyclic, so the last stop blends back into the first (duotones go there and back). */
const GRADIENT_SETS = [
  ['Vivid', [['Neon', PALS.neon], ['Acid', PALS.acid], ['Vapor', PALS.vapor], ['Retro', PALS.retro], ['Pop surreal', PALS.popSurreal], ['Royal', PALS.royal], ['RGB', PALS.rgb],
    ['Hyper', ['#ff006e','#8338ec','#3a86ff','#06d6a0']], ['Electric', ['#00f5ff','#7b2ff7','#f107a3']]]],
  ['Warm', [['Sunset', PALS.sunset], ['Ember', PALS.ember], ['Gold', PALS.gold], ['Copper', PALS.copper], ['Blood', PALS.blood],
    ['Magma', ['#000004','#3b0f70','#8c2981','#de4968','#fe9f6d','#fcfdbf']], ['Peach', ['#ffcdb2','#ffb4a2','#e5989b','#b5838d','#6d6875']],
    ['Desert', ['#3d2c2e','#a0522d','#e2a76f','#f6e7cb']]]],
  ['Cool', [['Ocean', PALS.ocean], ['Ice', PALS.ice], ['Viridis', ['#440154','#3b528b','#21918c','#5ec962','#fde725']],
    ['Deep sea', ['#03045e','#0077b6','#00b4d8','#90e0ef','#caf0f8']], ['Aurora', ['#011627','#2ec4b6','#7fffd4','#9d4edd','#3c096c']],
    ['Glacier', ['#e0fbfc','#c2dfe3','#9db4c0','#5c6b73','#253237']], ['Midnight', ['#0f0c29','#302b63','#24243e','#7f5af0']],
    ['Mint', ['#d8f3dc','#95d5b2','#52b788','#2d6a4f'] ]]],
  ['Soft', [['Pastel', PALS.pastel], ['Candy', PALS.candy], ['Cotton', ['#cdb4db','#ffc8dd','#ffafcc','#bde0fe','#a2d2ff']],
    ['Mist', ['#e8e8f0','#c9d6df','#f0e6ef','#d8e2dc']], ['Blush', ['#fff0f3','#ffccd5','#ff8fa3','#c9184a']],
    ['Lavender', ['#f3e8ff','#d8b4fe','#a78bfa','#6d28d9']], ['Butter', ['#fff8dc','#ffe8a3','#ffd166','#f4a261']], ['Seafoam', ['#e0fff4','#b8f2e6','#5ec2b7','#2f8f9d']]]],
  ['Nature', [['Forest', PALS.forest], ['Moss', ['#283618','#606c38','#fefae0','#dda15e','#bc6c25']],
    ['Lagoon', ['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51']], ['Autumn', ['#3d0c02','#9b2226','#ca6702','#ee9b00','#e9d8a6']],
    ['Bloom', ['#590d22','#c9184a','#ff758f','#ffccd5','#fff0f3']], ['Earth', ['#3e2723','#795548','#bcaaa4','#8d6e63']],
    ['Meadow', ['#1b4332','#74c69d','#f9dc5c','#fff3b0']], ['Dusk', ['#22223b','#4a4e69','#9a8c98','#c9ada7','#f2e9e4']]]],
  ['Duotone & mono', [['Mono', PALS.mono], ['Ink & paper', ['#111111','#f2efe8']], ['Greyscale', ['#000000','#555555','#aaaaaa','#ffffff']],
    ['Blueprint', ['#0b2545','#e0f2ff']], ['Risograph', ['#ff48b0','#0078bf']], ['Night shift', ['#0f0c29','#ff7e5f']],
    ['Sepia', ['#2b1d0e','#d9b98c']], ['Acid duo', ['#0a0a0a','#c6ff00']]]],
];
const BGS = {
  black:{mode:0,c0:'#000000',c1:'#000000'}, ink:{mode:0,c0:'#0b0a18',c1:'#020205'},
  white:{mode:0,c0:'#f4f2ee',c1:'#e6e2da'}, lilac:{mode:0,c0:'#e6dcff',c1:'#cfc0f5'},
  sky:{mode:0,c0:'#cfe8ff',c1:'#8fb8e8'}, warm:{mode:0,c0:'#ffe2c4',c1:'#f2b48c'},
  deep:{mode:0,c0:'#1a0630',c1:'#04010a'}, fromPal:{mode:1,c0:'#000000',c1:'#000000',shift:.4,cycles:1},
  clear:{mode:2,c0:'#000000',c1:'#000000'},   // transparent
};
const VARIANTS = {
  flower:[
    {n:'Daisy field', p:{petals:32,petalLen:.7,petalWid:.07,petalThk:.05,cup:.1,inner:0,sepals:0,center:.9,spinCycles:2,stemWave:.1,thorns:0}, g:{palCycles:2}, pal:'pastel', bg:'sky'},
    {n:'Cupped tulip', p:{petals:7,petalLen:.8,petalWid:.32,petalThk:.2,cup:1.2,inner:0,sepals:0,center:0,headTilt:.3,nod:.5,nodCycles:2,thorns:0}, g:{palCycles:3}, pal:'blood', bg:'warm'},
    {n:'Spiral spin', p:{petals:21,inner:1,innerScale:.8,sepals:1,cup:-.3,spinCycles:3,stemWave:.6,stemFreq:2.5,swayCycles:3,thorns:0}, g:{palCycles:4}, pal:'vapor', bg:'deep'},
  ],
  stack:[
    {n:'Totem', p:{heads:4,spacing:.45,petals:8,petalLen:.3,petalWid:.25,cup:.6,flipCycles:0,spinCycles:2,phase:.6}, pal:'retro', bg:'white'},
    {n:'Solo flip', p:{heads:1,petals:24,petalLen:.7,petalWid:.12,flipCycles:2,spinCycles:0,center:.8}, pal:'ember', bg:'black'},
    {n:'Gear stack', p:{heads:3,spacing:.9,petals:30,petalLen:.2,petalWid:.08,petalThk:.3,cup:0,flipCycles:1,spinCycles:-2,phase:3}, pal:'gold', bg:'ink'},
    {n:'Lily pads', p:{heads:2,spacing:1,petals:10,petalLen:.5,cup:-.6,flipCycles:0,spinCycles:1,headShift:.5}, pal:'forest', bg:'sky'},
    {n:'Pinwheels', p:{heads:3,petals:6,petalLen:.6,petalWid:.3,cup:1,flipCycles:3,phase:2}, pal:'candy', bg:'lilac'},
  ],
  shell:[
    {n:'Venetian slats', p:{slatMode:1,slices:48,gap:.4,twist:1,stripes:0,shellThk:0,cut:1}, pal:'ocean', bg:'sky'},
    {n:'Corkscrew', p:{twist:2.5,offset:.5,width:.35,depth:.25,stripes:24,stripesY:12}, pal:'acid', bg:'ink'},
    {n:'Solid vortex', p:{shellThk:0,cut:1,twist:1.4,taper:.3,stripes:60,sep:.6}, pal:'ember', bg:'black'},
    {n:'Wide ribbon', p:{width:1.1,depth:.12,offset:.1,twist:.5,stripes:8,sepW:.2}, pal:'pastel', bg:'white'},
    {n:'Sliced spiral', p:{slatMode:1,slices:120,gap:.7,twist:3,stripes:30,shellThk:0,cut:1}, pal:'royal', bg:'deep'},
  ],
  chains:[
    {n:'Heavy anchor', p:{columns:1,linkR:.55,linkr:.2,elong:.3,spinCycles:0,scrollCycles:1}, pal:'copper', bg:'warm'},
    {n:'Curtain', p:{columns:6,colSpace:.5,linkR:.18,linkr:.05,scrollCycles:2}, pal:'ice', bg:'ink'},
    {n:'Spinning pair', p:{columns:2,colSpace:1.2,spinCycles:3,colTwist:1.6}, pal:'neon', bg:'black'},
    {n:'Slow fall', p:{columns:4,scrollCycles:-1,altDir:0,linkShift:.4}, pal:'gold', bg:'black'},
    {n:'Fine mesh', p:{columns:5,linkR:.12,linkr:.03,elong:.2,pitch:.8,spinCycles:1}, pal:'mono', bg:'white'},
  ],
  pills:[
    {n:'Confetti', p:{cell:.35,len:.08,rad:.06,tumbleCycles:2}, pal:'candy', bg:'white'},
    {n:'Big capsules', p:{cell:1.1,len:.35,rad:.25,scrollCycles:0}, pal:'ember', bg:'black'},
    {n:'Marching grid', p:{stagger:0,tumbleCycles:0,scrollCycles:2,along:1.5}, pal:'acid', bg:'ink'},
    {n:'Bubbles', p:{len:.02,rad:.2,cell:.6}, pal:'ocean', bg:'sky'},
    {n:'Rain', p:{cell:.5,len:.3,rad:.05,scrollCycles:-3,tumbleCycles:1,rand:.1}, pal:'ice', bg:'black'},
  ],
  hug:[
    {n:'Donut', p:{len:0,ringR:.6,tubeR:.3,band:1.5}, pal:'candy', bg:'lilac'},
    {n:'Thin band', p:{len:1,ringR:.4,tubeR:.06,flat:3,wobble:.5}, pal:'neon', bg:'black'},
    {n:'Fat pill', p:{len:.9,ringR:.2,tubeR:.5,band:.3}, pal:'ember', bg:'black'},
    {n:'Wobbly halo', p:{ringR:.7,tubeR:.12,wobble:1,wobbleCycles:3}, pal:'ice', bg:'ink'},
    {n:'Stretched', p:{len:1.2,ringR:.5,tubeR:.25,flat:.4,band:2.5}, pal:'retro', bg:'white'},
  ],
  disco:[
    {n:'Single column', p:{cols:1,rows:12,pulseCycles:3}, pal:'ice', bg:'black'},
    {n:'Dense grid', p:{cols:10,rows:16,cell:.25,waveX:1,waveY:1,small:0}, pal:'acid', bg:'black'},
    {n:'Big beats', p:{cols:3,rows:5,cell:.8,minR:.1,pulseCycles:4,waveY:0}, pal:'ember', bg:'black'},
    {n:'Diagonal wave', p:{cols:6,rows:10,cell:.4,waveX:.6,waveY:.6}, pal:'vapor', bg:'deep'},
    {n:'Pearls', p:{cols:5,rows:9,minR:.85,size:.9,along:0,rowShift:.02}, pal:'pastel', bg:'white'},
  ],
  bubbles:[
    {n:'Fine ripple', p:{cell:.15,freq:8,waveCycles:4}, pal:'ocean', bg:'sky'},
    {n:'Big pulse', p:{cell:.5,freq:1.5,minR:0,sharp:3}, pal:'ember', bg:'black'},
    {n:'Deep waves', p:{depth:1,freq:4}, pal:'vapor', bg:'deep'},
    {n:'Spotlight', p:{extent:1,cell:.2,sharp:6,ringBand:1}, pal:'gold', bg:'black'},
    {n:'Inward', p:{waveCycles:-3,freq:5,ringBand:.8}, pal:'neon', bg:'black'},
  ],
  ribbonTorus:[
    {n:'Nested layers', p:{layers:3,layerGap:.14,count:24,width:.09,redFrac:.15}, pal:['#d8e6ff','#3aa0ff'], bg:'ink'},
    {n:'Gyroscope', p:{count:8,width:.25,arcMin:.9,arcMax:.98,tilt:1,tiltRand:.8,maxSpeed:3,redFrac:.25}, pal:['#f2e6c8','#ffb000'], bg:'black'},
    {n:'Spike crown', p:{count:80,width:.04,arcMin:.1,arcMax:.3,maxSpeed:6,redFrac:.5}, pal:['#ffffff','#ff2a10'], bg:'black'},
  ],
  tiles:[
    {n:'Neon squares', p:{ringShare:0,cells:8,glowFrac:.4}, pal:['#e8f6ff','#ff3df2'], bg:'black'},
    {n:'Dense blink', p:{cells:30,flips:96,empty:.6,runLen:1}, pal:['#e8ffe0','#7cff00'], bg:'black'},
    {n:'Calm rings', p:{ringShare:1,flips:6,glowFrac:.08,runLen:5,haze:.6}, pal:['#e0fbfc','#5bc0be'], bg:'black'},
    {n:'Red alert', p:{cells:12,glowFrac:.5,glow:2}, pal:['#ffe0e0','#ff1e3c'], bg:'black'},
    {n:'Paper print', p:{glow:0,haze:0,empty:.3}, g:{invert:1,grain:.06}, pal:'mono', bg:'black'},
  ],
  streakTunnel:[
    {n:'Hyperspace', p:{wiggle:0,dash:1.5,dashLen:.3,flowCycles:8,lines:120}, pal:'ice', bg:'black'},
    {n:'Spaghetti', p:{wiggle:3,wiggleFreq:2.5,lines:40,width:2}, pal:'candy', bg:'black'},
    {n:'Vortex twist', p:{twist:1.5,wiggle:.5}, pal:'vapor', bg:'black'},
    {n:'Ember drift', p:{flowCycles:2,dashLen:.3,lines:50,core:.3}, pal:'ember', bg:'black'},
    {n:'Thin rays', p:{lines:160,width:.4,wiggle:.2,glow:.2,dashLen:1}, pal:'mono', bg:'black'},
  ],
  cubeField:[
    {n:'Sparse giants', p:{cell:1.4,density:.3,maxSize:.6,sizeBias:1,flyCycles:6,baseShift:.5,accentShift:.75}, pal:'ember', bg:'black'},
    {n:'Snowfield', p:{cell:.35,density:.9,maxSize:.15,glowAmt:.8,baseShift:.6}, pal:'ice', bg:'black'},
    {n:'Hyperdrive', p:{flyCycles:40,fog:.05}, pal:'vapor', bg:'black'},
    {n:'Gold dust', p:{cell:.4,minSize:.03,maxSize:.12,greenFrac:.5,baseShift:.5,accentShift:.7}, pal:'gold', bg:'black'},
    {n:'Slow drift', p:{flyCycles:2,spinCycles:2,cell:.8}, pal:'neon', bg:'black'},
  ],
  petalVortex:[
    {n:'Iris tunnel', p:{alternate:0,inward:1,petals:20,petalLen:.7,petalWid:.1,cup:.1}, pal:'ice', bg:'ink'},
    {n:'Flower parade', p:{inward:0,alternate:0,petals:8,petalWid:.3,spacing:1.2}, pal:'candy', bg:'lilac'},
    {n:'Rave', p:{beats:16,pop:.4,flash:2,maxSpin:4}, pal:'acid', bg:'black'},
    {n:'Calm drift', p:{beats:0,maxSpin:1,rollCycles:0,breathe:.6,streaks:0,core:.3}, pal:'pastel', bg:'lilac'},
    {n:'Ember gate', p:{petals:6,petalLen:.9,petalWid:.35,rings:8,spacing:1.4}, pal:'ember', bg:'black'},
  ],
  electricCube:[
    {n:'Storm cage', p:{style:2,subdiv:2,wireThk:.02,bolts:12,strikes:32,reach:.9}, pal:['#0b1030','#7fd8ff','#ffffff','#5a6cff'], bg:'ink'},
    {n:'Molten core', p:{style:0,sphere:.6,veins:2,veinScale:4,bolts:0,plasma:1.5}, pal:['#1a0500','#ff6a00','#fff1c1','#ff2a00'], bg:'black'},
  ],
  gradientGlass:[
    {n:'Tiny tiles', p:{cols:14,width:.35,slotH:.25,minLen:.8,maxLen:1.2,maxSpeed:2,glow:.2,shadow:.4,blockW:1,blockH:1}, pal:'retro', bg:'white'},
    {n:'Waterfall', p:{cols:7,maxSpeed:3,blockW:1,blockH:1,wave:.2,waveCycles:2}, pal:'ocean', bg:'ink'},
    {n:'Horizontal bars', p:{angle:1.5708}, pal:'sunset', bg:'deep'},
  ],
  minimalLattice:[
    {n:'Neovius bone', p:{type:3,scale:4,thickness:.35,shape:0,light:.8}, pal:'mono', bg:'white'},
    {n:'Coral morph', p:{type:0,morph:3,morphCycles:1,scale:9,thickness:.12}, pal:'candy', bg:'deep'},
    {n:'Sliced gold', p:{type:2,slice:.8,sliceCycles:2,shape:1}, pal:'gold', bg:'black'},
  ],
  retroGrid:[
    {n:'Dense globe', p:{lat:30,lon:48,sLineW:.12,warp:.02}, pal:['#9fe8ff','#2a6cff'], bg:'black'},
    {n:'Melting globe', p:{warp:.5,bulge:.15,warpFreq:3,evolve:1.5}, pal:['#ffb347','#ff3b1f'], bg:'black'},
    {n:'Flicker hall', base:1, p:{axis:0,around:60,along:40,fill:.6,flips:96}, pal:['#c6ff00','#00b36b'], bg:'black'},
  ],
  gridStack:[
    {n:'Mountain range', p:{planes:3,spacing:1,size:1.3,cells:24,amp:1,focusWidth:4,focusRange:0}, pal:['#9fe8ff','#3a6cff'], bg:'black'},
    {n:'Data towers', p:{planes:20,spacing:.25,cells:6,amp:.35,focusWidth:.4,focusRange:2,focusCycles:2}, pal:['#c6ff00','#00ffa3'], bg:'black'},
    {n:'Valley flow', p:{valleys:1,sharp:1,amp:.5,spinCycles:1}, pal:['#ffd56b','#ff2e63'], bg:'black'},
    {n:'Dense print', p:{planes:12,spacing:.35,cells:16}, g:{invert:1,grain:.11}, pal:'mono', bg:'black'},
  ],
  streaks:[
    {n:'Vertical silk', p:{angle:1.5708,rotCycles:0,fold:0,freq:30,noise:.6}, pal:'pastel'},
    {n:'Kaleido', p:{fold:1,rotCycles:2,freq:6,noise:2}, pal:'vapor'},
    {n:'Bold bands', p:{freq:2,noise:3,fine:0}, pal:'retro'},
    {n:'Fine grain', p:{freq:40,fine:1,grad:1.5}, pal:'gold'},
    {n:'Storm', p:{evolve:3,noise:2.5}, pal:'ice'},
  ],
  rays:[
    {n:'High horizon', p:{cy:.6,gamma:1}, pal:'sunset'},
    {n:'Starburst', p:{cy:0,gamma:.5,freq:20,noise:1.2,spindle:1}, pal:'acid'},
    {n:'Soft fan', p:{gamma:3,freq:3,noise:.2,foldDark:0}, pal:'pastel'},
    {n:'Dark gate', p:{foldDark:1,spindle:0,split:.8}, pal:'blood'},
    {n:'Electric', p:{freq:28,evolve:3}, pal:'ice'},
  ],
  bands:[
    {n:'Barcode', p:{freq:80,hard:1,steps:200,rough:.3}, pal:'mono'},
    {n:'Terraces', p:{freq:2,hard:1,steps:8,grad:1}, pal:'forest'},
    {n:'Diagonal', p:{tilt:.8,freq:6,hard:.2}, pal:'vapor'},
    {n:'Liquid', p:{hard:0,freq:1.5,evolve:3}, pal:'ocean'},
  ],
  jaggedRings:[
    {n:'Star burst', p:{fold:8,lobes:8,lobeOut:.55,lobeSharp:4,lobeIn:0,lobeCycles:2,rings:14,gamma:.5,jag:.4,flowCycles:3}},
    {n:'Fine moire', p:{fold:10,lobes:10,lobeOut:.15,lobeIn:0,rings:30,gamma:.45,jag:.2,jagFreq:120,jagGrow:.6,pulse:.1,beats:0}},
    {n:'Thick spikes', p:{fold:6,lobes:6,lobeIn:.2,rings:4,gamma:.9,jag:1.1,jagSharp:2.5,jagFreq:40,duty:.45,beats:4,kickJag:1,kickZoom:.3,pulse:.1}},
    {n:'Neon rings', p:{ringShift:1/3,radShift:0,jag:.5,rings:11,fold:6,lobes:12,lobeOut:.2}, pal:['#ff2d95','#05010a','#20e3b2','#05010a','#ffb000','#05010a'], g:{stopSoft:0}},
    {n:'Spiral spikes', p:{twist:1.4,spinCycles:1,fold:5,lobes:5,lobeIn:.15,rings:10,gamma:.7,jag:.7,flowCycles:-2,beats:0}, pal:['#fff1c1','#1a0300']},
  ],
  cutup:[
    {n:'Chrome shards', p:{shards:32,shardLen:1.5,shardWidth:.14,shardShade:.9,panels:4,stripes:0,hatch:.35,band:0,mirror:1,glitch:.05,blocks:.12,rings:2,dots:0,punch:.2,
      grad:1,contours:14,contourWarp:.7,burst:10,discs:1,boxes:0,streaks:2,icons:0,text:1}, pal:['#ffffff','#bdbdc4','#6e6e78','#1a1a1f','#e8e8ee','#000000']},
    {n:'Mint HUD', p:{rings:6,dots:3,shards:5,panels:6,stripes:.2,hatch:.3,band:.12,lineW:.003,glitch:.06,traces:8,text:5,icons:1,discs:2,boxes:0,arches:0}, pal:['#8dffc1','#c9c9d1','#ff5fa8','#2b3cff','#f2f2f5','#1b1b20']},
    {n:'Hot pink glitch', p:{cuts:12,glitch:.3,glitchRows:70,glitchRate:4,blocks:.65,blockSize:.025,flash:1,shards:8,split:3,arches:4,text:3,grad:.6,boxes:0}, pal:['#ff2e97','#ffd1ea','#7dffb8','#0d0d12','#ff7ac2','#ffffff']},
    {n:'Poster yellow', p:{band:.42,stripes:.5,stripeFreq:30,panels:5,panelSize:.7,shards:10,shardSpin:1,rings:2,chevrons:6,boxes:3,burst:20,crenel:.05,discs:2,grad:.5}, pal:['#fff200','#ff3fa4','#7b6cff','#1d1d22','#ffffff','#2a4bff']},
    {n:'Kaleido bloom', p:{kaleido:8,kaleidoSize:.75,discs:5,grad:.9,crenel:.06,text:2,shards:4,panels:4,stripes:.2,band:0,boxes:2,streaks:0,glitch:.04,blocks:.1,traces:1,slide:.6}, pal:['#2b2b30','#b6ff3b','#f4ffc8','#2f4bff','#7dffb0','#2b2b30']},
  ],
  sigil:[
    {n:'Acid lime', p:{layout:3,copies:7,spineLen:.5,blades:5,bladeLen:.45,bladeW:.07,melt:.12,holes:.15,splatter:14,tendrils:0,barbs:.5,bladeAngle:.6}, pal:['#0a0a0a','#c4ff1c']},
    // totems (#146) took the old Chrome relic, Specimen sheet and Stipple form slots, keeping their chrome and stipple looks
    {n:'Chrome totem', p:{layout:4,copies:4,size:.9,tierGap:.9,taper:.25,spineLen:.5,shade:1,bevel:.12,tone:.5,inkPos:0,paperPos:0,blades:5,bladeLen:1,bladeW:.11,bladeAngle:.25,spread:.45,holes:.4,melt:.05,splatter:3,tendrils:0,barbs:.25,spineW:.09}, pal:['#060607','#f4f4f7'], g:{grain:.02}},
    {n:'Mirror pair', p:{layout:1,gap:.62,size:.62,blot:.8,blades:6,bladeLen:.38,bladeAngle:.1,melt:.12,meltScale:2.4,holes:.45,splatter:3,tendrils:0,bend:.5,spineW:.08}},
    {n:'White totem', p:{layout:4,copies:4,size:.9,tierGap:.9,taper:.3,spineLen:.5,blades:5,bladeLen:1.05,bladeW:.09,bladeAngle:.25,spread:.5,spineW:.07,melt:.05,holes:.25,splatter:6,tendrils:0}, pal:['#f4f4f0','#050505'], bg:'clear'},
    {n:'Tall totem', p:{layout:4,copies:3,size:.92,tierGap:.85,taper:.5,spineLen:.6,shade:2,bevel:.2,blades:6,bladeLen:.9,bladeW:.1,bladeAngle:.3,spread:.6,bend:.45,melt:.08,holes:.35,splatter:10,tendrils:2,echo:2,echoGap:.045}, pal:['#111111','#f3f1ea']},
  ],
  glyphSynth:[
    {n:'Single glyph', p:{layout:0,modules:11,cuts:6,morph:.6,shadow:.04,labels:1,boxes:0,cross:0,network:0,width:.15,reach:1.05}},
    {n:'Glyph rows', p:{layout:2,cols:2,rows:5,modules:14,jag:.6,width:.07,cluster:.7,angle:0,shadow:0,invert:1,labels:1,boxes:0,cross:0,network:0,cuts:4,morph:.4}},
    {n:'Pixel scan', p:{layout:0,style:1,pix:.012,modules:9,core:.26,holes:.6,shadow:0,labels:0,boxes:0,cross:0,network:0,size:1.15,cuts:3,morph:.7}},
    {n:'Contour trace', p:{layout:0,style:2,contours:8,contourGap:.01,core:.28,holes:.25,width:.16,size:1.15,shadow:0,labels:0,boxes:0,cross:0,network:0,cuts:3,morph:.7}},
    {n:'Automata', p:{automata:1,layout:1,cols:3,rows:4,cell:.045,traces:5,lineW:.014,invert:1,labels:1,boxes:0,cross:0,network:0,shadow:0,cuts:4,morph:.6}, pal:['#050506','#56616c','#cde0ee','#56616c']},
  ],
  gradField:[
    {n:'Radial pulse', p:{shape:1,scale:2,pulse:.25,pulseCycles:2,flow:1}, pal:['#14002e','#7a2cff','#ff5fd2','#ffe08a']},
    // airbrush (#158) took the Conic spin and Spiral bands slots (no starter used them)
    {n:'Blue wall halo', p:{shape:1,cx:0,cy:.15,scale:.6,mirror:1,flow:0,dither:0,spray:.55,dot:.004,floor:1,horizon:-.45,horizonSoft:.02,floorPos:.75,
      halo:1,haloX:0,haloY:.15,haloSize:.6,haloSoft:.85,haloPos:.5}, pal:['#2a4bd7','#1a2a8c','#ffd23f','#d7263d'], g:{stopSoft:0,palScale:.25}},
    {n:'Speckled sunset', p:{shape:0,angle:1.571,cx:0,cy:-1,scale:.999,mirror:0,flow:0,dither:0,spray:.7,dot:.005,sprayCycles:0},
      pal:['#ffd56b','#ff7b54','#d53a9d','#7b2cbf','#2b1055'], g:{stopSoft:0,palScale:.8}},
    {n:'Liquid noise', p:{shape:4,scale:1.2,warp:.35,warpScale:1.2,warpCycles:1,flow:1}, pal:['#03071e','#3a86ff','#8338ec','#ff006e','#ffbe0b']},
    {n:'Spotlight mask', p:{shape:1,scale:1.4,falloff:.45,falloffSoft:.7,fade:.4,orbit:.35,orbitCycles:1,flow:1}, pal:['#ffffff','#9be7ff','#ff9be0']},
  ],
  shape:[
    {n:'Dot grid', p:{shape:0,repeat:1,cols:5,rows:8,spacing:.2,size:.06,pulse:.7,pulseCycles:1,stagger:1,spin:0,glow:0,colStep:.04}, g:{palCycles:0}, pal:['#f72585','#7209b7','#3a0ca3','#4cc9f0']},
    {n:'Triangle ring', p:{shape:2,sides:3,repeat:2,count:12,radius:.4,size:.09,round:.2,face:1,ringSpin:1,spin:0,pulse:0,glow:.2,colStep:.0833}, pal:['#ffbe0b','#fb5607','#ff006e','#8338ec','#3a86ff']},
    {n:'Ripple rings', p:{shape:1,repeat:2,count:6,radius:0,size:.34,thick:.02,pulse:1,pulseCycles:1,stagger:1,spin:0,glow:.25,glowSize:.05,colStep:.1667}, pal:['#00f5d4','#00bbf9','#9b5de5','#f15bb5']},
    {n:'Line burst', p:{shape:4,repeat:2,count:16,radius:.36,size:.11,thick:.016,angle:1.5708,face:1,pulse:.8,pulseCycles:2,stagger:1,spin:0,glow:.3,glowSize:.06,colStep:.0625}, pal:['#ffffff','#9bf6ff','#ffadad']},
    {n:'Orbiting squares', p:{shape:6,round:.35,outline:1,width:.018,repeat:2,count:6,radius:.3,size:.1,orbit:.08,orbitCycles:2,spin:-1,stagger:1,pulse:0,glow:.4,glowSize:.1,colStep:.1667}, pal:['#e0aaff','#c77dff','#7b2cbf','#ffd60a']},
  ],
  lines:[
    {n:'Checker corridor', p:{mode:6, spacing:.12, angle:0, cx:0, cy:0, back:.22, scroll:1, floorPat:1, wallPat:1, ceilPat:1, floorA:0, floorB:.25, wallA:.5, wallB:0, ceilA:.75, ceilB:.25,
      roomFog:.35, roomEdges:.004, inkPos:0, paperPos:.25}, pal:['#111111','#f2efe8','#d6242f','#1f3a93']},
    {n:'Halftone dots', p:{mode:2,spacing:.045,duty:.62,angle:.26,scroll:0,pulse:.25,pulseCycles:2}, pal:['#101010','#f5f2ea']},
    {n:'Blue floor', p:{mode:6, spacing:.14, angle:0, cx:0, cy:.2, back:.15, scroll:2, roomSteps:8, floorPat:1, wallPat:0, ceilPat:0, floorA:0, floorB:.5, roomFog:.5}, pal:['#0a0a0a','#2f6bff'], bg:'clear'},
    {n:'Tiled cloister', p:{mode:6, spacing:.09, duty:.12, angle:0, cx:0, cy:-.05, back:.3, scroll:1, floorPat:1, wallPat:3, ceilPat:2, floorA:0, floorB:.25, wallA:.25, wallB:.5,
      ceilA:.75, ceilB:0, roomFog:.25, roomEdges:.003, inkPos:.5, paperPos:.25}, pal:['#c2562e','#f1e3c6','#1d5c63','#e0a526']},
    {n:'Moiré drift', p:{mode:5,spacing:.022,duty:.45,angle:0,angle2:.05,ratio:1.015,drift:.04,driftCycles:1,scroll:0}, pal:['#0d0d0d','#f2f0ea']},
  ],
  spectrum:[
    {n:'Mirror EQ', p:{mode:1,bars:64,gap:.35,cy:0,height:1.1,colourBy:1,colSpan:.9,glow:.4}, pal:['#00f5d4','#00bbf9','#9b5de5','#f15bb5','#fee440']},
    {n:'Radial burst', p:{mode:2,bars:72,gap:.3,cy:0,radius:.26,height:.9,glow:.5,capH:.008}, pal:'vapor'},
    {n:'Scope', p:{mode:3,cy:0,width:.95,height:1,lineW:.01,glow:.8,caps:0}, pal:['#0b3d0b','#39ff14','#b6ff9e'], bg:'black'},
    {n:'Halo wave', p:{mode:4,cy:0,radius:.4,lineW:.012,height:1.2,glow:.6,spin:1,caps:0}, pal:'ice'},
    {n:'Thin lines', p:{mode:0,bars:128,gap:.5,caps:0,height:1.2,cy:-.8,smooth:.7,colourBy:1,colSpan:.6,glow:0}, pal:['#ffffff','#7ae7ff','#3a86ff'], bg:'clear'},
  ],
  truchet:[
    {n:'Two-tone weave', p:{style:0,scale:.16,lineW:.05,fill:1,fillPos:.5,colSpan:0,glow:0}, pal:['#1d3557','#e9d8a6'], bg:'white'},
    {n:'Diagonal maze', p:{style:1,scale:.07,lineW:.18,onBeat:1,beats:8,flipDur:.25,colSpan:0,glow:0}, pal:['#a9a1ff','#7b68ee'], bg:'deep'},
    {n:'Triangle quilt', p:{style:2,scale:.18,lineW:.05,fill:1,fillPos:.5,colSpan:1,flow:0,glow:0}, pal:'retro', bg:'ink'},
    {n:'Multi-scale', p:{style:3,scale:.4,depth:3,subdiv:.5,lineW:.17,fill:1,fillPos:.5,colSpan:0,glow:0}, pal:['#111111','#f4f1ea'], bg:'white'},
    {n:'Beat flips', p:{style:0,scale:.1,lineW:.08,onBeat:1,beats:16,flips:4,flipDur:.2,colSpan:1,flow:2,glow:.6}, pal:'neon', bg:'clear'},
  ],
  maw:[
    {n:'Full eversion', p:{evert:1,cupRest:.6,tongue:1.1,swallow:.4,headTilt:.6,innerSize:1}},
    {n:'Snap', p:{snap:1,beats:4,cupRest:.45,dripCycles:4,writhe:.8,glow:1,teeth:7,toothLen:.17}},
    {n:'Bone orchid', p:{petals:9,curl:1.6,teeth:10,veins:.35,sss:.5,glow:0,bulb:.018,wet:.35,fleshPos:.1,veinPos:.6,throatPos:.6,ciliaPos:.35,innerPos:.15,stemPos:.6}, pal:['#f4efe4','#d8cfbf','#8e877c','#3b3833','#bfb6a6'], bg:'white'},
    {n:'Bioluminescent', p:{glow:1.6,veins:1,light:.3,fleshPos:.12,veinPos:.4,ciliaPos:.42,innerPos:.66,throatPos:.02,stemPos:.15,cilia:20,pulseCycles:3}, pal:['#05030a','#1b0b3a','#00f5d4','#7b2cbf','#ff4fd8','#b8fff0'], bg:'black'},
    {n:'Abyss', p:{headTilt:1.5,cupRest:1.05,throatR:.34,throatDepth:1.6,innerDepth:.75,innerSize:.9,cilia:18,ciliaLen:.26,swallowCycles:3,innerSpin:-2,nod:.04,glow:1.1}, g:{zoom:1.6,elev:.45}, bg:'black'},
  ],
  lissajous:[
    {n:'Spirograph', p:{mode:1,ring:9,wheel:4,pen:.9,size:.48,stretch:1,phaseCycles:1,spin:1,colSpan:1,lineW:.004,glow:.25,detail:12}, pal:['#ff006e','#fb5607','#ffbe0b','#3a86ff','#8338ec']},
    {n:'Harmonograph', p:{mode:2,a:2,b:3,decay:.55,detune:.012,swings:18,size:.5,stretch:1,phaseCycles:1,lineW:.003,glow:.15,colSpan:1.2,detail:22}, pal:['#f4f1ea','#9ad1d4','#3e7cb1'], bg:'ink'},
    {n:'Rose', p:{mode:3,a:5,b:3,size:.5,stretch:1,phaseCycles:0,spin:1,lineW:.005,glow:.4,colSpan:.8,flow:2,detail:12}, pal:'vapor'},
    {n:'Comet trail', p:{mode:0,a:5,b:4,phaseCycles:0,stretch:1,size:.48,trail:.22,trailCycles:2,taper:1,lineW:.014,glow:.8,glowSize:.06,colSpan:1,detail:16}, pal:'neon', bg:'clear'},
    {n:'Echo rings', p:{mode:1,ring:5,wheel:2,pen:1.2,size:.5,repeats:6,repPhase:.04,repScale:.12,repRot:.3,colStep:.16,colSpan:0,lineW:.004,glow:.2,spin:-1,phaseCycles:0,detail:10}, pal:['#00f5d4','#00bbf9','#9b5de5','#f15bb5','#fee440'], bg:'deep'},
  ],
  julia:[
    {n:'Cardioid edge', p:{path:1,edge:1.01,iters:180,density:.025}, pal:['#1a0630','#ff006e','#ffbe0b','#fff3b0']},
    {n:'Bulb rim', p:{path:2,edge:1.03,colourBy:3,trapR:.4,trapScale:1.5,iters:160}, pal:'vapor'},
    {n:'Point trap', p:{path:1,edge:.995,colourBy:1,trapScale:1.4,iters:120,insideDark:.4}, pal:['#03071e','#3a86ff','#8338ec','#ff006e','#ffbe0b']},
    {n:'Line trap', p:{path:0,radius:.7,colourBy:2,trapScale:2,spin:1,iters:120}, pal:'neon'},
    {n:'Mandelbrot dive', p:{mode:1,depth:3,iters:300,aa:1,zoom:.8,density:.02}, pal:['#000814','#003566','#ffc300','#ffd60a','#ffffff']},
  ],
  voronoi:[
    {n:'Blue cobbles', p:{style:5,scale:5,jitter:.8,move:.06,borderW:.08,borderPos:0,borderDark:.35,colSpan:.75,offset:.2,round:.14,inkW:.018,rimW:.07,strokes:2,pits:2,tones:1,shine:.7}, pal:['#0b1640','#1d47c8','#3a78ff','#6aa6ff','#a8d0ff']},
    {n:'Mossy stones', p:{style:5,scale:6,jitter:.9,move:.05,borderW:.06,borderPos:0,borderDark:.2,colSpan:.8,offset:.18,round:.18,inkW:.016,rimW:.06,strokes:1,pits:3,tones:1,shine:.4,wobble:.25,wobbleCycles:1}, pal:['#1c2e17','#55743a','#86a35c','#9a9c8f','#6e7166','#b4c48e']},
    {n:'Neon web', p:{style:1,scale:7,borderW:.025,borderPos:.3,borderDark:0,glow:.8,move:.5}, pal:'neon', bg:'clear'},
    {n:'Lava rocks', p:{style:5,scale:4.5,jitter:.9,move:.08,borderW:.1,borderPos:.75,borderDark:0,colSpan:.4,offset:0,round:.16,inkW:.022,rimW:.06,strokes:2,pits:2,tones:1,shine:.35,wobble:.35,wobbleCycles:1,glow:.7}, pal:['#1e1414','#3a2220','#56302a','#ff4d12','#ffb21e']},
    {n:'Cell bloom', p:{style:2,colourBy:1,metric:1,scale:3,move:.8,path:1,moveCycles:2,spin:1,borderW:.02,colSpan:.6}, pal:'retro', bg:'black'},
  ],
  metaballs:[
    {n:'Mercury', p:{style:1,bump:2,spec:1.4,rim:.6,colStep:0,offset:.55,glow:0,count:7,size:.2}, pal:['#1b1b1f','#6b6f7a','#c9ccd4','#f5f6f8'], bg:'black'},
    {n:'Flat blobs', p:{style:0,count:14,size:.085,colStep:.07,maxFreq:2,glow:0}, pal:['#ff8fab','#ffc2d1','#a2d2ff','#bde0fe','#cdb4db'], bg:'white'},
    {n:'Outlines', p:{style:2,lineW:.008,count:12,size:.1,glow:.6,maxFreq:2}, pal:'neon', bg:'clear'},
    {n:'Topography', p:{style:3,bandGap:.3,count:8,size:.18,lineW:.006,glow:0,colStep:.12}, pal:['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51'], bg:'ink'},
    {n:'Plasma glow', p:{style:4,count:14,size:.07,glow:.7,maxFreq:3,colStep:.06,spin:1}, pal:'vapor', bg:'black'},
  ],
  fractal:[
    {n:'Mandelbox drift', p:{mode:1,mbScale:3,mbMinR:.5,iters:12,size:.9,cell:2.4,tunnel:.2,trapScale:2.5,rotA:0,rotB:0,morph:.15,glow:.4,fog:.15}, pal:['#03045e','#0077b6','#00b4d8','#90e0ef','#caf0f8'], bg:'black'},
    {n:'Sierpinski halls', p:{foldType:1,scale:2,offX:1,offY:1,offZ:1,rotA:.1,rotB:.05,iters:9,endSize:.8,colourBy:1,trapScale:.9,speed:3,ao:.35,spec:.8}, pal:['#5c6b8a','#b8c4dc','#f8f9fb','#ef233c','#ffb703'], bg:'ink'},
    {n:'Mirror temple', p:{foldType:2,folds:6,scale:2.2,rotA:.5,rotB:.2,offX:1.2,offY:.8,offZ:1,tunnel:.5,roll:1,colourBy:2,trapScale:.8}, pal:'retro', bg:'deep'},
    {n:'Neon wireframe', p:{endShape:1,endSize:.35,glow:1.2,glowTight:16,spec:.2,rim:1,fog:.2,trapScale:1.5,speed:4,twist:1}, pal:'neon', bg:'clear'},
    {n:'Bone cathedral', p:{scale:2.4,offX:1.3,offY:1.1,offZ:.9,rotA:.2,rotB:.4,fog:.18,glow:0,ao:1,spec:.8,trapScale:.3,folds:4}, pal:['#3d2b1f','#a68a64','#e6d5b8','#fff8e7'], bg:'white'},
  ],
  droste:[
    {n:'Escher rings', p:{style:0,strands:2,ratio:3,bands:4,segs:16,lineW:.02,alt:.4}, pal:'retro'},
    {n:'Checker vortex', p:{style:1,strands:3,ratio:2.5,bands:4,segs:16,lineW:.01,bevel:.7,alt:.2,spin:1}, pal:['#111111','#f5f5f5','#e63946','#f5f5f5']},
    {n:'Infinite bloom', p:{style:2,strands:1,ratio:3.5,bands:2,segs:14,petalLen:1,petalWid:.9,lineW:.04,depthFade:.5}, pal:['#ff006e','#fb5607','#ffbe0b','#8338ec','#3a86ff']},
    {n:'Hex gallery', p:{style:3,sides:6,strands:2,ratio:2.6,frameW:.28,matW:.06,flip:1,zoomCycles:-1}, pal:'vapor'},
    {n:'Portal', p:{style:0,strands:0,ratio:2,bands:3,segs:24,lineW:.05,hole:.12,depthFade:.8,zoomCycles:2}, pal:'neon', bg:'clear'},
  ],
  fxDroste:[
    {n:'Double spiral', p:{strands:2, ratio:2.5}},
    {n:'Tunnel (no twist)', p:{strands:0, ratio:2, seam:.5, zoomCycles:2}},
    {n:'Reverse twist', p:{strands:1, flip:1, ratio:4, zoomCycles:-1}},
    {n:'Tight coil', p:{strands:4, ratio:1.8, size:.7, spin:1}},
    {n:'Off-centre', p:{strands:1, ratio:3, cx:.3, cy:-.3, size:1.2}},
  ],
  fxTrails:[
    {n:'Echo smear', p:{mode:1, length:.35, zoom:0}},
    {n:'Tunnel', p:{zoom:.9, length:1.6}},
    {n:'Spiral', p:{zoom:.35, spin:.9, length:1.3}},
    {n:'Rainbow trails', p:{hue:.5, length:1.3, zoom:.15}},
    {n:'Rising smoke', p:{mode:2, driftY:.35, zoom:.05, length:2.2}},
  ],
  fxDither:[
    {n:'Bayer 4×4', p:{mode:0, cell:4}},
    {n:'Blue-noise grain', p:{mode:2, cell:2, noiseCycles:12}, pal:['#14110f','#ffd6a5']},
    {n:'Handheld green', p:{mode:1, cell:4, levels:4, colourMode:1}, pal:['#0f380f','#306230','#8bac0f','#9bbc0f']},
    {n:'ASCII terminal', p:{mode:3, cell:14, colourMode:0}, pal:['#001a08','#39ff7a']},
    {n:'ASCII colour', p:{mode:3, cell:12, colourMode:2, contrast:1.3}},
  ],
  fxPoster:[
    {n:'Smooth gradient map', p:{levels:0}},
    {n:'Thermal', p:{levels:0, contrast:1.2}, pal:['#000004','#3b0f70','#8c2981','#de4968','#fe9f6d','#fcfdbf']},
    {n:'Screenprint', p:{levels:4, soft:.02, contrast:1.3}, pal:['#1d3557','#e63946','#f1faee','#a8dadc']},
    {n:'Posterize colours', p:{mode:1, levels:4}},
    {n:'Flowing bands', p:{levels:8, flow:1, soft:.15}, pal:'vapor'},
  ],
  fxEdge:[
    {n:'Lines only', p:{mode:1}, pal:['#ffffff','#05d9e8']},
    {n:'Ink drawing', p:{mode:2, width:1, threshold:.08, softness:.12}},
    {n:'Neon edges', p:{mode:3, glow:.8, keep:.1}, pal:'neon'},
    {n:'Thick toon', p:{mode:0, width:2.6, threshold:.2, softness:.05}},
    {n:'Glow outline', p:{mode:1, glow:1.2, width:1.5}, pal:'neon'},
  ],
  fxBoil:[
    {n:'Cut-out jitter', p:{mode:2, amount:.012, blockSize:.2, steps:16, hold:2}},
    {n:'Block jumps', p:{mode:0, amount:.02, blockSize:.1, steps:12}},
    {n:'Mosaic dissolve', p:{amount:.004, mosaic:.45, mosaicSize:.03, stale:.6}},
    {n:'Bottom smears', p:{amount:.004, smear:.6, smearEdge:0, smearLen:.35}},
    {n:'Camera shake', p:{amount:.002, rotate:.015, scale:.02, steps:24}},
  ],
  fxSlit:[
    {n:'Lenticular print', p:{mode:2, count:36, open:1, gap:0, lens:.85, ridge:.5, amount:.15, axis:1, waves:1, cycles:1}},
    {n:'Shutter blinds', p:{angle:1.571, mode:1, count:30, open:.55, amount:.03, waves:1, ridge:.4, gap:3, gapPos:0}, pal:['#1b1b2f','#e43f5a','#f9d342']},
    {n:'Portrait window', p:{mask:1, maskSize:.6, maskSoft:.2, mode:0, steps:12, amount:.08, count:60, open:.8, gap:2}},
    {n:'Paper strips', p:{count:24, open:.82, widthVar:.6, angle:.12, mode:0, steps:8, amount:.04, gap:2, soft:.05}},
    {n:'Interlace band', p:{count:120, open:.5, gap:0, mode:3, amount:.02, cycles:4, mask:3, maskSize:.55, maskSoft:.1}},
  ],
  fxGlitter:[
    {n:'Gold dust', p:{colour:3, where:2, threshold:.4, density:220, fill:.4, fleckSize:.6, sharp:16}},
    {n:'Rhinestone rows', p:{sparkle:1, layout:0, stoneSize:.03, spacing:1.5, star:1.6, colour:2, where:0, glintCycles:1, sharp:20}},
    {n:'Scattered stones', p:{sparkle:1, layout:1, stoneSize:.045, spacing:2.2, star:1.2, colour:1, colSpread:1, where:1}},
    {n:'Disco sparkle', p:{sparkle:2, colour:1, colSpread:1, density:120, stoneSize:.028, spacing:2.4, star:2, glintCycles:3, where:0}},
    {n:'Twinkle', p:{fill:.12, density:90, fleckSize:.9, sharp:30, glintCycles:4, colour:2, where:0, amount:1}},
  ],
  hyperbolic:[
    {n:'Fish school', p:{p:6,q:4,motif:3,motifSize:.9,colourBy:2,motion:1,lineW:.015,shade:.2,motifPos:.45}, pal:['#f4a261','#e9c46a','#2a9d8f','#264653','#e76f51']},
    {n:'Star disk', p:{p:5,q:4,motif:2,motifSize:.8,colourBy:1,depthStep:.12,motion:2,lineW:.02}, pal:'vapor', bg:'black'},
    {n:'Half-plane', p:{p:3,q:7,model:1,radius:.5,colourBy:0,lineW:.008,shade:.3}, pal:['#2b2d42','#8d99ae','#edf2f4','#ef233c'], bg:'white'},
    {n:'Band', p:{p:4,q:5,model:2,radius:.56,colourBy:0,triLines:1,lineW:.02,moveCycles:2}, pal:'retro', bg:'deep'},
    {n:'Triangle mosaic', p:{p:3,q:7,colourBy:1,depthStep:.06,lineW:.01,shade:.5,motion:1,rimFade:.3}, pal:'neon', bg:'clear'},
  ],
  iridescent:[
    {n:'Bubble cluster', p:{style:1,bubbles:7,bubbleSize:.22,thick:500,thickVar:300,rim:.8,spec:1}, bg:'clear'},
    {n:'Oil slick', p:{style:2,ior:1.5,thick:600,thickVar:500,scale:2.6,warp:1.5,oilCover:.5,bright:.9}, bg:'black'},
    {n:'Holo foil', p:{style:3,facets:14,crinkle:.7,thick:380,thickVar:120,lightSpin:1,spec:.6,bright:.9}, bg:'black'},
    {n:'Palette film', p:{style:0,colourMode:1,palSpan:1.5,thick:600,thickVar:450,warp:1.2,drain:.3,flowCycles:2}, pal:'vapor', bg:'black'},
    {n:'Foam', p:{style:1,bubbles:20,bubbleSize:.09,sizeVar:.8,orbit:.8,orbitCycles:2,thick:350,thickVar:250,rim:.5}, bg:'deep'},
  ],
  ferrofluid:[
    {n:'Hex dish', p:{lattice:1,rings:8,spikeH:.8,spikeW:.75,sharp:2.4,kick:.6,radius:.7}, g:{elev:.6,zoom:.75}},
    {n:'Urchin', p:{rings:16,spikeH:.6,spikeW:.5,sharp:2.2,spread:1,hVar:.1,spin:1,lobes:0,grow:0}},
    {n:'Gold studio', p:{reflect:.7,tint:.1,envBright:1.6,strips:4,envSpin:-1}, pal:['#2b1d0e','#7f5539','#e6b450','#fff1c1'], bg:'black'},
    {n:'Pulse', p:{kick:1,beats:8,kickDecay:9,grow:0,spikeH:.55,rings:12}, pal:'neon', bg:'black'},
    {n:'Floating', p:{floor:0,spread:.6,lobes:4,wobble:.2,growCycles:2}, bg:'clear'},
  ],
  molten:[
    {n:'Spiral chair', p:{form:1,holes:0,grooves:1,grooveN:6,grooveDepth:.025,gems:0,lobes:8,lobeAmt:.08,stainBy:1,turn:.6}},
    {n:'Flame bed', p:{form:2,lobeShape:1,lobes:7,lobeAmt:.24,holes:3,holeSize:.12,grooves:0,gems:5,turn:.45}, g:{zoom:.9}},
    {n:'Melting stool', p:{form:3,melt:.45,meltSwing:.4,grooves:2,grooveN:4,holes:1,holeSize:.18,gems:7,legW:.13,lobes:5,lobeAmt:.1}},
    {n:'Pillar', p:{form:4,surface:1,bump:.5,bumpScale:7,grooves:2,grooveN:4,gems:8,gemSize:.04,holes:1,holeSize:.22,lobes:10,lobeAmt:.1,turn:.25}},
    {n:'Throne', p:{form:5,lobeShape:1,lobes:9,lobeAmt:.18,holes:2,gems:10,gemSize:.045,stainBy:1,grooves:1,grooveN:7,turn:.4}, g:{zoom:.9}},
  ],
  liquidChrome:[
    {n:'Chrome sheet', p:{mode:1,rippleType:2,rippleScale:9,rippleAmp:.5,rippleCycles:2,viscosity:.25,depth:1.2,strips:2,bright:.9,horizon:.4}},
    {n:'Rising drops', p:{mode:2,count:5,size:.24,rippleType:0,rippleScale:16,rippleAmp:.3,rippleCycles:3,viscosity:.5,bright:.95}},
    {n:'Liquid gold', p:{count:9,size:.17,maxFreq:2,tint:.85,tintPos:.8333,skyPos:.8333,groundPos:.6667,sharp:.6,bright:1.2}},
    {n:'Oil slick', p:{mode:1,rippleType:1,rippleScale:7,rippleAmp:.9,rippleCycles:1,tint:.75,tintPos:0,flow:1,sharp:.5,strips:2,horizon:.45,bright:.8}, pal:'vapor'},
    {n:'Molten neon', p:{count:11,size:.13,sizeVar:.7,maxFreq:3,viscosity:.7,tint:.6,tintPos:.5,skyPos:.5,strips:5,envSpin:-1}, pal:'neon', bg:'clear'},
  ],
  cymatics:[
    {n:'Circle sand', p:{shape:1,m1:2,n1:3,m2:4,n2:3,scatter:.1,width:.018}},
    {n:'Neon nodes', p:{style:1,morph:1,steps:4,stepN:1,glow:1.2,width:.012,colSpan:.8}, pal:'neon', bg:'black'},
    {n:'Vibrating membrane', p:{style:2,shape:1,m1:3,n1:2,m2:5,n2:2,vib:4,bump:1.4,glow:.6,colSpan:.8}, pal:'vapor', bg:'deep'},
    {n:'Ring walk', p:{style:1,shape:1,morph:1,steps:5,stepM:1,stepN:0,m1:0,n1:3,glow:1,width:.01,colSpan:1}, pal:'retro', bg:'clear'},
    {n:'Fine sand', p:{m1:7,n1:9,m2:8,n2:11,grain:.005,width:.012,grainSize:.6,scatter:.06,sign:-1}, pal:['#fefae0','#e9c46a','#f4a261','#e76f51']},
  ],
  opArt:[
    {n:'Vega sphere', p:{mode:1,freq:18,amp:0,bulge:.75,bulgeR:.8,shade:.35,tint:.15,colourMode:0,colours:2,colSpan:.5}, pal:['#1d3557','#e63946','#f1faee','#457b9d']},
    {n:'Shifting squares', p:{mode:2,ringShape:0,freq:46,widthWave:.75,waveK:2,waveCycles:1,scroll:1}},
    {n:'Dot wave', p:{mode:3,freq:26,amp:0,dotSize:.3,dotSwing:.2,waveK:2,radial:.85,colourMode:2,colours:3,colSpan:.8}, pal:'neon', bg:'black'},
    {n:'Cataract', p:{mode:0,freq:30,amp:1.4,waveK:2.5,ampGrow:.8,colourMode:0,colours:3,colSpan:.75}, pal:['#d1495b','#edae49','#00798c','#30638e']},
    {n:'Pinched rings', p:{mode:2,ringShape:2,freq:22,widthWave:.5,waveK:1.5,bulge:-.7,bulgeR:.9,orbit:.35,orbitCycles:1,shade:0,colourMode:3,colours:2,colSpan:0}, pal:'acid', bg:'clear'},
  ],
  gyroid:[
    {n:'Schwarz P halls', p:{shapeA:1,thick:.12,cell:2.4,seamFreq:1,seams:.6,sunAz:-.4,sun:1.5,lamp:.7,shafts:1.3,colSpan:1.2,offset:.4}, pal:'ice', bg:'ink'},
    {n:'Diamond crypt', p:{shapeA:2,walls:1,thick:-.25,cell:2.2,shafts:1.2,seams:.9,seamPos:.6,lamp:.5,fog:.14}, pal:'ember', bg:'black'},
    {n:'Breathing morph', p:{shapeA:0,shapeB:1,morph:1,morphCycles:1,shading:1,film:1.6,seams:.5,shafts:.5}, pal:'vapor', bg:'deep'},
    {n:'Iridescent chapel', p:{shading:1,film:2,thick:.08,seams:1.2,seamW:.008,seamFreq:3,pulseCycles:4,shafts:.6,sun:.9}, pal:'neon', bg:'black'},
    {n:'Glass lattice', p:{shapeA:2,thick:.06,cell:1.6,speed:2,fog:.32,far:9,seams:1.4,seamPos:.3,shafts:.3,shadow:.4,colSpan:1}, pal:'acid', bg:'clear'},
  ],
  jellyfish:[
    {n:'Sea nettles', p:{count:3,bellH:1,tentacles:24,tentLen:6,tentW:.012,arms:4,armLen:3,armW:.07,frill:.8,canals:16,gonads:0,sway:.25}, pal:'ember', bg:'black'},
    {n:'Swarm', p:{count:7,size:.24,sizeVar:.5,spread:2,depthSpread:3,tentLen:2.5,pulseCycles:6,snow:.8}, pal:'ice', bg:'ink'},
    {n:"Lion's mane", p:{count:1,size:.62,bellH:.55,tentacles:32,tentLen:5,tentW:.01,arms:6,armLen:2,frill:1,sway:.45,drift:.15,canals:24,canalGlow:.6}, pal:'blood', bg:'black'},
    {n:'Neon bloom', p:{count:4,canals:16,canalGlow:1.6,glow:1.1,shimmer:.9,shimmerCycles:8,edge:90,orbit:1,colSpan:.25}, pal:'neon', bg:'black'},
    {n:'Ghost drift', p:{count:3,body:.1,glow:1.6,snow:0,fog:.1,colSpan:.2}, pal:'vapor', bg:'clear'},
  ],
  marbling:[
    {n:'Feathered nonpareil', p:{base:2,band:.1,drip:1,colours:5,rake:.7,rakeSpace:.55,rakeReach:.04,comb:.05,combSpace:.11,combReach:.008,swirl:0,pump:.5,veins:.2,breathe:0}, pal:['#14213d','#fca311','#e5e5e5','#9a031e','#2a9d8f'], bg:'white'},
    {n:'Suminagashi rings', p:{base:1,band:.075,drip:1,colours:2,lateDrops:2,lateR:.4,breathe:.06,swirl:1.6,swirls:1,swirlR:.8,wave:.04,waveFreq:1.5,veins:0,paper:.8}, pal:['#1b1f3b','#ece6d8'], bg:'white'},
    {n:'Chevron comb', p:{base:2,band:.07,colours:4,wave:.3,waveFreq:3,waveShape:1,waveCycles:1,comb:.06,combSpace:.15,combReach:.015,swirl:0,pump:0,veins:.3}, pal:'ember', bg:'ink'},
    {n:'Bouquet swirl', p:{drops:44,dropSize:.2,spread:1.2,rake:.6,rakeSpace:.4,rakeReach:.05,wave:.12,waveFreq:2.5,swirl:4.5,swirls:3,swirlR:.45,swirlSpread:.6,pump:.6,veins:-.4,veinW:.8,paper:.2}, pal:'neon', bg:'black'},
    {n:'Floating inks', p:{drops:9,dropSize:.34,spread:1,lateDrops:2,lateR:.3,band:.06,swirl:2,swirls:1,swirlR:.9,breathe:.2,breatheCycles:2,veins:.6,paper:0}, pal:'vapor', bg:'clear'},
  ],
  prism:[
    {n:'Rainbow fan', p:{backdrop:4,beam:2.2,beamW:.09,haze:1.1,rock:.2,rockCycles:1,studio:1.2,disp:.16,size:.6}, bg:'black'},
    {n:'Brilliant gems', p:{yaw:0,rock:0,spinY:1,shape:3,count:3,size:.9,spread:1.05,ior:2.42,disp:.26,tilt:.6,bounces:7,backdrop:4,studio:2.4,beam:0,camY:.6}, bg:'black'},
    {n:'Crystal cluster', p:{yaw:0,rock:0,shape:4,count:5,size:.5,length:2,spread:1.6,tilt:.3,spinZ:1,spinY:-1,backdrop:1,period:.25,spectrum:.5,beam:0,orbit:1}, pal:'neon', bg:'black'},
    {n:'Glass cubes', p:{yaw:0,rock:0,shape:1,count:4,mixShapes:1,size:.7,spread:1.5,tilt:.6,spinY:1,spinZ:1,ior:1.6,disp:.14,backdrop:2,period:.2,lineW:.01,beam:0,studio:.6}, pal:'ice', bg:'white'},
    {n:'Floating shards', p:{yaw:0,rock:0,shape:4,mixShapes:1,count:3,size:.75,spread:1.3,tilt:.4,spinY:1,backdrop:4,beam:0,studio:2.6,disp:.26,bounces:7}, bg:'clear'},
  ],
  strobe:[
    {n:'Gate', p:{mode:1, flashes:16, duty:.25, colourMode:1}},
    {n:'Colour cycle', p:{mode:2, flashes:8, colours:4, duty:1}, pal:'neon'},
    {n:'White-hot hits', p:{mode:3, flashes:4, decay:4, colourMode:1, colPos:.1, falloff:.3}, pal:'ember'},
    {n:'Split chase', p:{mode:4, split:2, flashes:16, duty:.5, colourMode:2, accentEvery:4, accent:.4}, pal:'acid'},
    {n:'Strobe overlay', p:{mode:0, flashes:8, decay:8, falloff:.6, swing:.15, intensity:.8}, bg:'clear'},
  ],
  particles:[
    {n:'Bokeh lights', p:{mode:1, density:5, layers:3, fill:.55, sizeMin:.05, sizeMax:.13, fallY:0, driftX:1, blur:.8, focus:.1, rim:.5, colourBy:0, twinkle:.15, sway:.2}, pal:'ember', bg:'deep'},
    {n:'Snowfall', p:{mode:2, density:16, layers:4, sizeMin:.003, sizeMax:.012, fallY:-2, sway:.5, swayCycles:2, colourBy:2, twinkle:0, glow:.3}, bg:'ink'},
    {n:'Rising sparks', p:{mode:3, density:20, layers:3, sizeMin:.002, sizeMax:.007, fallY:3, life:.85, twinkle:.6, twinkleCycles:12, glow:.9, streak:.5, colourBy:0, sway:.25}, pal:'ember', bg:'black'},
    {n:'Hexagon bokeh', p:{mode:1, density:4.5, layers:3, fill:.5, sizeMin:.07, sizeMax:.17, blades:2, blur:.5, rim:.7, fallY:-1, driftX:0, colourBy:0}, pal:'neon', bg:'black'},
    {n:'Dust motes', p:{mode:2, density:24, layers:4, sizeMin:.002, sizeMax:.006, fallY:-1, driftX:1, sway:.4, twinkle:.5, twinkleCycles:6, glow:.4, colourBy:2}, bg:'clear'},
  ],
  texture:[
    {n:'Super 8', p:{grain:.55, grainSize:2.2, grainColour:.4, grainSteps:72, scratches:.6, leaks:.4, leakCount:3, vignette:.6, vigRound:.3, flicker:.35}},
    {n:'CRT', p:{grain:.15, scratches:0, leaks:0, vignette:.3, scanlines:.7, lines:320, mask:.6, maskType:1, roll:.35}},
    {n:'Light leaks', p:{neutral:1, grain:0, scratches:0, leaks:.9, leakCount:3, leakSize:1, leakSpread:.5, vignette:0}},
    {n:'Halftone print', p:{grain:.15, scratches:0, leaks:0, vignette:.2, halftone:.8, dotScale:7, dotSize:.55}},
    {n:'Vignette only', p:{neutral:2, grain:.1, scratches:0, leaks:0, vignette:.75, vigSize:.95}},
  ],
  glyphs:[
    {n:'Eyeball swarm', p:{symbols:1, symSet:5, symDensity:34, symFill:.7, symSize:.8, symJitter:.6, panels:0, eyes:0}, bg:'clear'},
    {n:'Circuit wall', p:{symbols:0, panelShape:3, pixel:.006, panelSteps:8, eyes:0}},
    {n:'Sunburst', p:{symbols:0, panels:0, eyes:1, eyeCentre:2, eyeSize:.42, rays:72, rayLen:1.2, boil:.15}, pal:['#c9a227','#f2d16b','#8a6a12','#e8c547'], bg:'clear'},
    // circuit chips (#147) took the old Circuit crosses and Radiant eyes slots (no starter used them)
    {n:'Chip wall', p:{panelShape:4, panels:12, panelSize:.3, pixel:.006, panelSteps:8, symbols:.35, symSet:2, symDensity:30, eyes:0}},
    {n:'Chip spine', p:{panelShape:4, placement:1, panels:9, panelSize:.36, pixel:.0055, panelSteps:12, symbols:0, eyes:0, boil:.15}, bg:'clear'},
  ],
  beadCoils:[
    {n:'Eyelet loops', p:{path:1, style:1, coils:2, beads:96, beadSize:.034, tight:1.1, loopSize:.3, hole:.55, tube:.3, bands:2, crawl:3}, bg:'clear'},
    {n:'Spiral galaxy', p:{path:2, coils:5, beads:72, beadSize:.03, tight:1.5, amp:.45, taper:.3, spin:1, crawl:3, tube:0, sizeVar:.4}},
    {n:'Chain links', p:{style:3, coils:2, beads:72, beadSize:.045, bands:2, bandStep:.06, shine:.75, tube:0, colMode:1, sizeVar:0}, pal:['#c9a227','#f2d16b','#8a6a12','#e8c547']},
    {n:'Boiling worms', p:{path:3, coils:5, beads:48, beadSize:.05, tube:1.2, sizeVar:.5, boil:.6, boilSteps:12, colMode:2}, bg:'clear'},
    {n:'Neon thread', p:{style:2, coils:4, beads:80, beadSize:.032, outline:0, shine:.2, tube:.3, bands:4, bandStep:.2}, pal:'neon', bg:'black'},
  ],
  portal:[
    {n:'Pastel cloister', p:{archShape:1, shapeK:.35, arches:6, depth:.82, shade:-.5, border:.03, inlay:.03, checker:.02, stairs:0, frameW:.7, echo:2, echoGap:.025, lineW:.004, ink:.6,
      framePos:0, inlayPos:.8333, inlay2Pos:.1667, panelPos:.5, columnPos:.8333}, pal:['#ffc4d6','#a9d8ff','#c9f5c6','#fff0a8','#dccbff','#ffffff'], bg:'sky'},
    {n:'Neon gate', p:{arches:7, depth:.84, shade:.2, lineTint:1, linePos:0, lineW:.007, echo:4, echoGap:.028, framePos:.1667, inlayPos:.3333, inlay2Pos:.1667,
      panelPos:.1667, columnPos:.1667, stairPos:.1667}, pal:['#ff2d95','#0a0a12','#20e3b2','#ffb000','#2f6bff','#b84dff'], bg:'black'},
    {n:'Horseshoe court', p:{archShape:2, shapeK:.6, arches:3, depth:.74, border:.07, inlay:.07, checker:.018, echo:1, panelPos:.1667, inlay2Pos:.1667},
      pal:['#c2562e','#1d5c63','#f1e3c6','#e0a526','#7d2e1c','#24324a'], bg:'warm'},
    {n:'Gothic nave', p:{archShape:1, shapeK:.8, arches:8, depth:.86, vanish:.25, spring:.1, archW:.42, column:.7, capital:.8, shade:.7, stairs:8, stairTop:.8, panels:0, lineW:.004},
      pal:['#8d8a85','#2b2a29','#d8d3c8','#b5a37a','#5d5a55','#3a4a6b'], bg:'deep'},
    {n:'Open doorway', p:{arches:3, floor:0, breathe:.15}, bg:'clear'},
  ],
  arcadeConsole:[
    {n:'Health and mana', p:{well:0, meters:2, segments:0, meterH:.05, meterVar:.8, twist:3, arms:2}, pal:['#d61f2c','#2456e8','#2bd96b','#f2c14e','#c9a14a','#120d14']},
    {n:'Green grid well', p:{well:.26, cells:10, gridScroll:3, meters:1, segments:8, meterH:.04, orbSize:.62, curls:0, sideStep:.1667, gridPos:0},
      pal:['#1aff7a','#0fd1c9','#b6ff3b','#36f0ff','#9fe8b8','#06110b']},
    {n:'Four orbs', p:{orbs:2, orbSize:.56, orbX:.84, well:0, meters:0, orbStep:.3333, swirl:.8, arms:4, twist:-6, turns:-1},
      pal:['#ff3b6b','#ffb000','#20e3b2','#8a4dff','#e8d9a8','#140f1e']},
    {n:'Top bar', p:{place:1, height:.44, orbSize:.7, orbX:.86, meters:3, meterH:.026, segments:16, well:.16, cells:6, panel:.85}, bg:'clear'},
    {n:'Clear console', p:{meterVar:0}, bg:'clear'},
  ],
  flora:[
    {n:'Pink fronds', p:{kind:1, count:5, spread:.2, arc:.4, size:.5, bend:.9, leaves:16, sway:.5}, pal:['#4a1d3f','#ff7eb6','#ffd1e6','#7a2a5c','#fff4f8','#1a0c16']},
    {n:'Blue thistle', p:{kind:2, count:4, place:1, spread:.85, lean:.35, size:.72, sizeVar:.35, spikes:15}, pal:['#1f4d3a','#3a6bff','#a9c4ff','#0d2a6b','#e8f0ff','#07101f']},
    {n:'Mixed garden', p:{kind:3, count:7, place:1, spread:.9, lean:.2, size:.6, sizeVar:.4, plantStep:.1667}, pal:['#c2185b','#ff7eb6','#f2e6c9','#2f8f86','#5fbf55','#3a6bff'], bg:'clear'},
    {n:'Hanging fronds', p:{kind:1, count:5, place:2, spread:.85, lean:.25, size:.7, sizeVar:.4, bend:.35, leaves:18, leafLen:.22, sway:.55}, pal:['#2b5d34','#5fbf55','#c8f08a','#1e3b22','#eef7d8','#0a140c'], bg:'clear'},
    {n:'Coral ring', p:{count:10, arc:1, spread:.16, size:.3, depth:5, branchAngle:.42, thick:.045, swayVar:1, plantStep:.1667}, pal:['#e2332b','#ff8a5c','#ffb3a1','#2f8f86','#f2e6c9','#c2185b'], bg:'clear'},
  ],
  cutout:[
    {n:'Gentle bob', p:{bob:.03, breathe:.012, breatheCycles:2}, bg:'clear'},
    {n:'Hanging sway', p:{y:.5, size:.6, pivot:1, sway:.18, shadow:.35}, bg:'clear'},
    {n:'Urn pair', p:{mirror:1, gap:.62, y:-.55, size:.42, tint:.55, tintPos:.3333, shadow:.6}, bg:'clear'},
    {n:'Palette tint', p:{tint:.8, tintPos:0, flow:1, breathe:.03}},
    {n:'Spinning badge', p:{y:0, size:.5, spin:1, shadow:.4, shadowSoft:.6}, bg:'clear'},
  ],
  dripCurtain:[
    {n:'Neon drizzle', p:{runs:.7, perCol:3, speed:2, speedVar:2, runLen:.6, runW:.22, glow:1.2, glowW:.028, stain:.5, patches:0, shimmer:.4}, pal:['#0a0620','#1b1b6b','#0c3b4a','#ff2fd0','#3bf7ff','#f9ff4a']},
    {n:'Wood-grain corners', p:{patches:4, patchSize:.62, patchSoft:.25, runs:.3, band:.04, wave:.16, waveFreq:2.5, warp:.22, grainLinePos:0}, pal:['#1d1a3a','#2c5f5a','#4d6b33','#ff6fae','#ffcf4a','#d9b98a']},
    {n:'Pale wash', p:{texture:.3, runs:.4, glow:.35, stain:.2, patches:3, grainPlace:2, patchSize:.45, grainLinePos:.8333, grainPos:.3333}, pal:['#e8e2d0','#cfd9d4','#d8d0e6','#ff8fb8','#f2c94c','#6b6f8a']},
    {n:'Grain halo', p:{patches:6, grainPlace:1, patchRing:.75, patchSize:.42, grainRing:1, band:.035, waveFreq:3, runs:.35, focusY:.1}, pal:['#1a1446','#0f5e6b','#3f6b2a','#ff4fa3','#ffd23f','#efe2c4']},
    {n:'Clear drips', p:{cover:0, patches:0, runs:.7, perCol:2, speed:1, speedVar:2, glow:1.2, stain:0, runLen:.55}, bg:'clear'},
  ],
  ribbons:[
    {n:'Blue streamer', p:{path:2, size:.7, stretch:1.2, width:.1, twists:4, wave:.04, waves:5, sheen:.9, backDark:.35}, pal:['#1f4fff','#0d1f66','#7fb2ff','#ffffff','#ff4fa3','#0a0f2e'], bg:'clear'},
    {n:'Twin ribbons', p:{path:1, ribbons:2, spread:1.5708, sizeStep:-.12, width:.1, twists:2, roll:-1, ribbonStep:.3333}, pal:['#d4202f','#5a0b14','#f2c94c','#fff1c2','#1d3fbf','#0b1440']},
    {n:'Satin loop', p:{width:.2, pinch:.15, twists:2, squash:.38, gloss:.7, sheen:.4, backDark:.3, wave:.03, lineW:0}, pal:['#e85a8c','#8a2347','#ffd6e5','#fff4f8','#c2185b','#3a0d1f'], bg:'clear'},
    {n:'Triple streamers', p:{ribbons:3, width:.07, size:.7, sizeStep:-.15, wave:.045, waves:4, roll:2, twists:4, spread:1.0472, ribbonStep:.1667, sheenPos:.8333}, pal:['#ff4fa3','#ffd23f','#3fd0ff','#7b2cff','#2bd96b','#ffffff'], bg:'clear'},
    {n:'Twisting eight', p:{path:1, size:.6, stretch:1.45, width:.16, twists:5, roll:-1, wave:.02, gloss:.9}, pal:['#2bd96b','#0b3d22','#c6ff7a','#e8fff0','#0fd1c9','#06110b']},
  ],
  drops:[
    {n:'Seed swirl', p:{mode:1, size:.035, stretch:1.6, seeds:28, arms:2, turns:1.4, slide:3, dropStep:0, gloss:.5, shade:.55}, pal:['#3b2416','#5a3a1e','#1a120c','#c9a46a','#f3e6c8','#0e0906'], bg:'warm'},
    {n:'Blood splatter', p:{mode:2, bursts:3, droplets:16, reach:.42, splash:.6, size:.04, stretch:1.6, hold:.7, dropStep:0, gloss:.8}, pal:['#b3001b','#7a0012','#e0303f','#ff6f7d','#3a0008','#ffd0d4'], bg:'white'},
    {n:'Beat bursts', p:{mode:2, onBeat:1, beats:4, bursts:4, droplets:12, reach:.35, splash:.45, pop:14, hold:.35, spread:.6, dropStep:.1667, size:.035}, pal:['#ff2fd0','#3bf7ff','#f9ff4a','#7b2cff','#2bd96b','#ffffff'], bg:'clear'},
    {n:'Ink rain', p:{rows:3, rowGap:.55, cols:18, size:.03, stretch:1.8, falls:2, swell:.6, dropStep:.1667, colJitter:.5}, pal:['#1d2b6b','#2f4fbf','#5c7fff','#a9bcff','#0b1033','#e8eeff'], bg:'white'},
    {n:'Gold seed spiral', p:{mode:1, arms:3, seeds:20, turns:.9, inner:.18, outer:.95, taper:.25, slide:-2, spin:1, wobble:.05, size:.04, dropStep:.1667, gloss:1}, pal:['#ffd23f','#ff9f1c','#ffe9a8','#c77d0a','#fff6d6','#7a4a00'], bg:'clear'},
  ],
  gems:[
    {n:'Emerald cluster', p:{shape:0, count:9, place:1, ring:.42, size:.16, facets:8, elong:2.2, tiltX:.5, glow:.2}, pal:['#1fbf6a','#0b4d2c','#9dffc8','#ffd23f','#eafff2','#06140c']},
    {n:'Dark icosahedron', p:{count:0, poly:1, polyPos:0, edgePos:.5, polySize:.45, polyLift:0, polyGlow:1.6, glowW:.02, polyDark:.9}, pal:['#0b0b12','#1a1a2a','#ff4fa3','#3bf7ff','#ffd23f','#000000'], bg:'clear'},
    {n:'Crystal rain', p:{place:3, count:12, shape:1, size:.1, glowPos:.8333, sizeVar:.5, turns:2, lean:.25, crystalStep:.1667, glow:.4, bob:0}, pal:['#2fd8ff','#ff4fa3','#ffd23f','#7b2cff','#2bd96b','#ffffff'], bg:'clear'},
    {n:'Dodecahedron crown', p:{poly:2, polySize:.24, polyLift:.5, polyTurns:-1, tumble:1, count:6, place:1, ring:.45, shape:0, size:.12, glow:.5, glowPos:.5, edgePos:.6667}, pal:['#7b2cff','#2a0b5a','#e0c3ff','#ffd23f','#fff3c4','#0c0420']},
    {n:'Shard halo', p:{shape:2, place:1, count:12, ring:.7, facets:5, tiltX:.6, bob:.03, bobCycles:2, glow:.35, crystalStep:.1667, size:.11}, pal:['#ff4fa3','#3fd0ff','#ffd6e5','#7b2cff','#ffffff','#1a0b2e'], bg:'clear'},
  ],
  mask:[
    {n:'Sleepy lids', p:{lids:.55, blinks:1, blinkDur:.08, gaze:.15, lashLen:.1, lidFold:.8, smile:-.1, d3Type:3, d3Mirror:0, d3X:.34, d3Y:-.06, d3Pos:.3333, d2Type:2, d2Pos:.6667, part:.3, teeth:.5, lowerLip:1.2, smile:-.05}, pal:['#e8d9f2','#3a2a4a','#7b2cff','#c9a7e8','#ff6f91','#fff6fb']},
    {n:'Horned crest', p:{crest:1, crestCurl:1.6, crestLen:.65, rings:10, crestW:.09, slant:.2, lidFold:.7, d1Type:1, d4Type:5, d4Y:.47, d4Size:.11, d4Pos:.3333, d2Type:4, d2Mirror:0, d2X:-.28, d2Y:-.36, d2Size:.06, d2Pos:.1667, smirk:.6, lipLine:.004, upperLip:.8, lowerLip:1.3, bow:.9}, pal:['#f2d7c0','#1a0f14','#2bd96b','#3a1c2a','#b3001b','#fff4e6']},
    {n:'Mask only', p:{plateShape:1, pout:0, brow:0, lidFold:0, platePos:.5, eyeW:.2, slant:.18, d4Type:7, d4Y:.13, d4Size:.055, d4Pos:.3333}, pal:['#111111','#000000','#ffd23f','#d4202f','#c8102e','#f6f1e6'], bg:'clear'},
    {n:'Antler crown', p:{crest:2, crestLen:.7, crestCurl:1, crestW:.09, tines:3, crestY:.6, crestSep:.22, d1Type:1, d1Pos:.5, d2Type:6, d2X:.4, d2Y:-.18, d2Size:.13, d2Rot:.15, d2Pos:.5, talk:.6, talks:3, teeth:.7, lipStep:-.3333}, pal:['#cfe3d0','#14261c','#0fd1c9','#355e2b','#ff4fa3','#f4fbf2'], bg:'clear'},
    {n:'Floating eyes', p:{plate:0, pout:0, lidFold:0, eyeSep:.34, gaze:.6, gazeCx:2, gazeCy:1, irisR:.95, lashes:9, lashLen:.16, brow:.01, d3Type:3, d3Y:-.1, d3X:.34}, bg:'clear'},
  ],
  inkPaint:[
    {n:'Ink nest', p:{swashes:0, strands:8, segs:7, segLen:.09, curl:1.6, branch:.75, hooks:.8, loops:.1, inkW:.002, spread:.45}, bg:'white'},
    {n:'Wet wash', p:{swashes:9, swashLen:.9, swashW:.22, swashBend:1.2, rough:.7, bristles:.3, paintAlpha:.4, strands:0, paintCols:5, paintStep:.1667}, pal:['#ff9fb2','#ffd29c','#9fd8ff','#c7b3ff','#9ff0c8','#2a2a2a'], bg:'clear'},
    {n:'Hooks & loops', p:{swashes:2, strands:6, segs:4, segLen:.16, curl:.8, loops:.55, hooks:1, branch:.2, inkW:.004, arrange:7, inkPos:.6667, inkCols:2}, bg:'clear'},
    {n:'Drawn on', p:{draws:1, boil:.1, swashes:4, strands:5, arrange:3}, bg:'clear'},
    {n:'Boiling marks', p:{boil:.9, boilSteps:24, swashes:7, strands:6, rough:.8, branch:.5, inkPos:.8333, inkCols:1, arrange:11}, pal:['#ff3d7f','#ffd23f','#111111','#3bf7ff','#7b2cff','#ffffff'], bg:'black'},
  ],
  carvedRelief:[
    {n:'Flame frame', p:{outline:3, features:9, featLen:.6, featW:.16, window:2, inset:.48, windowY:-.05, grooves:2, surface:3, surfAmt:.6, gems:0, wall:0, halo:0, shadow:.4},
      pal:['#ffe066','#f25f1c','#7b2cbf','#14213d','#3a0ca3','#ffba08'], bg:'clear'},
    {n:'Cloud frame', p:{outline:1, features:14, featLen:.5, featW:.26, window:3, inset:.42, grooves:4, grooveGap:.035, surface:0, shine:.75, gems:0, wall:0, halo:0},
      pal:['#ffffff','#a0c4ff','#ffadad','#5e60ce','#ff7aa2','#fdffb6'], bg:'clear'},
    {n:'Sunburst', p:{outline:4, features:24, featLen:.6, featW:.14, mirror:0, window:3, inset:.45, windowY:0, grooves:2, surface:2, surfAmt:.5, gems:8, gemRing:.7, gemSize:.04, wall:0, halo:0, sweep:1},
      pal:['#f2d16b','#c9a227','#e63946','#1d3557','#8a6a12','#fff3b0'], bg:'black'},
    {n:'Bone knobs', p:{outline:5, features:8, featLen:.5, featW:.22, window:4, inset:.5, grooves:1, surface:1, surfAmt:.6, gems:4, gemRing:.3, wall:0, halo:0, grain:.15},
      pal:['#f1e9da','#cdb79e','#9b2226','#264653','#6b705c','#e9d8a6'], bg:'clear'},
    {n:'Fur blob', p:{outline:0, wobble:.25, wobbleScale:1.4, window:1, inset:.4, bevelW:.3, grooves:0, surface:4, surfAmt:.8, surfScale:30, shine:.1, gems:0, melt:0, recarve:12, wall:0, halo:0},
      pal:['#ff5ab4','#ff9de0','#40e0d0','#1e2a78','#ff4d00','#ffffff'], bg:'white'},
  ],
  fxKaleido:[
    {n:'Mandala 12', p:{segments:12, spin:1, drift:.06, scale:.8, srcY:.3}},
    {n:'Spiral twist', p:{segments:8, twist:1.6, spin:-1, drift:.1}},
    {n:'Mirror pair', p:{mode:1, drift:.2}},
    {n:'Four-way tiles', p:{mode:3, scale:.7, drift:.3, driftCycles:2}},
    {n:'Off-centre', p:{segments:5, cx:.35, cy:-.25, spin:1, scale:1.6}},
  ],
  fxPixel:[
    {n:'LED wall', p:{cell:.018, shape:3, gap:.2, glow:.6}},
    {n:'Dot screen', p:{cell:.022, shape:1, gap:.15, glow:.3}},
    {n:'8-bit', p:{cell:.04, gap:0, levels:4}},
    {n:'Pulse rings', p:{cell:.035, shape:1, gap:.2, wave:.8, waveFreq:2.5, waveCycles:2}},
    {n:'Diamonds', p:{cell:.05, shape:2, gap:.12, levels:6}},
  ],
  fxRgb:[
    {n:'Lens fringe', p:{mode:1, amount:.05}},
    {n:'Spinning split', p:{mode:2, amount:.03, spin:2}},
    {n:'Glitch slices', p:{amount:.03, slices:.7, sliceRows:40, wobbleCycles:8}},
    {n:'Wobble', p:{amount:.025, wobble:.8, wobbleCycles:4}},
    {n:'Heavy shift', p:{amount:.09, angle:.6}},
  ],
  fxDisplace:[
    {n:'Ripples', p:{source:1, amount:.05, scale:6, cycles:2}},
    {n:'Whirlpool', p:{source:2, amount:.12, scale:3, cycles:1}},
    {n:'Bulge', p:{source:3, amount:.25, scale:2, cycles:2}},
    {n:'Self melt', p:{source:4, amount:.15, scale:2, cycles:1}},
    {n:'Big noise', p:{source:0, amount:.2, scale:.8, cycles:1}},
  ],
  fxWire:[
    {n:'Hex hairlines', p:{shape:2, cells:11, line:.02, lens:2, warp:.55, glow:.15}, pal:'neon'},
    {n:'Invisible prisms', p:{shape:1, cells:6, line:0, glow:0, lens:0, warp:.6, jitter:.45, pulseCycles:1}},
    {n:'Spider web', p:{shape:3, sides:9, cells:7, line:.32, lens:3, warp:.55, lineCol:1, glow:.45, spin:1}},
    {n:'Cube floor', p:{shape:5, cells:9, tilt:.62, line:.55, lens:0, warp:.4, lineCol:2, glow:0}},
    {n:'Shape shifter', p:{shape:0, morph:6, morphCycles:1, cells:7, line:.22, lens:1, warp:.45, glow:.5, pulse:.5, pulseCycles:2}, pal:'vapor'},
  ],
};
const BANKS = {}, VIS_ORDER = [];
/* The visualizer list's groups (#56). A scene names its own with `group`; otherwise text
   scenes are Text, 3D scenes 3D forms and the rest 2D patterns. */
const VIS_GROUPS = [['forms', '3D forms'], ['patterns', '2D patterns'], ['graphic', 'Graphic & glyph'], ['layer', 'Layer tools'], ['text', 'Text']];
const groupOf = id => { const sc = SCENES[id]; return sc.group || (sc.section === 'text' ? 'text' : sc.kind === '3d' ? 'forms' : 'patterns'); };
const groupLabel = g => (VIS_GROUPS.find(x => x[0] === g) || [g, g])[1];
// the visualizer list, arrows and Overview, group by group (effects are added as layers, so they're left out)
let pickOrder = null;
const PICK_ORDER = () => pickOrder || (pickOrder = VIS_GROUPS.flatMap(([g]) => VIS_ORDER.filter(v => !isFx(v) && groupOf(v) === g)));
// list search: every word must appear in the visualizer's name or in one preset's name (or across the two).
// null: no match; preset -1: the name matched (or no query); otherwise the index of the first preset that matched
function visMatch(q, name, presets){
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const has = s => { s = String(s).toLowerCase(); return words.every(w => s.includes(w)); };
  if(!words.length || has(name)) return {preset: -1};
  const i = presets.findIndex(p => has(name + ' ' + p));
  return i >= 0 ? {preset: i} : null;
}
for(const pr of PRESETS){ if(!BANKS[pr.scene]){ BANKS[pr.scene] = []; VIS_ORDER.push(pr.scene); } BANKS[pr.scene].push(pr); }
for(const sc of VIS_ORDER){
  for(const v of (VARIANTS[sc] || [])){
    const base = BANKS[sc][v.base || 0];
    const pal = v.pal ? {mode:1, stops: Array.isArray(v.pal) ? v.pal.slice() : PALS[v.pal].slice()} : JSON.parse(JSON.stringify(base.pal));
    const bg = Object.assign({}, base.bg, v.bg ? Object.assign({shift:0, cycles:0}, BGS[v.bg]) : {});
    BANKS[sc].push({name:v.n, scene:sc, p:Object.assign({}, base.p, v.p), g:Object.assign({}, base.g, v.g || {}), pal, bg});
  }
}

