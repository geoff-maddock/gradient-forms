/* ============================================================================
   Motion: stackable, loop-locked transforms layered over any visualizer.
   A motion set is a list of modules; each adds amt × wave(cycles per loop) to
   one channel: a visualizer parameter (p.*, as a fraction of its slider range),
   a global (g.*), or a camera / lens / colour channel (m.*, absolute units).
   Whole cycles per loop keep every loop seamless.
   ========================================================================== */
const MO_TAU = Math.PI*2;
const MCH = {
  zoom:   {label:'Lens zoom',          min:-1,      max:1,      step:.005, def:['sin',2,.1]},
  orbit:  {label:'Camera orbit',       min:-6.2832, max:6.2832, step:.01,  def:['ramp',1,6.2832], only:'3d'},
  roll:   {label:'Roll',               min:-6.2832, max:6.2832, step:.01,  def:['sin',1,.2]},
  panX:   {label:'Pan X',              min:-1,      max:1,      step:.005, def:['sin',1,.08]},
  panY:   {label:'Pan Y',              min:-1,      max:1,      step:.005, def:['sin',2,.05]},
  swirl:  {label:'Swirl',              min:-6,      max:6,      step:.01,  def:['sin',1,1]},
  bulge:  {label:'Lens bulge',         min:-1.5,    max:1.5,    step:.01,  def:['sin',2,.3]},
  ripple: {label:'Ripple',             min:-.2,     max:.2,     step:.001, def:['swell',2,.03]},
  rippleF:{label:'Ripple frequency',   min:-30,     max:30,     step:.1,   def:['sin',1,4], base:12},
  kal:    {label:'Kaleidoscope',       min:0,       max:16,     step:1,    def:['hold',1,6]},
  pixel:  {label:'Pixelate',           min:0,       max:.1,     step:.001, def:['gate',4,.015]},
  hue:    {label:'Hue shift',          min:-1,      max:1,      step:.005, def:['ramp',1,1], group:'Colour & light'},
  bright: {label:'Brightness',         min:-1,      max:2,      step:.01,  def:['kick',4,.3], group:'Colour & light'},
};
const WAVES = {sin:'Sine', dwell:'Sine, pause at zero', tri:'Triangle', saw:'Saw', square:'Square', noise:'Smooth noise', step:'Random steps', spring:'Spring',
  ramp:'Ramp 0→1', kick:'Kick', bounce:'Bounce', swell:'Swell 0→1→0', gate:'Gate on/off', hold:'Constant',
  aBass:'Audio: bass', aMid:'Audio: mids', aTreble:'Audio: treble', aLevel:'Audio: level', aOnset:'Audio: beat hits'};   // live audio, see 08a-audio.js
const UNI_WAVES = new Set(['ramp','kick','bounce','swell','gate','hold','aBass','aMid','aTreble','aLevel','aOnset']);
const moHash = n => { const s = Math.sin(n*127.1 + 311.7)*43758.5453; return s - Math.floor(s); };
const NOISE_MUL = [1, 1.618, 2.414, 3.303];
// p: loop phase 0..1, cyc: whole cycles per loop, off: phase offset in cycles
function waveAt(kind, p, cyc, off, salt){
  const x = p*cyc + off, f = x - Math.floor(x);
  switch(kind){
    case 'sin': return Math.sin(MO_TAU*x);
    case 'dwell': { const s2 = 2*x, e = s2 - Math.floor(s2), e1 = e*e*(3 - 2*e), e2 = e1*e1*(3 - 2*e1); return Math.sin(Math.PI*(Math.floor(s2) + (e1 + e2)*.5)); }
    case 'tri': return 1 - 4*Math.abs(((x + .25) % 1 + 1) % 1 - .5);
    case 'saw': return 2*f - 1;
    case 'square': return Math.tanh(Math.sin(MO_TAU*x)*5)/Math.tanh(5);
    case 'noise': { let v = 0, n = 0; NOISE_MUL.forEach((m, k)=>{ const F = Math.max(1, Math.round(cyc*m)), a = 1/Math.pow(k + 1, .8); v += a*Math.sin(MO_TAU*(F*p + off + moHash(salt*7.13 + k))); n += a; }); return v/n*1.6; }
    case 'step': { const i = ((Math.floor(x) % cyc) + cyc) % cyc; return moHash(i*13.7 + salt*3.1)*2 - 1; }
    case 'spring': return Math.exp(-f*5)*Math.cos(f*MO_TAU*3);
    case 'ramp': return f;
    case 'kick': return Math.exp(-f*7);
    case 'bounce': return Math.abs(Math.sin(Math.PI*x));
    case 'swell': return .5 - .5*Math.cos(MO_TAU*x);
    case 'gate': return f < .5 ? 1 : 0;
    case 'hold': return 1;
    case 'aBass': case 'aMid': case 'aTreble': case 'aLevel': case 'aOnset': return audioWave(kind);
  }
  return 0;
}
function modSalt(m, i){ let h = i*17.3 + 1; for(const c of m.tgt) h = (h*1.13 + c.charCodeAt(0)) % 9973; return h; }
function modWave(m, i, ph){ return waveAt(m.wave, ph, Math.max(1, Math.round(m.cyc || 1)), +m.ph || 0, modSalt(m, i)); }

/* which channels a visualizer can drive */
const MO_GLOBALS = ['zoom','elev','azim','palScale','stopSoft','fres','coord','idMix','light','ao','spec','glow','grain'];
function tgtInfo(scene, tgt){
  const sc = SCENES[scene]; if(!sc || typeof tgt !== 'string') return null;
  const ns = tgt.slice(0, 2), id = tgt.slice(2);
  if(ns === 'm.'){
    const c = MCH[id]; if(!c || (c.only && c.only !== sc.kind)) return null;
    return {tgt, label:c.label, group:c.group || 'Camera & lens', amin:c.min, amax:c.max, astep:c.step, def:c.def};
  }
  if(ns === 'p.'){
    const d = sc.params.find(d => d[0] === id); if(!d) return null;
    const k = morphKind(d); if(k === 'switch' || (d[6] === I && k === 'lerp')) return null;
    if(sc.sim && sc.sim.keys.includes(id)) return null;   // a simulation reads its controls as set: moving them would do nothing
    if(sc.points && sc.points.keys.includes(id)) return null;   // nor do a point visualizer's counts and paths (09f-points.js)
    return {tgt, label:d[1], group:'This visualizer', amin:-1, amax:1, astep:.005, def:['sin',1,.15], d};
  }
  if(ns === 'g.'){
    const d = GLOBAL.find(d => d[0] === id); if(!d || !MO_GLOBALS.includes(id)) return null;
    if(!(d[7] === 'all' || d[7] === sc.kind)) return null;
    if(sc.custom && ['palScale','fres','coord','idMix','light','ao','spec','glow'].includes(id)) return null;
    return {tgt, label:d[1], group:'Global', amin:-1, amax:1, astep:.005, def:['sin',1,.1], d};
  }
  return null;
}
function motionTargets(scene){
  const sc = SCENES[scene], out = [];
  for(const k of Object.keys(MCH)){ const t = tgtInfo(scene, 'm.' + k); if(t) out.push(t); }
  for(const d of sc.params){ const t = tgtInfo(scene, 'p.' + d[0]); if(t) out.push(t); }
  for(const id of MO_GLOBALS){ const t = tgtInfo(scene, 'g.' + id); if(t) out.push(t); }
  return out;
}

/* built-in motion sets: 'Name | target wave cycles amount [phase]; ...' */
const MOTION_DEFS = {
  petalVortex:[
    'Deep breath | p.ringR sin 1 .12; p.cup sin 2 .15; m.zoom sin 1 .05',
    'Corkscrew | p.twist sin 1 .25; m.roll sin 1 .4',
    'Bass drop | m.zoom kick 8 .12; p.pop kick 8 .3; m.bright kick 8 .3; m.bulge kick 8 .25',
    'Hyperdrive | p.streakAmt swell 2 .35; p.core swell 2 .3; m.swirl sin 1 1.5; m.hue ramp 1 1',
    'Petal storm | p.petalLen noise 4 .15; p.petalWid noise 4 .1 .5; m.panX noise 6 .025; m.panY noise 6 .025 .3',
    'Kaleido tunnel | m.kal hold 1 8; m.roll ramp 1 6.2832; p.glow sin 4 .12',
  ],
  retroGrid:[
    'Wobble sphere | p.warp sin 2 .3; p.warpFreq sin 1 .1',
    'Heartbeat | p.sRadius kick 4 .1; p.bloom kick 4 .2; m.zoom kick 4 .05',
    'Gyroscope | p.sTilt sin 1 .3; m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Neon pulse | p.bloom sin 4 .15; p.sLineW sin 2 .08; m.hue sin 1 .1',
    'Glitch scope | m.panX step 8 .12; m.roll step 8 .15; m.pixel gate 4 .015; p.lineShift step 8 .5',
    'Lens warp | m.bulge sin 1 .4; m.ripple swell 2 .03; m.swirl sin 1 .8',
  ],
  gridStack:[
    'Earthquake | p.amp kick 8 .25; m.panY noise 16 .02; m.panX noise 16 .015',
    'Accordion | p.spacing sin 1 .25',
    'Spin table | p.turn sin 1 .25; g.elev sin 2 .08',
    'Ridge rider | p.sharp sin 2 .2; p.noiseFreq sin 1 .1; m.zoom sin 1 .08',
    'Scanner | p.focusRange sin 2 .25; p.glow kick 4 .2; m.hue sin 1 .1',
    'Overhead orbit | m.orbit ramp 1 6.2832; g.elev sin 1 .1; m.zoom sin 2 .05',
  ],
  minimalLattice:[
    'Shape shifter | p.type swell 1 .9',
    'Breathing walls | p.thickness sin 2 .15; p.iso sin 1 .12',
    'Zoom through | p.scale sin 1 .2; m.zoom sin 1 .08',
    'Slicer | p.slice swell 1 .8; p.sliceAngle sin 1 .2',
    'Iridescent drift | p.irid sin 2 .4; m.hue ramp 1 1',
    'Crystal kaleido | m.kal hold 1 6; m.roll ramp 1 6.2832; p.thickness kick 4 .1',
  ],
  gradientGlass:[
    'Tilt sway | p.angle sin 1 .15',
    'Liquid wave | p.wave swell 1 .5; p.waveFreq sin 1 .1',
    'Pulse glow | p.glow kick 4 .25; p.glowSize kick 4 .15; m.zoom kick 4 .04',
    'Gradient slide | p.gradAlong sin 1 .2; m.hue ramp 1 1',
    'Frosted breath | p.blur sin 2 .4; p.glass sin 1 .3',
    'Swirl glass | m.swirl sin 1 2; m.roll sin 1 .2; m.bulge sin 2 .2',
  ],
  electricCube:[
    'Morph ball | p.sphere swell 1 .9; p.round sin 2 .2',
    'Overload | p.boltGlow kick 8 .3; p.reach kick 8 .3; m.bright kick 8 .3; m.panX noise 16 .01; m.panY noise 16 .01 .5',
    'Taffy | p.twist sin 1 .2; p.bend sin 1 .2 .25',
    'Jelly | p.wobble swell 2 .4; p.ripple sin 4 .2',
    'Tesla orbit | m.orbit ramp 1 6.2832; g.elev sin 1 .1; p.plasma sin 2 .2',
    'Short circuit | m.pixel gate 8 .012; m.panX step 16 .05; p.crackle step 16 .4; m.hue step 8 .2',
  ],
  flower:[
    'Breathing bloom | p.cup sin 1 .25; p.petalLen sin 1 .12 .25; m.zoom sin 1 .06',
    'Wind gust | p.stemWave noise 2 .3; p.nod sin 3 .25; m.roll sin 1 .06',
    'Heartbeat | p.petalWid kick 4 .15; m.zoom kick 4 .08; m.bright kick 4 .25',
    'Orbit & tilt | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Petal swell | p.hole sin 2 .15; p.center swell 2 .2; m.hue sin 1 .06',
    'Kaleido bloom | m.kal hold 1 6; m.roll ramp 1 6.2832; p.cup sin 2 .2',
  ],
  crossing:[
    'Look round | p.yaw sin 1 .35; p.look sin 1 .1',
    'Down the street | p.eye sin 1 .8; p.wide sin 1 .25',
    'Lightning on the beat | p.bolt kick 4 1; p.glow kick 4 .5',
    'Giants jump | p.beast kick 2 .3; p.demon kick 2 .25',
    'Lights up | p.lights sin 1 .35; p.walls sin 1 .3',
    'Change colours | p.offset ramp 1 1',
  ],
  video:[
    'Slow push in | p.size swell 1 .25',
    'Handheld | p.x sin 1 .02; p.y sin 2 .015; p.rot sin 1 .015; p.size sin 1 .03',
    'Punch on the beat | p.size kick 4 .1',
    'Flash on the beat | p.light kick 4 .6',
    'Colour comes and goes | p.sat sin 1 1',
    'Tint drift | p.tintPos ramp 1 1',
  ],
  hoarding:[
    'Swing | p.turn sin 1 .4; p.lean sin 1 .1',
    'Come closer | p.size swell 1 .5',
    'Jolt on the beat | p.size kick 4 .12; p.tilt kick 4 .08',
    'Crooked | p.tilt sin 1 .25',
    'Peel | p.wear sin 1 .5; p.mess sin 1 .3',
    'Change colours | p.offset ramp 1 1',
  ],
  fxInk:[
    'Shadows breathe | p.dark sin 1 .2',
    'Light goes round | p.angle ramp 1 6.2832',
    'Flash on the beat | p.light kick 4 .6; p.dark kick 4 .2',
    'Shaky hand | p.wobble sin 1 .5; p.line sin 2 .3',
    'Shapes melt | p.simple sin 1 .4',
    'Change colours | p.offset ramp 1 1',
  ],
  gridWreck:[
    'Survey | p.gridAngle sin 1 .3; p.gridTilt sin 1 .3',
    'Pour | p.flood sin 1 .9',
    'Slip on the beat | p.shift kick 4 .6; p.tear kick 4 .3',
    'Crumble | p.chips sin 1 .5; p.cover sin 2 .15',
    'Slow push | m.zoom sin 1 .08; m.roll sin 1 .06',
    'Rake | p.rake sin 1 .5',
  ],
  songform:[
    'Breathe | p.rest sin 1 .15; m.zoom sin 1 .05',
    'Unfurl | p.curl sin 1 1.2',
    'Circle round | p.yaw ramp 1 6.2832',
    'Preen | p.tilt sin 1 .35; p.whip sin 2 .3',
    'Change plumage | p.offset ramp 1 1',
    'Startle | p.throw kick 4 1.2; p.width kick 4 .008',
  ],
  totem:[
    'Breathe | p.reach sin 1 .12; m.zoom sin 1 .04',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Look over the top | p.tilt sin 1 .35',
    'Wilt and rise | p.drape sin 1 .5; p.crumple sin 1 .3',
    'Eaten away | p.hollow sin 1 .35',
    'Change colours | p.offset ramp 1 1',
  ],
  pigment:[
    'Breathe | p.wide sin 1 .08; m.zoom sin 1 .04',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Heap up | p.tall sin 1 .3; p.lump sin 1 .25',
    'Blow loose | p.fuzz sin 1 .35; p.reach sin 1 .2',
    'Lights on the beat | p.light kick 4 1.5; p.glow kick 4 .5',
    'Change colours | p.offset ramp 1 1',
  ],
  bloom:[
    'Breathe | p.reach sin 1 .12; m.zoom sin 1 .04',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Open and close | p.ruffle sin 1 .6; p.reach sin 1 .2',
    'Curl the trails | p.curl sin 1 1.4',
    'Fall to pieces | p.broken sin 1 .35; p.tear sin 1 .3',
    'Change colours | p.offset ramp 1 1',
  ],
  ribs:[
    'Flap | p.lift sin 1 .35; p.aim sin 1 .3',
    'Fan out | p.twist sin 1 .7; p.reach sin 1 .15',
    'Clench | p.curl sin 1 1.1',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Jolt on the beat | p.len kick 4 .3; p.rim kick 4 .8',
    'Change colours | p.offset ramp 1 1',
  ],
  diagrams:[
    'Closer and further | m.zoom sin 1 .06',
    'Drift | m.panX sin 1 .05; m.panY sin 2 .03',
    'Swell on the beat | p.size kick 4 .05',
    'Out and in | p.wide sin 1 .2; p.high sin 1 .1',
    'Tilt | m.roll sin 1 .05; m.zoom sin 2 .03',
    'Change colours | p.ink ramp 1 1',
  ],
  decode:[
    'Closer and further | m.zoom sin 1 .06',
    'Drift | m.panX sin 1 .05; m.panY sin 2 .03',
    'Swell on the beat | p.tsize kick 4 .015',
    'Out and in | p.wide sin 1 .2; p.high sin 1 .1',
    'Tilt | m.roll sin 1 .05; m.zoom sin 2 .03',
    'Change colours | p.ink ramp 1 1',
  ],
  fireworks:[
    'Bigger and smaller | p.size sin 1 .15',
    'Dashes stretch | p.dash sin 2 .25',
    'Drift across | m.panX sin 1 .06; m.zoom sin 1 .04',
    'Flash on the beat | p.glow kick 4 .8; p.bright kick 4 .4',
    'Ball to ring | p.ring tri 1 .8',
    'Change colours | p.offset ramp 1 1',
  ],
  lightTrails:[
    'Reach out | p.reach sin 1 .3',
    'Curl and uncurl | p.curl sin 1 1.6',
    'Turn all the way round | p.aim ramp 1 6.2832',
    'Flare on the beat | p.bright kick 4 .8; p.core kick 4 .6',
    'Thread to silk | p.silk tri 1 .6; p.width sin 1 .15',
    'Change colours | p.offset ramp 1 1',
  ],
  burst:[
    'Breathe | p.reach sin 1 .15; m.zoom sin 1 .04',
    'Melt and set | p.melt sin 1 .4',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Jump on the beat | p.reach kick 4 .3; p.glow kick 4 .5',
    'String out | p.pull sin 1 .4; p.flat sin 1 .3',
    'Change colours | p.offset ramp 1 1',
  ],
  splinters:[
    'Explode | p.kick sin 1 .4; m.zoom kick 4 .05',
    'Recut | p.crop sin 1 .5',
    'Stir | p.swirl sin 1 .5; p.offset ramp 1 1',
    'Lean | p.cx sin 1 .3; p.cy sin 2 .15',
    'Glint | p.gloss kick 4 .8; m.bright kick 4 .08',
    'Longer | p.length sin 1 .6; p.width sin 2 .25',
  ],
  taffy:[
    'Stretch | p.reach sin 1 .4',
    'Curl up | p.curl sin 1 1.2',
    'Turn | p.tilt ramp 1 6.2832',
    'Flick | p.reach kick 4 .4; m.zoom kick 4 .04',
    'Fan out | p.echoTurn sin 1 .15; p.echoSize sin 2 .05',
    'Fat and thin | p.finger sin 2 .06; p.size sin 1 .1',
  ],
  fever:[
    'Breathe | p.head sin 1 .05; p.reach sin 2 .15',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Look up and down | p.height sin 1 .5; p.wide sin 1 .12',
    'Bad signal | p.glitch kick 4 .5; p.push kick 4 .4',
    'Wave and crouch | p.reach sin 2 .5; p.knee sin 1 .3',
    'Change colours | p.offset ramp 1 1',
  ],
  mascots:[
    'Go weird and come back | p.weird swell 1 1',
    'Take a turn | p.yaw ramp 1 6.2832',
    'Crack on the beat | p.weird kick 4 .5; p.bounce kick 4 .4',
    'Drip | p.melt sin 1 .5; p.lumps sin 2 .3',
    'Swap with the next one | p.cross swell 1 1',
    'Show off | p.wave sin 2 .6; p.scale sin 1 .06',
  ],
  staticSaint:[
    'Wave the fan | p.reach sin 1 .25',
    'Walk round it | p.yaw ramp 1 6.2832',
    'Breathe | p.head sin 1 .08; p.wraps sin 2 .4',
    'Bad signal | p.glitch kick 4 .5; p.push kick 4 .4',
    'Look up the tower | p.height sin 1 .6',
    'Change colours | p.offset ramp 1 1',
  ],
  drowned:[
    'Swell | p.bell sin 2 .12; p.curl sin 1 .4',
    'Swim round it | p.yaw ramp 1 6.2832',
    'Murk rolls in | p.deep sin 1 .35; p.ripple sin 2 .3',
    'Beat | p.bell kick 4 .15; p.neon kick 4 .4',
    'Trail and gather | p.trail sin 1 .6',
    'Change colours | p.offset ramp 1 1',
  ],
  signalMoth:[
    'Hover | p.stand sin 1 .2; p.fold sin 1 .15',
    'Fly round it | p.yaw ramp 1 6.2832',
    'Flutter on the beat | p.fold kick 4 .5',
    'Bad signal | p.glitch kick 4 .5; p.push kick 4 .4',
    'Open wide | p.wing sin 1 .2',
    'Change colours | p.offset ramp 1 1',
  ],
  gullet:[
    'Lunge | p.lick sin 1 .4; p.dist sin 1 .3',
    'Look about | p.yaw sin 1 .6; p.height sin 1 .25',
    'Bite on the beat | p.gape kick 4 -.6',
    'Bad signal | p.glitch kick 4 .5; p.push kick 4 .4',
    'Squirm | p.coil sin 1 .5; p.girth sin 2 .12',
    'Change colours | p.offset ramp 1 1',
  ],
  fxGrowth:[
    'Fill and empty | p.fill sin 1 .5',
    'Coarse and fine | p.size sin 1 14',
    'Jump on the beat | p.fill kick 4 .7',
    'In and out | p.zoom sin 1 .5',
    'Let go of the picture | p.hold sin 1 .4',
    'Turn one way, then back | p.spin sin 1 .8',
  ],
  fxBloom:[
    'Stronger and weaker | p.push sin 1 2',
    'Push on the beat | p.push kick 4 3',
    'In and out | p.burst sin 1 .5',
    'Longer and shorter | p.hold sin 1 1',
    'Big and small blocks | p.block sin 1 12',
    'Faster and faster | p.grow sin 1 .3',
  ],
  fxSmear:[
    'Longer and shorter | p.hang sin 1 2',
    'Push on the beat | p.push kick 4 2',
    'There and back | p.push sin 1 2.5',
    'Lose the way | p.lost sin 1 .4',
    'Big and small blocks | p.block sin 1 12',
    'Easily set off | p.least sin 1 60',
  ],
  fxCarry:[
    'Stronger and weaker | p.push sin 1 1',
    'Push on the beat | p.push kick 4 2',
    'Drip and stop | p.fall sin 1 .4',
    'Blocks and smoke | p.smooth sin 1 .5',
    'Burn in and out | p.leak sin 1 .4',
    'Big and small blocks | p.block sin 1 16',
  ],
  fxMosh:[
    'Come and go | p.cover sin 1 .35',
    'Break on the beat | p.cover kick 4 .5; p.torn kick 4 .4',
    'Melt | p.melt sin 1 .4; p.fall sin 1 .4',
    'Slide | p.slide sin 1 .4',
    'Big and small blocks | p.block sin 1 24; p.split sin 1 .4',
    'Fall apart | p.swap sin 1 .4; p.patch sin 1 .4',
  ],
  fxPull:[
    'Lengthen | p.length sin 1 .6',
    'Swing | p.angle sin 1 .4',
    'Hit | p.length kick 4 .8; p.cover kick 4 .2',
    'Slide | p.start sin 1 .5',
    'Waver | p.wave sin 2 .4; p.rough sin 1 .4',
    'Come and go | p.mix sin 1 .5; p.cover sin 1 .4',
  ],
  guardian:[
    'Awake | p.lids sin 1 .25; p.pupil sin 2 .2',
    'Change face | p.morph sin 1 .9',
    'Roar | p.jaw kick 4 .5; m.zoom kick 4 .04',
    'Wring | p.twist sin 1 .8; p.squash sin 2 .3',
    'Peel open | p.open sin 1 .7; p.eyeGlow sin 1 .4',
    'Mane | p.bladeLen sin 2 .3; p.ruffle sin 1 .4',
  ],
  mechkit:[
    'Heavy march | m.zoom kick 4 .03; p.lean sin 2 .06',
    'Orbit | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Open fire | p.recoil kick 8 .4; m.bright kick 8 .15',
    'Take aim | p.aim sin 1 .4; p.look sin 2 .4',
    'Strip the armour | p.shell sin 1 .6; p.shoulder sin 1 .5',
    'Suspension | p.crouch sin 2 .3; p.stance sin 1 .15',
  ],
  mecha:[
    'Iai cut | p.cut kick 2 .5; m.zoom kick 2 .05',
    'Orbit | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Come apart | p.drift sin 1 .5; p.core sin 1 .4',
    'Thunder drums | p.halo kick 8 .12; m.bright kick 8 .2',
    'Unfurl | p.flare sin 1 .35; p.sash sin 1 .3',
    'Mended in gold | p.seams sin 1 .5; m.bright sin 2 .1',
  ],
  seashell:[
    'Orbit | m.orbit ramp 1 6.2832; g.elev sin 2 .12',
    'Breathing lip | p.lip swell 1 .5',
    'Rib ripple | p.ribAmp sin 2 .06; p.cordAmp sin 3 .04',
    'Cut sweep | p.cut swell 1 .9',
    'Unfurl | p.expansion sin 1 1.2; p.whorls sin 1 .8',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .15; p.spineLen kick 4 .3',
  ],
  stack:[
    'Accordion | p.spacing sin 2 .2',
    'Blooming | p.cup sin 1 .2; p.petalLen sin 1 .15 .25',
    'Ripple up | p.phase sin 1 .3',
    'Beat bounce | p.spacing kick 4 .2; m.zoom kick 4 .06',
    'Totem orbit | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Kaleido stack | m.kal hold 1 4; m.zoom sin 1 .1; m.hue sin 1 .1',
  ],
  shell:[
    'Twister | p.twist sin 1 .2',
    'Fan out | p.gap sin 2 .3; p.offset sin 1 .2',
    'Taper pulse | p.taper sin 2 .2; p.width kick 4 .1',
    'Peel | p.cut sin 1 .4',
    'Orbit | m.orbit ramp 1 6.2832; g.elev sin 1 .1',
    'Colour scroll | m.hue ramp 1 1; p.along sin 1 .2; m.roll sin 1 .1',
  ],
  chains:[
    'Stretch | p.elong sin 2 .3; p.pitch sin 2 .2',
    'Braid | p.colTwist sin 1 .25',
    'Heavy links | p.linkr sin 1 .2; p.linkR sin 1 .1 .5',
    'Swing | m.roll sin 1 .2; m.panX sin 1 .08',
    'Beat drop | m.zoom kick 4 .08; p.colSpace kick 4 .15; m.bright kick 4 .2',
    'Orbit spin | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
  ],
  pills:[
    'Grow | p.len sin 2 .3; p.rad sin 2 .15 .5',
    'Shuffle | p.stagger sin 1 .4',
    'Pop | p.rad kick 4 .2; m.zoom kick 4 .05',
    'Drift | m.panX sin 1 .1; m.panY sin 2 .06; m.roll sin 1 .1',
    'Chaos | p.rand swell 1 .4; m.swirl sin 1 1',
    'Kaleido pills | m.kal hold 1 6; m.roll ramp 1 6.2832',
  ],
  hug:[
    'Squash | p.flat sin 2 .2; p.tubeR sin 2 .1 .5',
    'Stretch | p.len sin 1 .3',
    'Jelly | p.wobble swell 2 .4',
    'Heartbeat | p.ringR kick 4 .15; m.bright kick 4 .2',
    'Spin | m.orbit ramp 1 6.2832; g.elev sin 1 .12',
    'Hypno | m.kal hold 1 8; m.swirl sin 1 2; m.hue ramp 1 1',
  ],
  disco:[
    'Wave sweep | p.waveX swell 1 .4; p.waveY sin 1 .2',
    'Shrink | p.size sin 2 .2; p.minR sin 1 .2',
    'Club kick | p.size kick 8 .15; m.bright kick 8 .25; m.zoom kick 8 .04',
    'Mirror ball | m.orbit ramp 1 6.2832; g.elev sin 2 .08',
    'Grid swirl | m.swirl sin 1 1.5; m.bulge sin 2 .2',
    'Glitter | m.hue step 8 .25; m.pixel gate 8 .01; p.rowShift step 8 .3',
  ],
  bubbles:[
    'Ripple out | p.freq sin 1 .15',
    'Swell | p.maxR sin 2 .15; p.depth sin 1 .3',
    'Sharpen | p.sharp sin 2 .2',
    'Bass | p.maxR kick 8 .1; m.zoom kick 8 .05; m.bright kick 8 .2',
    'Turntable | m.orbit ramp 1 6.2832; g.elev sin 1 .12',
    'Liquid lens | m.bulge sin 1 .4; m.ripple swell 2 .03',
  ],
  ribbonTorus:[
    'Breathing torus | p.tubeR sin 2 .15; p.majorR sin 1 .08 .25',
    'Unfurl | p.arcMax sin 1 .3; p.arcMin sin 1 .2 .5',
    'Tilt | p.tilt sin 1 .25',
    'Accent pulse | p.accentGlow kick 4 .3; m.bright kick 4 .15',
    'Fly-around | m.orbit ramp 1 6.2832; g.elev sin 2 .12',
    'Band scan | p.bands swell 1 .9; m.hue sin 1 .1',
  ],
  tiles:[
    'Glow breath | p.glow sin 2 .2; p.haze sin 1 .3',
    'Rings and dots | p.ringShare sin 1 .5',
    'Beat grid | p.glow kick 8 .3; m.zoom kick 8 .04',
    'Thin out | p.empty swell 1 .4',
    'Warp grid | m.bulge sin 1 .4; m.swirl sin 1 .8',
    'Glitch cuts | m.panX step 8 .2; m.pixel gate 8 .015; m.hue step 8 .3',
  ],
  streakTunnel:[
    'Corkscrew | p.twist sin 1 .3',
    'Wiggle | p.wiggle swell 2 .3',
    'Warp speed | p.dashLen sin 2 .3; m.zoom sin 2 .1',
    'Beat burst | p.glow kick 8 .3; p.core kick 8 .2; m.bulge kick 8 .2',
    'Barrel roll | m.roll ramp 1 6.2832; m.panX sin 1 .1',
    'Kaleido star | m.kal hold 1 6; m.hue ramp 1 1',
  ],
  cubeField:[
    'Size pulse | p.maxSize sin 2 .15; p.minSize sin 2 .1 .5',
    'Fog banks | p.fog sin 1 .3',
    'Glow kick | p.glowAmt kick 8 .25; m.zoom kick 8 .04',
    'Barrel roll | m.roll ramp 1 6.2832',
    'Turbulence | m.panX noise 8 .04; m.panY noise 8 .04 .5; m.roll noise 4 .08',
    'Spin out | m.swirl sin 1 1.5; m.bulge sin 1 .3',
  ],
  streaks:[
    'Rotate sway | p.angle sin 1 .05',
    'Fold | p.fold sin 1 .4',
    'Noise surge | p.noise swell 2 .3',
    'Frequency sweep | p.freq sin 1 .1',
    'Lens | m.bulge sin 1 .5; m.zoom sin 2 .1',
    'Kaleido | m.kal hold 1 6; m.roll ramp 1 6.2832',
  ],
  rays:[
    'Horizon bob | p.cy sin 1 .1',
    'Rays breathe | p.gamma sin 2 .15',
    'Split | p.split sin 1 .3',
    'Beat | p.grad kick 8 .2; m.bright kick 8 .25',
    'Spin | m.roll ramp 1 6.2832',
    'Swirl sun | m.swirl sin 1 2; m.ripple swell 2 .02',
  ],
  bands:[
    'Tilt rock | p.tilt sin 1 .3',
    'Harden | p.hard sin 2 .4',
    'Frequency sweep | p.freq sin 1 .05',
    'Ripple | m.ripple swell 2 .03; m.swirl sin 1 .6',
    'Spin | m.roll ramp 1 6.2832; m.zoom sin 2 .1',
    'Kaleido | m.kal hold 1 8; m.hue ramp 1 1',
  ],
  jaggedRings:[
    'Shockwave | p.jag kick 8 .2; m.zoom kick 8 .05',
    'Breathe | p.rings sin 2 .06; p.lobeIn sin 1 .2',
    'Star pulse | p.lobeOut swell 4 .35',
    'Fold steps | p.fold step 4 .4',
    'Invert flash | p.inkShift gate 4 .5',
    'Spin & swirl | m.roll ramp 1 6.2832; m.swirl sin 1 .8',
  ],
  cutup:[
    'Punch | m.zoom kick 8 .06; m.bright kick 8 .12',
    'Glitch storm | p.glitch swell 2 .2; m.panX step 16 .02',
    'Drift | p.slide sin 1 .4; m.roll sin 1 .05',
    'Flicker | m.bright gate 8 .2; p.burst square 8 12',
    'Scramble | m.panX step 8 .08; m.roll step 8 .08; m.pixel gate 4 .01',
    'Kaleido turn | m.roll ramp 1 6.2832; p.kaleidoSize sin 2 .2; p.contourWarp swell 1 .4',
  ],
  sigil:[
    'Grow | p.bladeLen sin 1 .2; p.spineLen sin 1 .1',
    'Melt wave | p.melt swell 2 .08',
    'Serrate | p.barbs sin 2 .3; p.bend sin 1 .3',
    'Echo ripple | p.echo step 4 4; p.echoGap sin 2 .01',
    'Totem breathe | p.tierGap sin 1 .08; p.bloom sin 2 .15',
    'Taper sway | p.taper sin 1 .25; p.spineLen sin 2 .06',
  ],
  glyphSynth:[
    'Breathe | p.reach sin 2 .12',
    'Ragged pulse | p.jag swell 2 .3',
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Cluster sweep | p.cluster sin 1 .3; p.angle sin 1 .4',
    'Shadow swing | p.shadowAng sin 1 1.4; p.shadow sin 2 .015',
  ],
  gradField:[
    'Sweep | p.angle sin 1 .6',
    'Breathe | p.scale sin 2 .3',
    'Wobble | p.warp swell 2 .15',
    'Drift | p.cx sin 1 .3; p.cy noise 1 .25',
    'Halo breathe | p.haloSize sin 2 .06; p.halo sin 2 .15',
    'Halo drift | p.haloX sin 1 .12; p.haloY sin 2 .06',
  ],
  shape:[
    'Breathe | p.size sin 2 .06',
    'Turn | m.roll ramp 1 6.2832',
    'Spread | p.spacing sin 1 .08; p.radius sin 1 .12',
    'Kick | p.size kick 4 .05; m.bright kick 4 .06',
    'Glow pulse | p.glow swell 4 .5',
    'Point steps | p.sides step 4 3; p.inner sin 1 .15',
  ],
  lines:[
    'Turn | m.roll ramp 1 6.2832',
    'Duty swell | p.duty sin 2 .15',
    'Room breathe | p.back sin 1 .04; p.roomStretch sin 2 .1',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Moiré sway | p.angle2 sin 1 .04',
    'Centre drift | p.cx sin 1 .2; p.cy sin 2 .15',
  ],
  spectrum:[
    'Breathe | p.height sin 2 .15',
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .08',
    'Gap pulse | p.gap sin 2 .15',
    'Colour sweep | p.offset ramp 1 1',
    'Radius swell | p.radius sin 2 .06',
  ],
  truchet:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe | p.scale sin 2 .015',
    'Line swell | p.lineW sin 2 .05',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Flip ease | p.flipDur sin 1 .2',
  ],
  maw:[
    'Breathing maw | p.cupRest sin 1 .2; p.swallow swell 2 .2; m.zoom sin 1 .05',
    'Orbit & tilt | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Heartbeat | p.snap kick 4 .6; m.zoom kick 4 .06; m.bright kick 4 .2',
    'Hunger | p.evert swell 2 .3; p.writhe sin 3 .3; p.ciliaLen sin 2 .06',
    'Gulp | p.throatR sin 2 .03; p.ribAmp sin 4 .08; m.bulge kick 4 .2',
    'Kaleido maw | m.kal hold 1 6; m.roll ramp 1 6.2832; p.cupRest sin 2 .2',
  ],
  lissajous:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe | p.size sin 2 .05',
    'Stretch sway | p.stretch sin 1 .25',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Pen swing | p.pen sin 1 .3; p.decay sin 2 .1',
    'Colour drift | p.offset ramp 1 1',
  ],
  julia:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe | p.zoom sin 2 .15',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Edge sway | p.edge sin 1 .02',
    'Colour drift | p.offset ramp 1 1',
    'Trap orbit | p.trapX sin 1 .3; p.trapY sin 2 .3',
  ],
  voronoi:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe | p.scale sin 2 .4',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Border swell | p.borderW sin 2 .02',
    'Light swing | p.lightAngle sin 1 .5',
    'Stone wobble | p.wobble swell 1 .3; p.jitter sin 1 .1',
  ],
  metaballs:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe | p.size sin 2 .03',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Threshold sway | p.thresh sin 1 .25',
    'Colour drift | p.offset ramp 1 1',
    'Spread swell | p.spreadX sin 1 .15; p.spreadY sin 2 .1',
  ],
  fractal:[
    'Barrel roll | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Fold sway | p.rotA sin 1 .25; p.rotB sin 2 .15',
    'Colour drift | p.offset ramp 1 1',
    'Breathe | p.size sin 2 .05',
    'Fog pulse | p.fog sin 2 .06; p.glow sin 2 .3',
  ],
  droste:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Bevel breathe | p.bevel sin 2 .3',
    'Wander centre | p.cx sin 1 .15; p.cy sin 2 .1',
    'Line pulse | p.lineW sin 4 .015',
  ],
  fxDroste:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05',
    'Size breathe | p.size sin 2 .1',
    'Seam sway | p.seam sin 1 .25',
    'Wander centre | p.cx sin 1 .15; p.cy sin 2 .1',
    'Ratio sway | p.ratio sin 1 .3',
  ],
  fxFold:[
    'Turn | m.roll ramp 1 6.2832',
    'Breathe zoom | p.scale sin 2 .25',
    'Size swell | p.size swell 2 .3',
    'Tile steps | p.sides step 4 3',
    'Wander centre | p.cx sin 1 .25; p.cy sin 2 .15',
    'Beat kick | m.zoom kick 4 .06',
  ],
  fxTrails:[
    'Zoom breathe | p.zoom sin 1 .3',
    'Spin sway | p.spin sin 1 .6',
    'Length pulse | p.length sin 2 .4',
    'Hue drift | p.hue sin 1 .3',
    'Wander centre | p.cx sin 1 .2; p.cy sin 2 .15',
    'Kick | m.zoom kick 4 .04',
  ],
  fxDither:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
    'Cell steps | p.cell step 4 4',
    'Contrast pulse | p.contrast sin 2 .4',
    'Brightness swell | p.bright sin 1 .15',
    'Colour drift | p.posA ramp 1 1',
  ],
  fxPoster:[
    'Colour drift | p.offset ramp 1 1',
    'Level steps | p.levels step 4 4',
    'Contrast pulse | p.contrast sin 2 .4',
    'Span sway | p.span sin 1 .4',
    'Softness sway | p.soft sin 2 .2',
    'Kick | m.bright kick 4 .06',
  ],
  fxEdge:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
    'Width pulse | p.width sin 4 .6',
    'Threshold sway | p.threshold sin 1 .08',
    'Glow pulse | p.glow swell 4 .8',
    'Colour drift | p.colPos ramp 1 1',
  ],
  patternRoom:[
    'Boil surge | p.boil sin 2 .3',
    'Edge crawl | p.wobble sin 1 .3',
    'Glow pulse | p.eyeGlow sin 4 .6',
    'Steam swell | p.steam sin 1 .2',
    'Beat kick | m.zoom kick 4 .03',
    'Slow push | m.zoom sin 1 .06',
  ],
  fxPatternInk:[
    'Boil surge | p.boil sin 2 .3',
    'Crawl swell | p.crawl sin 1 .3',
    'Pattern breathe | p.size sin 2 .01',
    'Ink swell | p.width sin 1 .12',
    'Beat kick | m.zoom kick 4 .03',
    'Contrast pulse | p.contrast sin 4 .3',
  ],
  fxBoil:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
    'Jitter swell | p.amount sin 1 .005',
    'Mosaic pulse | p.mosaic sin 2 .3',
    'Smear swell | p.smear sin 1 .3',
    'Shake pulse | p.rotate swell 4 .02',
  ],
  fxRecut:[
    'Kick | m.zoom kick 8 .05; m.bright kick 8 .08',
    'Threshold sweep | p.thresh sin 2 .12',
    'Glitch swell | p.blocks sin 1 .2',
    'Dash flicker | p.dashes sin 8 .2',
    'Contrast pump | p.contrast sin 4 .4',
    'Tint breathe | p.tint sin 1 .3',
  ],
  fxSlit:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
    'Shift swell | p.amount sin 1 .03',
    'Angle sway | p.angle sin 1 .1',
    'Window breathe | p.maskSize sin 2 .08',
    'Opening pulse | p.open swell 4 .2',
  ],
  fxGlitter:[
    'Glint swell | p.amount sin 2 .15',
    'Threshold sweep | p.threshold sin 1 .15',
    'Colour drift | p.colPos ramp 1 1',
    'Star breathe | p.star sin 2 .4',
    'Kick | m.zoom kick 4 .04',
    'Density pulse | p.density sin 1 30',
  ],
  fxMarks:[
    'Crawl pulse | p.crawl sin 2 .25',
    'Size breathe | p.fill sin 1 .15',
    'Scatter swell | p.jitter sin 1 .2',
    'Colour drift | p.offset ramp 1 1',
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
  ],
  fxContour:[
    'Kick | m.zoom kick 4 .04',
    'Line pulse | p.width sin 2 .15',
    'Jag swell | p.jag sin 1 .25',
    'Colour drift | p.colPos ramp 1 1',
    'Softening sway | p.soften sin 1 .2',
    'Turn | m.roll ramp 1 6.2832',
  ],
  hyperbolic:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Line pulse | p.lineW sin 4 .01',
    'Wander view | p.viewX sin 1 .4; p.viewY sin 2 .3',
    'Motif breathe | p.motifSize sin 2 .1',
  ],
  iridescent:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Thickness breathe | p.thick sin 2 60',
    'Light sweep | p.lightAngle sin 1 .8',
    'Tilt sway | p.tilt sin 1 .2',
    'Warp sway | p.warp sin 2 .3',
  ],
  reactDiff:[
    'Colour drift | p.offset ramp 1 1',
    'Edge breathe | p.level sin 2 .04',
    'Emboss swell | p.emboss swell 1 .4',
    'Kick | m.zoom kick 4 .04',
    'Slow turn | m.roll ramp 1 6.2832',
    'Ripple | m.ripple sin 1 .01; p.colSpan sin 2 .3',
  ],
  slimeMould:[
    'Colour drift | p.offset ramp 1 1',
    'Exposure breathe | p.exposure sin 2 .8',
    'Contrast pulse | p.contrast sin 4 .25',
    'Kick | m.zoom kick 4 .04',
    'Slow turn | m.roll ramp 1 6.2832',
    'Ripple | m.ripple sin 1 .01; p.colSpan sin 2 .3',
  ],
  guilloche:[
    'Fan | p.spread sin 1 .08',
    'Tighten | p.twist sin 2 1.2',
    'Etch | p.width swell 2 .004',
    'Ink roll | p.offset ramp 1 1',
    'Flutter | p.depth sin 3 .07',
    'Downbeat | m.zoom kick 4 .06',
  ],
  ribbonLoom:[
    'Flex | p.bend sin 1 .1',
    'Tilt | p.angle sin 1 .35',
    'Glint | p.shine sin 2 .3',
    'Dye bath | p.offset ramp 1 1',
    'Stretch | p.density sin 1 .6',
    'Snap | p.width kick 4 .12',
  ],
  signalOrchard:[
    'Inhale | p.size sin 1 .06',
    'Scatter | p.radius sin 2 .12',
    'Cut | p.gap swell 1 .35',
    'Spectrum | p.offset ramp 1 1',
    'Bounce | p.pulse sin 3 .13',
    'Thump | p.size kick 4 .08',
  ],
  underworld:[
    'Kindle | p.light aBass 1 .26','Valley | p.opening sin 1 .11','Surge | p.horizon sin 2 .046',
    'Echo | p.height aMid 1 .08','Passage | p.travel sin 1 .09','Beacon | p.light aOnset 1 .39',
  ],
  phantomAir:[
    'Conjure | p.power aOnset 1 .36','Smoke | p.fog aBass 1 .35','Flare | p.size aTreble 1 .24',
    'Tide | p.level sin 1 .08','Orbit pulse | p.radius aBass 1 .065','Crosswind | p.wind sin 2 .19',
  ],
  charnelBank:[
    'Ignition | p.light aOnset 1 .52','Subsidence | p.floorY aBass 1 -.12','Rift | p.gap sin 1 .09',
    'Tremor | p.tilt aMid 1 .22','Upheaval | p.rise sin 2 .15','Drift | p.travel sin 1 .08',
  ],
  drownedKeep:[
    'Window glow | p.windows aMid 1 .24','Rain | p.chop aTreble 1 .41','Flood | p.shore sin 1 .045',
    'Dusk | p.mist sin 1 .17','Backwash | p.water sin 2 .14','Gust | p.wind sin 1 .22',
  ],
  sunReliquary:[
    'Radiance | p.length aBass 1 .104; p.light aOnset 1 .39','Breath | p.radius sin 1 .054',
    'Waver | p.angle sin 1 .036','Fade | p.eclipse sin 2 .14','Pendulum | p.sway sin 1 .15','Flares | p.length kick 4 .14',
  ],
  relicBearer:[
    'Strike | p.splay aBass 1 .06; p.spark aOnset 1 .46','Brandish | p.pitch sin 2 .065',
    'Reach | p.bend sin 1 .12','Prayer | p.spread aMid 1 .43','Glint | p.spark kick 4 .48','Guard | p.splay sin 1 .08',
  ],
  vigil:[
    'Beat light | p.light aOnset 1 .27','Breeze | p.sway sin 2 .23','Rise | p.horizon sin 1 .065',
    'Depth | p.depth sin 1 .22','Mist | p.mist aMid 1 .38','Arch | p.arc sin 1 .12',
  ],
  stormGround:[
    'Bass light | p.pool aBass 1 .105','Wind | p.wind sin 2 .25','Eclipse | p.phase sin 1 .22',
    'Turn | p.curl sin 1 .65','Wake | p.focus sin 1 .23','Clear | p.weave sin 2 .3',
  ],
  thornWings:[
    'Bass lift | p.arch aBass 1 .085','Strain | p.span sin 2 .14','Fan | p.drop sin 1 .23',
    'Unravel | p.tear sin 1 .27','Pulse | p.web kick 4 .2','Shiver | p.skew sin 4 .12',
  ],
  boneOracle:[
    'Voice | p.jaw aMid 1 .21; p.fire aOnset 1 .25','Howl | p.jaw kick 4 .18','Raise | p.height sin 1 .1',
    'Heat | p.fire sin 3 .21','Crown | p.flare sin 1 .12','Glaze | p.bone sin 1 .2',
  ],
  watchBriar:[
    'Treble pupils | p.pupil aTreble 1 .265','Watch | p.gaze sin 1 .2','Orbit | p.angle sin 1 .08',
    'Open | p.size kick 4 .04','Tangle | p.twigs sin 2 .27','Surround | p.radius sin 1 .17',
  ],
  forkFire:[
    'Beat strike | p.charge aOnset 1 .95','Split | p.fork sin 1 .26','Swell | p.width sin 2 .012',
    'Whip | p.bend sin 3 .1','Signal | p.charge kick 4 .62','Swing | p.tilt sin 1 .45',
  ],
  kineticStamps:[
    'Open | p.radius sin 1 .23','Flex | p.hinge sin 2 .3','Heavy | p.weight sin 4 .25',
    'Flare | p.size kick 4 .17','Sweep | p.tilt sin 2 .08','Recolour | p.offset sin 1 .16',
  ],
  registration:[
    'Acquire | p.target sin 2 .1','Inset | p.margin sin 1 .04','Relay | p.trace sin 2 .24',
    'Thicken | p.line kick 4 .006','Slide | p.rail sin 1 .1','Crop | p.bracket sin 2 .12',
  ],
  flowField:[
    'Breathe | p.fieldScale sin 1 .2',
    'Gusts | p.wind swell 1 .8',
    'Colour drift | p.offset ramp 1 1',
    'Grow | p.length sin 2 .3',
    'Turn | p.wind hold 1 .9; p.windAngle ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; p.width kick 4 .02',
  ],
  gradLens:[
    'Slide | p.l1Y sin 1 .1; p.l2Y sin 1 .08',
    'Grow | p.l2Size swell 1 .15',
    'Colour drift | p.offset ramp 1 1',
    'Flip pulse | p.l2Amt sin 2 .3',
    'Wander | p.l2X sin 1 .15; p.l3X sin 1 -.12',
    'Kick | m.zoom kick 4 .04',
  ],
  markerVortex:[
    'Twist sway | p.twist sin 1 .25',
    'Wander | p.cx sin 1 .12; p.cy sin 1 .08',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .05',
    'Tilt swing | p.tilt sin 1 .35; p.squash sin 1 .12',
    'Swell | p.markW sin 2 .1; p.lumpy sin 2 .25',
  ],
  liquidChrome:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Horizon sway | p.horizon sin 1 .25',
    'Tint drift | p.tintPos ramp 1 1',
    'Swell | p.rippleAmp sin 2 .15; p.size sin 2 .02',
    'Thicken | p.viscosity sin 1 .2',
  ],
  molten:[
    'Slow turn | p.turn ramp 1 6.2832',
    'Melt | p.melt swell 1 .4',
    'Light sweep | p.lightAngle ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Bob | g.elev sin 1 .12',
    'Stain drift | p.stainB sin 1 .08',
  ],
  ferrofluid:[
    'Orbit | m.orbit ramp 1 6.2832',
    'Kick | m.zoom kick 4 .05; m.bright kick 4 .06',
    'Bob | g.elev sin 1 .12',
    'Sharpen | p.sharp sin 2 .4',
    'Studio drift | p.envPos ramp 1 1',
    'Spike swell | p.spikeH sin 2 .1',
  ],
  cymatics:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Sign sway | p.sign sin 1 .6',
    'Width pulse | p.width sin 4 .006',
    'Hop swell | p.hop sin 2 .3',
  ],
  eclipse:[
    'Drift | m.roll sin 1 .25',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Halo breathe | p.halo sin 2 .04',
    'Fringe pulse | p.fringe sin 4 .01',
    'Streak swell | p.streaks sin 1 .3',
  ],
  gradBrush:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Reach breathe | p.wander sin 1 .15',
    'Size pulse | p.size sin 4 .02',
    'Rings swell | p.rings sin 2 .8',
  ],
  gradBlend:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Sway | p.sway sin 1 .15',
    'Size pulse | p.size sin 4 .015',
    'Reach breathe | p.wander sin 1 .06',
  ],
  opArt:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Warp swell | p.amp sin 1 .4',
    'Bulge breathe | p.bulge sin 1 .3',
    'Band breathe | p.freq sin 2 3',
  ],
  gyroid:[
    'Roll | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Wall breathe | p.thick sin 2 .04',
    'Seam flare | p.seams sin 4 .5',
    'Sun swing | p.sunAz sin 1 .6',
  ],
  jellyfish:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Pulse swell | p.pulse sin 1 .3',
    'Glow breathe | p.glow sin 2 .4',
    'Sway swell | p.sway sin 1 .2',
  ],
  marbling:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Swirl swell | p.swirl sin 1 1.5',
    'Rake breathe | p.rake sin 2 .2',
    'Drop breathe | p.dropSize sin 1 .05',
  ],
  prism:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Dispersion swell | p.disp sin 1 .06',
    'Beam sweep | p.beamAngle sin 1 .25',
    'Tilt rock | p.tilt sin 1 .3',
  ],
  strobe:[
    'Turn | m.roll ramp 1 6.2832',
    'Colour drift | p.colPos ramp 1 1',
    'Decay breathe | p.decay sin 1 3',
    'Duty sway | p.duty sin 2 .15',
    'Falloff pulse | p.falloff sin 1 .3',
    'Intensity swell | p.intensity sin 1 .3',
  ],
  particles:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04; m.bright kick 4 .06',
    'Colour drift | p.offset ramp 1 1',
    'Twinkle swell | p.twinkle sin 1 .3',
    'Glow breathe | p.glow sin 2 .3',
    'Size breathe | p.sizeMax sin 1 .004',
  ],
  texture:[
    'Kick | m.bright kick 4 .06',
    'Leak colour drift | p.leakPos ramp 1 1',
    'Grain swell | p.grain sin 1 .2',
    'Vignette breathe | p.vignette sin 2 .15',
    'Roll pulse | p.roll sin 1 .2',
    'Halftone breathe | p.dotSize sin 2 .15',
  ],
  glyphs:[
    'Spine breathe | p.panelSize sin 1 .04; p.symScale sin 1 .06',
    'Die colour sweep | p.panelPos ramp 1 1',
    'Colour drift | p.offset ramp 1 1',
    'Flicker swell | p.flicker sin 1 .2; p.tilt sin 1 .3',
    'Boil pulse | p.boil sin 2 .2; p.slip sin 1 .3',
    'Ray breathe | p.rayLen sin 1 .2; p.tone sin 1 .3',
  ],
  beadCoils:[
    'Turn | m.roll ramp 1 6.2832',
    'Kick | m.zoom kick 4 .04',
    'Colour drift | p.offset ramp 1 1',
    'Sway swell | p.sway sin 1 .04',
    'Size breathe | p.beadSize sin 2 .01',
    'Band shimmer | p.bandStep sin 1 .08',
  ],
  portal:[
    'Breathe | p.archW sin 1 .03; p.gateW sin 1 .04; p.glyphSize sin 2 .08',
    'Corridor pulse | p.depth sin 1 .03; p.light sin 2 .3',
    'Colour drift | p.offset ramp 1 1',
    'Stair climb | p.stairTop sin 1 .1; p.gateH sin 1 .08',
    'Kick | m.zoom kick 4 .04',
    'Horizon sway | p.vanish sin 1 .1; p.eyeLevel sin 1 .1',
  ],
  arcadeConsole:[
    'Orb pulse | p.orbSize sin 2 .03',
    'Swirl breathe | p.twist sin 1 2',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Meter surge | p.meterH sin 2 .008',
    'Glint swell | p.glint sin 1 .3',
  ],
  flora:[
    'Breeze | p.sway sin 1 .25',
    'Grow | p.size sin 1 .05',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Curl | p.bend sin 2 .3',
    'Branch breathe | p.branchAngle sin 1 .08',
  ],
  cutout:[
    'Float | p.y sin 1 .03',
    'Drift | p.x sin 1 .05',
    'Pulse | p.size sin 2 .03',
    'Rock | p.rot sin 1 .08',
    'Kick | m.zoom kick 4 .03',
    'Tint drift | p.tintPos ramp 1 1',
  ],
  dripCurtain:[
    'Glow pulse | p.glow sin 2 .4',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Grain swell | p.wave sin 1 .06',
    'Run stretch | p.runLen sin 1 .15',
    'Patch breathe | p.patchSize sin 1 .08',
  ],
  ribbons:[
    'Wave swell | p.wave sin 1 .03',
    'Width breathe | p.width sin 2 .02',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Sheen pulse | p.sheen sin 2 .3',
    'Sway | p.angle sin 1 .15',
  ],
  drops:[
    'Size breathe | p.size sin 2 .008',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Stretch pulse | p.stretch sin 2 .4',
    'Gloss pulse | p.gloss sin 2 .3',
    'Wander focus | p.focusX sin 1 .15; p.focusY sin 2 .1',
  ],
  gems:[
    'Bob swell | p.bob sin 1 .015',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Glow pulse | p.glow sin 2 .3; p.polyGlow sin 2 .6',
    'Lean sway | p.lean sin 1 .2',
    'Tilt rock | p.tiltX sin 1 .2',
  ],
  mask:[
    'Gaze wander | p.lookX sin 1 .3',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Lash flutter | p.lashCurl sin 4 1.2',
    'Pout pulse | p.pout sin 2 .12',
    'Crest sway | p.crestCurl sin 1 .25',
  ],
  inkPaint:[
    'Boil swell | p.boil sin 2 .2',
    'Colour drift | p.offset ramp 1 1',
    'Kick | m.zoom kick 4 .03',
    'Curl sway | p.curl sin 1 .3',
    'Paint breathe | p.swashW sin 2 .02',
    'Wander focus | p.focusX sin 1 .1; p.focusY sin 2 .08',
  ],
  specimen:[
    'Recut faster | p.change sin 2 .15',
    'Kick | m.zoom kick 4 .03; m.bright kick 4 .05',
    'Wire fade | p.wireInk sin 2 .15',
    'Breathing margin | p.margin sin 1 .015',
    'Line pulse | p.line sin 4 .4',
    'Streak storm | p.streaks sin 4 .3',
  ],
  carvedRelief:[
    'Melt drift | p.melt sin 1 .1',
    'Swing light | p.lightAngle sin 1 .6',
    'Breathe | p.bevelH sin 2 .25',
    'Kick | m.zoom kick 4 .03',
    'Colour drift | p.offset ramp 1 1',
    'Halo pulse | p.halo sin 2 .2',
  ],
  pictureDust:[
    'Reach pulse | p.amount sin 2 .4',
    'Turbulence swell | p.turb sin 1 .3',
    'Wind swing | p.wind sin 1 .6',
    'Depth breathe | p.depth sin 1 .5',
    'Zoom drift | m.zoom sin 1 .08',
    'Beat kick | m.zoom kick 4 .05',
  ],
  attractors:[
    'Tilt sway | p.tilt sin 1 .4',
    'Size breathe | p.scale sin 2 .12',
    'Trail stretch | p.gap sin 1 1.5',
    'Brightness pulse | p.bright sin 4 .25',
    'Colour drift | p.offset ramp 1 1',
    'Beat kick | m.zoom kick 4 .05',
  ],
  fxPigment:[
    'Pressure | p.relief aBass 1 .35','Stroke | p.angle sin 1 .1','Pool | p.wet sin 2 .28',
    'Coarsen | p.size kick 4 .18','Scuff | p.dry aTreble 1 .4','Resolve | p.amount sin 1 .18',
  ],
  fxDust:[
    'Reach pulse | p.amount sin 2 .4',
    'Original fade | p.under sin 1 .3',
    'Turbulence swell | p.turb sin 1 .3',
    'Wind swing | p.wind sin 1 .6',
    'Spin | m.roll ramp 1 6.2832',
    'Beat kick | m.zoom kick 4 .05',
  ],
  fxKaleido:[
    'Turn | m.roll ramp 1 6.2832',
    'Segment steps | p.segments step 4 6',
    'Breathe zoom | p.scale sin 2 .3',
    'Twist sway | p.twist sin 1 1.2',
    'Wander centre | p.cx sin 1 .3; p.cy sin 2 .2',
    'Beat kick | m.zoom kick 4 .06',
  ],
  fxPixel:[
    'Size breathe | p.cell sin 2 .015',
    'Size steps | p.cell step 4 .03',
    'Glow pulse | p.glow swell 4 .5',
    'Level steps | p.levels step 4 6',
    'Gap pulse | p.gap sin 2 .3',
    'Beat crunch | p.cell kick 8 .03',
  ],
  fxRgb:[
    'Pulse | p.amount sin 2 .02',
    'Beat hit | p.amount kick 8 .05',
    'Angle sweep | p.angle ramp 1 6.2832',
    'Glitch bursts | p.slices gate 4 .6',
    'Wobble swell | p.wobble swell 2 .6',
    'Noise jitter | p.amount noise 4 .03',
  ],
  fxDisplace:[
    'Amount breathe | p.amount sin 2 .06',
    'Beat warp | p.amount kick 8 .12',
    'Scale drift | p.scale sin 1 1',
    'Angle turn | p.angle ramp 1 6.2832',
    'Centre wander | p.cx sin 1 .4; p.cy sin 2 .3',
    'Warp gate | p.amount gate 4 .1',
  ],
  fxWire:[
    'Warp breathe | p.warp sin 2 .25',
    'Beat facets | p.warp kick 4 .4',
    'Line pulse | p.line swell 2 .3',
    'Shape sweep | p.shape sin 1 .15',
    'Cell steps | p.cells step 4 .15',
    'Tilt sway | p.tilt sin 1 .25; p.angle sin 1 .1',
  ],
  textEcho:[
    'Fan sweep | p.angle sin 1 .1',
    'Accordion | p.spacing sin 2 .25',
    'Wave | p.wave swell 1 .3',
    'Twister | p.swirl sin 1 .3',
    'Beat | p.tsize kick 4 .06; p.glow kick 4 .25; m.bright kick 4 .15',
    'Spin out | m.roll sin 1 .3; m.zoom sin 2 .1',
  ],
  textNeon:[
    'Hum | p.glow sin 4 .1; p.glowSize sin 2 .1',
    'Power surge | p.glow kick 8 .25; m.bright kick 8 .2',
    'Bad wiring | p.flicker swell 1 .6; m.panX noise 16 .005',
    'Colour cycle | m.hue ramp 1 1',
    'Swaying sign | m.roll sin 1 .06; m.panY sin 2 .03',
    'Night drive | m.bulge sin 1 .3; m.zoom sin 1 .1; m.ripple swell 4 .01',
  ],
  textGlitch:[
    'Escalate | p.amount swell 1 .5; p.rgb swell 1 .4',
    'Data burst | p.rgb kick 8 .3; m.panX step 16 .05',
    'Scan roll | p.scan sin 2 .4',
    'Crunch | m.pixel gate 8 .012',
    'VHS warp | m.ripple sin 1 .03; m.bulge sin 1 .2',
    'Jump cuts | m.zoom step 8 .2; m.roll step 8 .1; m.hue step 8 .3',
  ],
  textRing:[
    'Gyro | p.tilt sin 1 .2; p.lean sin 1 .15 .25',
    'Breathing ring | p.radius sin 2 .12',
    'Wobble | p.wobble swell 2 .4',
    'Shine | p.spark kick 4 .3; p.chrome sin 1 .2',
    'Fly-around | m.orbit ramp 1 6.2832; g.elev sin 2 .1',
    'Kaleido | m.kal hold 1 6; m.roll ramp 1 6.2832',
  ],
  textHalftone:[
    'Dot pulse | p.gain sin 2 .2',
    'Rotate screen | p.rot sin 1 .2',
    'Misregistration | p.misreg swell 2 .3',
    'Ripple | p.ripple swell 1 .4',
    'Cell zoom | p.cell sin 1 .1; m.zoom sin 1 .08',
    'Press wobble | m.roll sin 1 .1; m.bulge sin 2 .2',
  ],
  textDissolve:[
    'Wind shift | p.angle sin 1 .1',
    'Turbulence | p.turb sin 2 .2; p.flow sin 1 .2',
    'Ember flare | p.ember kick 4 .25; p.sparkle kick 4 .3',
    'Rise and fall | p.rise sin 1 .3',
    'Heat haze | m.ripple sin 4 .01; m.bulge sin 1 .15',
    'Swirl away | m.swirl sin 1 1.5; m.zoom sin 1 .08',
  ],
  textSynth:[
    'Sunrise | p.sunY sin 1 .2; p.sunSize sin 1 .1',
    'Horizon bob | p.horizon sin 2 .06; p.textY sin 2 .05 .25',
    'Grid pulse | p.gridGlow kick 4 .3; m.bright kick 4 .1',
    'Chrome shimmer | p.chromeBands sin 1 .2',
    'VHS | m.ripple sin 2 .01; m.panX noise 16 .004; m.pixel gate 8 .006',
    'Title punch | p.tsize kick 4 .05; m.zoom kick 4 .05',
  ],
  textBloom:[
    'Puff | p.inflate sin 2 .3; p.depth sin 1 .15',
    'Flag | p.wave swell 1 .5',
    'Twist | p.twist dwell 1 .25',
    'Arc bend | p.bend swell 1 .5',
    'Colour wash | p.coordX sin 1 .2; p.idStep sin 2 .2',
    'Showcase orbit | m.orbit sin 1 .6; g.elev sin 2 .08; m.zoom sin 1 .06',
  ],
  wordWarp:[
    'Deep breath | p.radius sin 1 .12; p.breathe sin 2 .3',
    'Corkscrew | p.twist sin 1 .2; m.roll sin 1 .4',
    'Bass drop | m.zoom kick 8 .1; p.pop kick 8 .3; m.bulge kick 8 .2',
    'Hyperdrive | p.streakAmt swell 2 .3; p.core swell 2 .3; m.swirl sin 1 1.2',
    'Strobe flicker | p.flicker swell 1 .6; m.bright kick 16 .2',
    'Kaleido tunnel | m.kal hold 1 6; m.roll ramp 1 6.2832',
  ],
  textMarquee:[
    'Pulse rows | p.tsize kick 4 .08; m.bright kick 4 .12',
    'Tilt sway | p.angle sin 1 .12',
    'Lean | p.skew sin 2 .3',
    'Wave in | p.wave swell 1 .5',
    'Drum roll | p.curve sin 1 .4; m.zoom sin 1 .06',
    'Colour run | p.rowHue sin 1 .2; m.hue ramp 1 1',
  ],
  textTopo:[
    'Breathing lines | p.spacing sin 2 .15',
    'Ink swell | p.lineW sin 1 .3',
    'Tremor | p.warp swell 1 .4; p.warpScale sin 1 .1',
    'Beat rings | p.glow kick 4 .3; p.lineW kick 4 .2; m.bright kick 4 .1',
    'Map drift | m.panX sin 1 .05; m.panY sin 1 .04 .25; m.roll sin 1 .05',
    'Colour tide | p.colorPer sin 1 .15; m.hue ramp 1 1',
  ],
  textReveal:[
    'Soft focus | p.glow sin 2 .3',
    'Bouncy | p.bounce swell 1 .5',
    'Travel more | p.dist sin 1 .3',
    'Beat punch | m.zoom kick 4 .06; m.bright kick 4 .12',
    'Hand-held | m.panX noise 4 .01; m.panY noise 4 .01; m.roll noise 4 .02',
    'Colour steps | p.colorStep sin 1 .2; m.hue step 4 .25',
  ],
  liquidType:[
    'Breathe | p.puff sin 1 .25; m.zoom sin 1 .03',
    'Pour | p.sway sin 1 .5; p.liquid sin 2 .3',
    'Turn to metal | p.stuff tri 1 .5; p.gloss sin 1 .3',
    'Change colours | p.ink ramp 1 1',
    'Jolt on the beat | p.puff kick 4 .5; p.gloss kick 4 .8',
    'Float | m.panY sin 1 .04; m.roll sin 1 .04',
  ],
  textDrip:[
    'Ooze | p.goo sin 2 .3; p.width sin 2 .15',
    'Long drips | p.len swell 1 .4',
    'Melt | p.wobble swell 1 .5',
    'Shine | p.gloss sin 2 .3; p.bevel sin 1 .2',
    'Heat haze | m.ripple sin 4 .01; m.bulge sin 1 .15',
    'Heartbeat | m.bright kick 4 .12; m.zoom kick 4 .04',
  ],
};
function parseMotion(str){
  const bar = str.indexOf('|');
  return {name:str.slice(0, bar).trim(), mods:str.slice(bar + 1).split(';').map(s=>s.trim()).filter(Boolean).map(s=>{
    const [tgt, wave, cyc, amt, ph] = s.split(/\s+/);
    return {tgt, wave, cyc:+cyc || 1, amt:+amt || 0, ph:+(ph || 0), on:true};
  })};
}
const MOTION_BANKS = {};
for(const sc of Object.keys(MOTION_DEFS)) MOTION_BANKS[sc] = MOTION_DEFS[sc].map(parseMotion)
  .map(s=>({name:s.name, mods:s.mods.filter(m=>tgtInfo(sc, m.tgt) && WAVES[m.wave])}));

/* user motion sets, per visualizer, kept in this browser */
const MO_KEY = 'gradientForms.userMotions.v1';
let USER_MO = {};
try{ USER_MO = JSON.parse(localStorage.getItem(MO_KEY) || '{}') || {}; }catch(e){ USER_MO = {}; }
function saveUserMo(){ try{ localStorage.setItem(MO_KEY, JSON.stringify(USER_MO)); return true; }catch(e){ return false; } }
function motionList(scene){ return (MOTION_BANKS[scene] || []).concat((USER_MO[scene] || []).map(u=>Object.assign({}, u, {user:true}))); }
function motionFromSet(scene, idx, on){
  const L = motionList(scene), i = Math.max(0, Math.min(L.length - 1, idx|0)), e = L[i];
  return {on:!!on, set:i, mods: e ? clone(e.mods) : []};
}
function sanitizeMotion(scene, mo){
  if(!mo || !Array.isArray(mo.mods)) return motionFromSet(scene, 0, false);
  mo.mods = mo.mods.filter(m=>m && tgtInfo(scene, m.tgt) && WAVES[m.wave]);
  mo.set = Math.max(0, Math.min(motionList(scene).length - 1, mo.set|0)); mo.on = !!mo.on;
  return mo;
}

/* runtime: master gain fades motion in and out; sets cross-fade when Morph is on */
let moGain = 0, moFade = null, moLast = performance.now();
const moMeters = [];
function stepMotion(now){
  const dt = Math.min(.1, (now - moLast)/1000); moLast = now;
  const want = S && S.mo && S.mo.on ? 1 : 0;
  const rate = 1/(SETTINGS.morph ? Math.max(.25, Math.min(3, SETTINGS.morphDur)) : .35);
  moGain = want > moGain ? Math.min(want, moGain + dt*rate) : Math.max(want, moGain - dt*rate);
  if(moFade){ moFade.k = Math.min(1, (now - moFade.t0)/moFade.dur); if(moFade.k >= 1) moFade = null; }
}
function finishMotionFade(){ moFade = null; moGain = S && S.mo && S.mo.on ? 1 : 0; }
function motionOffsets(st, ph){
  const out = {p:{}, g:{}, m:{}};
  if(!st || !st.mo) return out;
  const isAct = st === activeState(), G = isAct ? moGain : (st.mo.on ? 1 : 0);
  if(G <= 0) return out;
  const add = (mods, w)=>{
    if(!mods || w <= 0) return;
    mods.forEach((m, i)=>{
      if(!m.on) return;
      const o = out[m.tgt[0]], id = m.tgt.slice(2); if(!o) return;
      o[id] = (o[id] || 0) + m.amt*modWave(m, i, ph)*w;
    });
  };
  const e = G*G*(3 - 2*G);
  if(moFade && isAct){ const k = moFade.k*moFade.k*(3 - 2*moFade.k); add(st.mo.mods, e*k); add(moFade.from, e*(1 - k)); }
  else add(st.mo.mods, e);
  return out;
}
// returns obj with offsets applied (fraction of each slider's range), or obj itself when nothing moves
function motionApply(obj, defs, off, isGlobal){
  let res = obj;
  for(const d of defs){
    const o = off[d[0]]; if(o === undefined) continue;
    if(res === obj) res = Object.assign({}, obj);
    let v = +obj[d[0]] + o*(d[3] - d[2]);
    if(!(isGlobal && d[0] === 'azim')) v = Math.max(d[2], Math.min(d[3], v));
    if(d[6] === I) v = Math.round(v);
    res[d[0]] = v;
  }
  return res;
}
function setMotionUniforms(loc, mm){
  const mv = k => (mm[k] || 0) + (MCH[k].base || 0);
  const f = (n, v)=>{ if(loc[n] !== undefined) gl.uniform1f(loc[n], v); };
  f('uMZoom', mv('zoom')); f('uMOrbit', mv('orbit')); f('uMRoll', mv('roll')); f('uMSwirl', mv('swirl'));
  f('uMBulge', mv('bulge')); f('uMRipple', mv('ripple')); f('uMRippleF', mv('rippleF')); f('uMKal', mv('kal'));
  f('uMPixel', Math.max(0, mv('pixel'))); f('uMHue', mv('hue')); f('uMBright', mv('bright'));
  if(loc.uMPan !== undefined) gl.uniform2f(loc.uMPan, mv('panX'), mv('panY'));
}
function updateMotionMeters(ph){
  if(!moMeters.length) return;
  const live = S && S.mo && S.mo.on;
  for(const r of moMeters){
    let v = r.m.on && live ? modWave(r.m, r.i, ph) : 0;
    if(UNI_WAVES.has(r.m.wave)){ r.el.style.left = '0'; r.el.style.width = (Math.max(0, Math.min(1, v))*100).toFixed(1) + '%'; }
    else { v = Math.max(-1, Math.min(1, v)); r.el.style.left = (50 + Math.min(0, v)*50).toFixed(1) + '%'; r.el.style.width = (Math.abs(v)*50).toFixed(1) + '%'; }
  }
}

/* actions */
function loadMotion(idx){
  const L = motionList(S.scene); if(idx < 0 || idx >= L.length) return;
  const was = S.mo && S.mo.on ? S.mo.mods : null;
  S.mo = {on:true, set:idx, mods:clone(L[idx].mods)};
  moFade = was && SETTINGS.morph ? {from:was, t0:performance.now(), dur:Math.max(50, SETTINGS.morphDur*1000), k:0} : null;
  buildPanel(); saveHashSoon();
}
function setMotionOn(on){
  S.mo.on = !!on;
  const t = document.getElementById('moTog'); if(t) t.checked = S.mo.on;
  const sec = document.getElementById('moList'); if(sec) sec.classList.toggle('paused', !S.mo.on);
  saveHashSoon();
}

/* panel section */
function buildMotionSection(){
  const sec = section('Motion', false);
  const L = motionList(S.scene), mo = S.mo, cur = mo.set|0;
  const keyFor = i => i < 9 ? String(i + 1) : (i === 9 ? '0' : '');
  const targets = motionTargets(S.scene), groups = {};
  for(const t of targets) (groups[t.group] || (groups[t.group] = [])).push(t);
  sec.innerHTML = `
    <div class="morphRow"><label class="tog"><input type="checkbox" id="moTog" ${mo.on ? 'checked' : ''}> Motion on</label></div>
    <div class="audioRow"><div class="btns"><button id="auMic" class="${AUDIO.kind === 'mic' ? 'on' : ''}">Microphone</button><button id="auFile" class="${AUDIO.kind === 'file' ? 'on' : ''}">Audio file…</button><button id="auStop" ${AUDIO.pending || audioActive() ? '' : 'disabled'}>Stop</button><input type="file" id="auIn" accept="audio/*" hidden></div>
      <div class="aumeters" aria-hidden="true">${['bass','mid','treble','onset'].map(k=>`<span title="${k === 'onset' ? 'beat hits' : k}"><i data-b="${k}"></i></span>`).join('')}</div>
      <div class="hint" id="auMsg">${AUDIO.pending ? audioPendingMessage(AUDIO.pending) : audioActive() ? (AUDIO.kind === 'mic' ? 'Listening to the microphone.' : AUDIO.el.paused ? 'Your audio file plays with the timeline.' : 'Playing your audio file (looped).') + ' Pick an <b>Audio: …</b> wave on any transform, or <a href="#" id="auPulse">add a bass pulse</a>.' : 'Drive motion from sound: start the microphone or an audio file, then pick an <b>Audio: …</b> wave on a transform. Exports keep the loop, unless you bake the file\'s motion or include its sound there.'}</div></div>
    <div class="bank" id="moBank">${L.map((e, i)=>`<button data-i="${i}" class="${i === cur ? 'on' : ''}${e.user ? ' user' : ''}" title="${esc(e.name)}${keyFor(i) ? ' (shift + ' + keyFor(i) + ')' : ''}">${keyFor(i) ? `<kbd>⇧${keyFor(i)}</kbd>` : ''}<span>${esc(e.name)}</span></button>`).join('')}</div>
    <div class="moList${mo.on ? '' : ' paused'}" id="moList"></div>
    <select id="moAdd" aria-label="Add a transform"><option value="">+ Add a transform…</option>${Object.entries(groups).map(([g, ts])=>`<optgroup label="${esc(g)}">${ts.map(t=>`<option value="${t.tgt}">${esc(t.label)}</option>`).join('')}</optgroup>`).join('')}</select>
    <div class="saveRow">
      <input type="text" id="moName" placeholder="Name for a new motion set" maxlength="40">
      <button id="moSave">Save new</button>
    </div>
    <div class="btns">${L[cur] && L[cur].user ? '<button id="moOver">Overwrite this set</button><button id="moDel">Delete</button>' : ''}</div>
    <div class="hint" id="moMsg">Each transform adds a wave on top of the preset, a whole number of cycles per loop; the sliders above keep their values. With Morph on, sets cross-fade.</div>`;
  sec.querySelector('#moTog').onchange = e=>setMotionOn(e.target.checked);
  sec.querySelectorAll('#moBank button').forEach(b=>b.onclick = ()=>loadMotion(+b.dataset.i));
  const list = sec.querySelector('#moList');
  moMeters.length = 0;
  if(!mo.mods.length){ const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'No transforms in this set yet. Add one below.'; list.appendChild(h); }
  mo.mods.forEach((m, i)=>{
    const info = tgtInfo(S.scene, m.tgt); if(!info) return;
    const row = document.createElement('div'); row.className = 'mod' + (m.on ? '' : ' off');
    row.innerHTML = `<div class="mh"><input type="checkbox" ${m.on ? 'checked' : ''} aria-label="Use this transform"><span title="${esc(info.label)} (${esc(info.group)})">${esc(info.label)}</span><button class="x" title="Remove" aria-label="Remove">×</button></div>
      <div class="mb"><select aria-label="Wave shape">${Object.entries(WAVES).map(([k, v])=>`<option value="${k}"${k === m.wave ? ' selected' : ''}>${v}</option>`).join('')}</select>
        <label class="cy" title="Cycles per loop">×<input type="number" min="1" max="64" step="1" value="${Math.max(1, Math.round(m.cyc || 1))}" aria-label="Cycles per loop"></label>
        <input type="range" min="${info.amin}" max="${info.amax}" step="${info.astep}" value="${m.amt}" aria-label="Amount"><span class="av">${fmt(m.amt, info.astep)}</span></div>
      <div class="meter"><i></i></div>`;
    const [cb, wv, cy, am] = [row.querySelector('.mh input'), row.querySelector('select'), row.querySelector('input[type=number]'), row.querySelector('input[type=range]')];
    cb.onchange = ()=>{ m.on = cb.checked; row.classList.toggle('off', !m.on); saveHashSoon(); };
    wv.onchange = ()=>{ m.wave = wv.value; saveHashSoon(); };
    cy.onchange = ()=>{ m.cyc = Math.max(1, Math.min(64, Math.round(+cy.value || 1))); cy.value = m.cyc; saveHashSoon(); };
    am.oninput = ()=>{ m.amt = +am.value; row.querySelector('.av').textContent = fmt(m.amt, info.astep); saveHashSoon(); };
    row.querySelector('.x').onclick = ()=>{ mo.mods.splice(i, 1); buildPanel(); saveHashSoon(); };
    moMeters.push({el:row.querySelector('.meter i'), m, i});
    list.appendChild(row);
  });
  // audio input
  function audioPendingMessage(kind){
    return kind === 'mic' ? 'Waiting for microphone access…' : 'Starting audio file…';
  }
  async function startInput(file){
    sec.querySelector('#auStop').disabled = false;
    sec.querySelector('#auMsg').textContent = audioPendingMessage(file ? 'file' : 'mic');
    try{ if(await audioStart(file)){ buildPanel(); tlRender(); } }
    catch(e){
      buildPanel();
      const msg = document.getElementById('auMsg');
      if(msg) msg.textContent = e.message;
    }
  }
  sec.querySelector('#auMic').onclick = ()=>startInput();
  const auIn = sec.querySelector('#auIn');
  sec.querySelector('#auFile').onclick = ()=>auIn.click();
  auIn.onchange = ()=>{ const f = auIn.files?.[0]; auIn.value = ''; if(f) startInput(f); };
  sec.querySelector('#auStop').onclick = ()=>{ audioStop(); buildPanel(); tlRender(); };
  const pulse = sec.querySelector('#auPulse');
  if(pulse) pulse.onclick = e=>{ e.preventDefault(); addAudioPulse(); buildPanel(); saveHashSoon(); };
  const sens = sliderRow(['audioGain','Sensitivity',0,AUDIO_GAIN_MAX,.05,1], SETTINGS, saveSettings);
  sens.id = 'auSens'; sens.title = 'How strongly everything reacts to the sound, beats included. 1 is normal, 0 is not at all';
  sec.querySelector('.aumeters').after(sens); adv(sens, !!(AUDIO.pending || audioActive()) || SETTINGS.audioGain !== 1);
  sec.querySelector('#moAdd').onchange = e=>{
    const info = tgtInfo(S.scene, e.target.value); if(!info) return;
    const [wave, cyc, amt] = info.def;
    mo.mods.push({tgt:info.tgt, wave, cyc, amt, ph:0, on:true});
    if(!mo.on) mo.on = true;
    buildPanel(); saveHashSoon();
  };
  // the transforms behind a set, one by one: shown while sound is on, since that is where a wave is picked
  for(const el of [list, sec.querySelector('#moAdd'), sec.querySelector('.saveRow'), sec.querySelector('#moMsg')]) adv(el, !!(AUDIO.pending || audioActive()));
  const msg = t=>{ sec.querySelector('#moMsg').textContent = t; };
  sec.querySelector('#moSave').onclick = ()=>{
    const inp = sec.querySelector('#moName');
    const list = USER_MO[S.scene] || (USER_MO[S.scene] = []);
    const name = inp.value.trim() || `Motion ${(MOTION_BANKS[S.scene] || []).length + list.length + 1}`;
    list.push({name, mods:clone(mo.mods)});
    const ok = saveUserMo();
    mo.set = (MOTION_BANKS[S.scene] || []).length + list.length - 1;
    buildPanel(); saveHashSoon();
    if(!ok){ const m = document.getElementById('moMsg'); if(m) m.textContent = 'Saved for this session only: this browser is blocking storage.'; }
  };
  saveOnEnter(sec.querySelector('#moName'), sec.querySelector('#moSave'));
  if(L[cur] && L[cur].user) sec.querySelector('#moOver').onclick = ()=>{
    const e = L[cur]; if(!e || !e.user) return;
    USER_MO[S.scene][cur - (MOTION_BANKS[S.scene] || []).length] = {name:e.name, mods:clone(mo.mods)}; saveUserMo(); msg(`Updated "${e.name}".`);
  };
  if(L[cur] && L[cur].user) sec.querySelector('#moDel').onclick = ()=>{
    const e = L[cur]; if(!e || !e.user) return;
    confirmDelete(sec.querySelector('#moDel'), ()=>{
      USER_MO[S.scene].splice(cur - (MOTION_BANKS[S.scene] || []).length, 1); saveUserMo();
      S.mo = motionFromSet(S.scene, Math.max(0, cur - 1), mo.on);
      buildPanel(); saveHashSoon();
    });
  };
}

