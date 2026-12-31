/* ============================================================================
   Layers: stack several visualizers (each a full state with its own preset,
   palette, text and motion) and composite them bottom to top. The panel edits
   the selected layer. Every layer runs a whole number of times per loop of the
   bottom layer, so the stack still loops seamlessly.
   ========================================================================== */
const BLENDS = ['Normal','Add','Screen','Multiply','Overlay','Soft light','Difference','Exclusion','Lighten','Darken',
  'Stencil: show below through this','Knockout: cut this out of below','Colour dodge'];
const LAYER_KEYS = ['blend','opacity','key','soft','kinv','scale','x','y','turn','flipX','flipY','rate','off','on','palLink','palTurn','mask','mPos','mX','mSize','mW','mSoft','mInv','lock','detail'];
const LAYER_DEFS = [
  ['opacity','Opacity',0,1,.01,1],
  ['key','Key out darks',0,1,.005,0],
  ['soft','Key softness',0,.5,.005,.05],
  ['kinv','Key out lights instead',0,1,1,0,B],
  ['scale','Scale',.1,3,.01,1],
  ['x','Offset X',-2,2,.005,0],
  ['y','Offset Y',-2,2,.005,0],
  ['rate','Loops per main loop',1,8,1,1,I],
  ['off','Time offset',0,1,.01,0],
  // a mask, in frame coordinates (y from -1 at the bottom to 1 at the top): the layer only shows inside it.
  // A panel is a rectangle measured in shares of the frame (x from -1 at the left to 1 at the right too), so a
  // layout of panels holds whatever the frame's shape
  ['mask','Mask: none · top · bottom · band · oval · panel',0,5,1,0,I],
  ['mPos','Mask edge / centre Y',-1,1,.005,0],
  ['mX','Mask centre X (oval, panel)',-2,2,.005,0],
  ['mSize','Mask size (band height, oval radius, panel height)',.02,2,.005,.6],
  ['mW','Mask width (panel)',.02,2,.005,1],
  ['mSoft','Mask softness',0,1,.005,.05],
  ['mInv','Invert mask',0,1,1,0,B],
];
const MASK_DETAIL = ['mPos','mX','mSize','mW','mSoft','mInv'];
// which mask settings matter for a mask kind (top/bottom: the edge; band: centre and height; oval: all but the width; panel: all)
const maskUses = (m, id) => m > 0 && (id !== 'mX' || m >= 4) && (id !== 'mSize' || m >= 3) && (id !== 'mW' || m === 5);
function newLayer(st, o){ return Object.assign({st, blend:2, opacity:1, key:.06, soft:.05, kinv:0, scale:1, x:0, y:0, turn:0, flipX:0, flipY:0, rate:1, off:0, on:true, palLink:0, palTurn:0, mask:0, mPos:0, mX:0, mSize:.6, mW:1, mSoft:.05, mInv:0, lock:false, detail:0}, o || {}); }
const BOTTOM = {blend:0, key:0};
function layerProps(l){ const o = {}; for(const k of LAYER_KEYS) if(l[k] !== undefined) o[k] = l[k]; if(l.track) o.track=cleanTrack(l.track);
  if(l.repeater) o.repeater=cleanRepeater(l.repeater);
  if(l.camera) o.camera=cleanCamera(l.camera);
  if(Number.isFinite(l.cameraDepth)) o.cameraDepth=Math.min(2,Math.max(0,l.cameraDepth));
  if(l.cameraFixed===true) o.cameraFixed=true;
  if(l.routes) o.routes=cleanRoutes(l.routes,l.st ? l.st.scene || l.st.s : l.vis);
  const perf=l.perf && cleanPerf(l.perf,l.st ? l.st.scene || l.st.s : l.vis);   // 09g3-performance.js
  if(perf) o.perf=perf;
  const formats=l.formats && cleanFormats(l.formats,l);
  if(formats) o.formats=formats;
  if(o.turn!==undefined) o.turn=Number.isFinite(o.turn)?Math.max(-180,Math.min(180,o.turn)):0;
  if(o.detail!==undefined && ![1,2,3].includes(o.detail)) o.detail=0;
  for(const k of ['flipX','flipY']) if(o[k]!==undefined) o[k]=o[k]===1?1:0;
  if(typeof l.label==='string' && l.label.trim()) o.label=l.label.trim().slice(0,48);
  for(const k of ['matteId','keyId','matte','displace','steer']) if(Number.isSafeInteger(l[k]) && l[k]>0) o[k]=l[k];
  if(o.displace){
    for(const key of ['warpX','warpY']) o[key]=Number.isFinite(l[key])?Math.max(-.5,Math.min(.5,l[key])):0;
    o.warpEdge=[0,1,2].includes(l.warpEdge)?l.warpEdge:1;
  }
  if(o.steer) cleanSteer(l,o);
  if(o.matte){
    o.matteLuma=l.matteLuma===1?1:0;
    o.matteInvert=l.matteInvert===1?1:0;
    o.matteBlur=Number.isFinite(l.matteBlur)?Math.max(0,Math.min(.025,l.matteBlur)):0;
  }
  return o;
}
// how large a layer's own picture is drawn (#299): name, and share of the frame's size (0: from its size on screen)
const DETAIL_CHOICES = [['Auto (from its size on screen)', 0], ['Full', 1], ['Half', .5], ['Quarter', .25]];
let LAYERS = [], ACTIVE = 0, CUR_SCENE = -1;
const layered = ()=> LAYERS.length > 1;
function masterLoop(){ return layered() ? +LAYERS[0].st.g.loop : +S.g.loop; }
function activeState(){ return LAYERS[ACTIVE] ? LAYERS[ACTIVE].st : S; }

/* starter scenes: layers reference a visualizer's preset bank; mo = motion set to switch on; p, g, txt and bg
   adjust the preset, and pal (a list of colours) gives the layer its own palette. A scene's aspect (width /
   height, one of the frame menu's values) switches the frame to it on load */
const SCENE_DEFS = [
  {name:'Neon over vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM, opacity:.6},
    {vis:'textNeon', preset:0, blend:2, key:0, bg:{mode:2}, txt:{str:'VORTEX'}, p:{tsize:1, tube:.04, glow:1.6}}]},
  {name:'Type window', layers:[
    {vis:'streaks', preset:0, ...BOTTOM, mo:4},
    {vis:'textDissolve', preset:0, blend:10, key:0, bg:{mode:2}, txt:{str:'WARP'}, p:{tsize:.95}}]},
  {name:'Storm in space', layers:[
    {vis:'cubeField', preset:0, ...BOTTOM},
    {vis:'electricCube', preset:0, blend:2, key:.05, soft:.05, scale:.8, mo:1}]},
  {name:'Synth sphere', layers:[
    {vis:'textSynth', preset:1, ...BOTTOM, txt:{str:'NIGHT\nDRIVE'}},
    {vis:'retroGrid', preset:0, blend:2, key:.04, soft:.04, scale:.34, y:.68}]},
  {name:'Kaleido lattice', layers:[
    {vis:'minimalLattice', preset:2, ...BOTTOM},
    {vis:'streaks', preset:2, blend:6, key:0, opacity:.7, mo:5}]},
  {name:'Rave stack', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'petalVortex', preset:3, blend:0, key:.08, soft:.05, mo:2},
    {vis:'textGlitch', preset:1, blend:11, key:0, bg:{mode:2}, txt:{str:'RAVE'}, p:{tsize:1.35}}]},
  {name:'Tinted specimens', layers:[
    {vis:'glyphSynth', preset:0, ...BOTTOM},
    {vis:'gradField', preset:0, blend:3, key:0}]},
  {name:'Sigil on gradient', layers:[
    {vis:'gradField', preset:4, ...BOTTOM},
    {vis:'sigil', preset:0, blend:0, key:0, bg:{mode:2}}]},
  {name:'Sand bloom', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'fxDust', preset:0, blend:0, key:0}]},
  {name:'Dust globe', layers:[
    {vis:'gradField', preset:4, ...BOTTOM},
    {vis:'pictureDust', preset:0, blend:2, key:0}]},
  {name:'Butterfly nebula', layers:[
    {vis:'eclipse', preset:1, ...BOTTOM},
    {vis:'attractors', preset:0, blend:2, key:0}]},
  {name:'Kaleido bloom flowers', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'fxKaleido', preset:1, blend:0, key:0}]},
  {name:'LED wall rave', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'fxPixel', preset:1, blend:0, key:0}]},
  {name:'Glitch fringe', layers:[
    {vis:'textGlitch', preset:0, ...BOTTOM},
    {vis:'fxRgb', preset:3, blend:0, key:0}]},
  {name:'Whirlpool sigil', layers:[
    {vis:'sigil', preset:0, ...BOTTOM},
    {vis:'fxDisplace', preset:2, blend:0, key:0, p:{amount:.35}}]},
  {name:'Wireframe tunnel', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'fxWire', preset:3, blend:0, key:0}]},
  {name:'Spotlit vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'gradField', preset:1, blend:5, key:0, opacity:.85,   // the old Spotlight mask preset, built from Radial pulse
      p:{scale:1.4, falloff:.45, falloffSoft:.7, fade:.4, orbit:.35, orbitCycles:1, flow:1, pulse:0}, pal:['#ffffff', '#9be7ff', '#ff9be0']}]},
  {name:'Ripple rings', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'shape', preset:3, blend:0, key:0}]},
  {name:'Halftone vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'lines', preset:2, blend:3, key:0, p:{spacing:.03}}]},
  {name:'Tunnel EQ', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'spectrum', preset:2, blend:2, key:0}]},
  {name:'Truchet glow', layers:[
    {vis:'gradField', preset:4, ...BOTTOM},
    {vis:'truchet', preset:5, blend:0, key:0}]},
  {name:'Comet over vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'lissajous', preset:4, blend:2, key:0}]},
  {name:'Feeding ground', layers:[
    {vis:'maw', preset:4, ...BOTTOM},
    {vis:'fxKaleido', preset:2, blend:0, key:0}]},
  {name:'Julia mandala', layers:[
    {vis:'julia', preset:1, ...BOTTOM},
    {vis:'fxKaleido', preset:0, blend:0, key:0}]},
  {name:'Glass vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'voronoi', preset:3, blend:2, key:0}]},
  {name:'Blob tunnel', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'metaballs', preset:3, blend:2, key:0}]},
  {name:'Fractal wormhole', layers:[
    {vis:'fractal', preset:4, ...BOTTOM},
    {vis:'streakTunnel', preset:0, blend:2, key:0}]},
  {name:'Droste bloom', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'fxDroste', preset:0, blend:0, key:0}]},
  {name:'Hyperbolic portal', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'hyperbolic', preset:5, blend:0, key:0}]},
  {name:'Bubbles over Julia', layers:[
    {vis:'julia', preset:0, ...BOTTOM},
    {vis:'iridescent', preset:1, blend:0, key:0}]},
  {name:'Ferro bloom', layers:[
    {vis:'ferrofluid', preset:0, ...BOTTOM},
    {vis:'fxKaleido', preset:0, blend:0, key:0}]},
  {name:'Singing soap', layers:[
    {vis:'iridescent', preset:0, ...BOTTOM},
    {vis:'cymatics', preset:4, blend:2, key:0}]},
  {name:'Eclipse over film', layers:[
    {vis:'iridescent', preset:0, ...BOTTOM},
    {vis:'eclipse', preset:5, blend:2, key:0}]},
  {name:'Collage window', layers:[
    {vis:'gradBrush', preset:4, ...BOTTOM},
    {vis:'gradBrush', preset:3, blend:0, key:0}]},
  {name:'Mirror corridor', layers:[
    {vis:'specimen', preset:0, ...BOTTOM},
    {vis:'fxRecut', preset:1, blend:0, key:0},
    {vis:'fxKaleido', preset:4, blend:0, key:0}]},
  {name:'Sheet over collage', layers:[
    {vis:'specimen', preset:3, ...BOTTOM},
    {vis:'specimen', preset:1, blend:3, key:0}]},
  {name:'Op pulse', layers:[
    {vis:'opArt', preset:2, ...BOTTOM},
    {vis:'opArt', preset:5, blend:2, key:0}]},
  {name:'Cathedral foam', layers:[
    {vis:'gyroid', preset:0, ...BOTTOM},
    {vis:'iridescent', preset:5, blend:0, key:0, bg:{mode:2}}]},
  {name:'Abyss glow', layers:[
    {vis:'gradField', preset:4, ...BOTTOM, opacity:.5},
    {vis:'jellyfish', preset:5, blend:2, key:0}]},
  {name:'Ebru veil', layers:[
    {vis:'marbling', preset:1, ...BOTTOM},
    {vis:'marbling', preset:5, blend:0, key:0}]},
  {name:'Spectral shards', layers:[
    {vis:'prism', preset:1, ...BOTTOM},
    {vis:'prism', preset:5, blend:2, key:0}]},
  {name:'Light painting', layers:[
    {vis:'lissajous', preset:0, ...BOTTOM},
    {vis:'fxTrails', preset:3, blend:0, key:0}]},
  {name:'Terminal jellies', layers:[
    {vis:'jellyfish', preset:0, ...BOTTOM},
    {vis:'fxDither', preset:4, blend:0, key:0}]},
  {name:'Thermal bloom', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'fxPoster', preset:2, blend:0, key:0}]},
  {name:'Neon outline', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'fxEdge', preset:3, blend:0, key:0}]},
  {name:'Strobe vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'strobe', preset:5, blend:2, key:0}]},
  {name:'Dust in the nave', layers:[
    {vis:'gyroid', preset:0, ...BOTTOM},
    {vis:'particles', preset:5, blend:2, key:0}]},
  {name:'Old film', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'texture', preset:1, blend:5, key:0}]},
  {name:'Arcade CRT', layers:[
    {vis:'retroGrid', preset:0, ...BOTTOM},
    {vis:'texture', preset:2, blend:4, key:0}]},
  {name:'Collage wall', layers:[
    {vis:'glyphs', preset:2, ...BOTTOM},
    {vis:'glyphs', preset:3, blend:0, key:0},
    {vis:'glyphs', preset:1, blend:0, key:0}]},
  {name:'Boiling collage', layers:[
    {vis:'glyphs', preset:2, ...BOTTOM},
    {vis:'glyphs', preset:3, blend:0, key:0},
    {vis:'glyphs', preset:1, blend:0, key:0},
    {vis:'fxBoil', preset:3, blend:0, key:0}]},
  {name:'Bead serpents', layers:[
    {vis:'glyphs', preset:2, ...BOTTOM},
    {vis:'beadCoils', preset:4, blend:0, key:0}]},
  {name:'Slit portrait', layers:[
    {vis:'glyphs', preset:2, ...BOTTOM},
    {vis:'glyphs', preset:1, blend:0, key:0},
    {vis:'fxSlit', preset:3, blend:0, key:0}]},
  // layer masks: three effects over one tunnel, each held to its own part of the frame
  {name:'Split horizon', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'fxWire', preset:3, blend:0, key:0, mask:1, mPos:.12, mSoft:.06},
    {vis:'fxPixel', preset:1, blend:0, key:0, mask:2, mPos:-.12, mSoft:.06},
    {vis:'fxRgb', preset:3, blend:0, key:0, mask:3, mPos:0, mSize:.28, mSoft:.04}]},
  // panels (Big left, two right): three Gradient blends bursts, each its own colours and ground. The big one is
  // centred on its panel's left edge and enlarged so it still covers the panel; the top right is a diamond of
  // droplets (three rings of tapered spokes); the bottom right is a few petals seen close up
  {name:'Blend panels', aspect:1.7778, layers:[
    {vis:'gradBlend', preset:5, ...BOTTOM, mask:5, mX:-1/3, mPos:0, mW:4/3, mSize:2, mSoft:0, x:-1, y:0, scale:1.4,
      p:{curl:5, strokes:1, size:.15, wander:.62, taper:.15, sway:.15}, g:{grain:.06}, pal:['#ff2d4f','#ff9db8','#ffd6e2','#ff9db8'], bg:{mode:0, c0:'#fbf6c8', c1:'#f6efb8'}},
    {vis:'gradBlend', preset:5, blend:0, key:0, mask:5, mX:2/3, mPos:.5, mW:2/3, mSize:1, mSoft:0, x:2/3, y:.5, scale:.5,
      p:{curl:3, strokes:3, size:.09, wander:.62, taper:.75, sway:.2}, pal:['#2fa8e0','#7fe3b5','#eaf69a','#7fe3b5'], bg:{mode:0, c0:'#f7c9c6', c1:'#f2bdba'}},
    {vis:'gradBlend', preset:5, blend:0, key:0, mask:5, mX:2/3, mPos:-.5, mW:2/3, mSize:1, mSoft:0, x:2/3, y:-.5, scale:.5,
      p:{curl:2, strokes:1, size:.42, wander:1.15, taper:.3, sway:.1, light:2.8}, pal:['#3540b0','#8c7de0','#e6dcf7','#8c7de0'], bg:{mode:0, c0:'#5a5fc8', c1:'#4c52bd'}}]},
  // an oval window onto a petal vortex, and neon edges on the streaks outside it
  {name:'Porthole', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'petalVortex', preset:0, blend:0, key:0, mask:4, mPos:.05, mSize:.55, mSoft:.12},
    {vis:'fxEdge', preset:3, blend:0, key:0, mask:4, mPos:.05, mSize:.6, mSoft:.1, mInv:1}]},
  // the totem kit (Roadmap 5): a two-tone ground (hard stops, split at the middle), a bulging grid above and
  // halftone below, a chip spine behind a white sigil totem (both already mirrored), sliced, smeared and seen
  // through an LED wall's aperture mask
  {name:'Altar totem', layers:[
    {vis:'gradField', preset:0, ...BOTTOM, p:{shape:0, angle:1.571, cy:-1, scale:.999, mirror:0, bands:0, flow:0}, g:{stopSoft:0}, pal:['#06404a', '#2a0f5c']},
    {vis:'fxWire', preset:1, blend:0, key:0, mask:1, mPos:.2, mSoft:.1},
    {vis:'texture', preset:4, blend:4, key:0, mask:2, mPos:-.2, mSoft:.1},
    {vis:'glyphs', preset:5, blend:0, key:0},
    {vis:'sigil', preset:4, blend:0, key:0},
    {vis:'fxRgb', preset:3, blend:0, key:0, opacity:.85},
    {vis:'fxBoil', preset:4, blend:0, key:0},
    {vis:'texture', preset:2, blend:4, key:0, opacity:.7}]},
  // the temple kit (Roadmap 6), square: a pink wall with a blue sun disc, seen down a checker room through a
  // stepped portal; a white totem stands in the doorway for the figure (until the image layer lands), with the
  // game console along the bottom and a band of rune tiles along the top, finished with a slight RGB split and
  // grain. The portal and console are already mirrored, so no kaleidoscope.
  {name:'Arcade portal', aspect:1, layers:[
    {vis:'gradField', preset:1, ...BOTTOM, p:{shape:1, cx:0, cy:.12, scale:3, mirror:1, bias:1, bands:2, offset:0, flow:0, pulse:0, falloff:0, fade:0}, g:{stopSoft:0, palScale:.5}, pal:['#ff8fc8', '#2f6bff']},
    {vis:'lines', preset:1, blend:0, key:0, bg:{mode:2}, p:{cy:.12, back:.3, roomFog:.25}},
    {vis:'portal', preset:0, blend:0, key:0, bg:{mode:2}, p:{floor:0}},
    {vis:'sigil', preset:4, blend:0, key:0, y:-.18, p:{size:.3, melt:0, copies:3}},
    {vis:'arcadeConsole', preset:5, blend:0, key:0},
    {vis:'glyphs', preset:4, blend:0, key:0, mask:1, mPos:.8, mSoft:.01},
    {vis:'fxRgb', preset:0, blend:0, key:0, opacity:.6},
    {vis:'texture', preset:0, blend:5, key:0, opacity:.8}]},
  // the pop-surreal kit (Roadmap 3): every layer shares the seven-colour Pop surreal palette, each colour
  // picked by its stop (k/7: 0 indigo, 1 teal, 2 moss, 3 hot pink, 4 blood red, 5 cyan, 6 cream). An indigo
  // drip curtain with hot-pink runs, a blood-red ribbon, a hot-pink mask with a teal crest, a halo of cyan
  // shards round it, and cream drops falling over it all.
  {name:'Pop-surreal tableau', layers:[
    {vis:'dripCurtain', preset:0, ...BOTTOM, pal:PALS.popSurreal, p:{curtainPos:0, runPos:3/7, grainPos:1/7, grainLinePos:2/7, offset:0}},
    {vis:'ribbons', preset:1, blend:0, key:0, bg:{mode:2}, pal:PALS.popSurreal, p:{frontPos:4/7, backPos:3/7, sheenPos:6/7, offset:0}},
    {vis:'mask', preset:2, blend:0, key:0, bg:{mode:2}, pal:PALS.popSurreal, p:{platePos:3/7, lashPos:0, irisPos:5/7, lidPos:2/7, lipPos:4/7, lipStep:0, scleraPos:6/7, crestPos:1/7, d1Pos:4/7, d2Pos:0, d3Pos:1/7, d4Pos:5/7, offset:0}},
    {vis:'gems', preset:5, blend:0, key:0, bg:{mode:2}, pal:PALS.popSurreal, p:{crystalPos:5/7, rimPos:6/7, glowPos:5/7, polyPos:3/7, edgePos:6/7, offset:0}},
    {vis:'drops', preset:0, blend:0, key:0, bg:{mode:2}, pal:PALS.popSurreal, p:{dropPos:6/7, offset:0}}]},
  /* the Roadmap 4 collage kit stacked back to front: dotted paper, paint swashes, pixel panels, ink filaments,
     radiant eyes, bead coils, a slit-screen window, symbol scatter, a glass mesh, then a cut-out boil over it all */
  {name:'Psychedelic collage', layers:[
    {vis:'lines', preset:2, ...BOTTOM, p:{mode:2, spacing:.03, duty:.16, angle:0, scroll:0, pulse:0}, pal:['#b9b2a4', '#f4efe4']},
    {vis:'inkPaint', preset:2, blend:0, key:0, p:{paintAlpha:.7}, pal:['#ff3d7f','#ffb400','#2fb8ff','#8a4dff','#29d38a','#141414']},
    {vis:'glyphs', preset:0, blend:0, key:0, bg:{mode:2}, p:{symbols:0, eyes:0, panels:5, panelShape:0}},
    {vis:'inkPaint', preset:3, blend:0, key:0, p:{swashes:0, inkPos:1/3, inkW:.003}},
    {vis:'glyphs', preset:0, blend:0, key:0, bg:{mode:2}, p:{symbols:0, panels:0, eyes:3, eyeCentre:0}},
    {vis:'beadCoils', preset:1, blend:0, key:0},
    {vis:'fxSlit', preset:3, blend:0, key:0},
    {vis:'glyphs', preset:1, blend:0, key:0, p:{symDensity:10, symSize:.5}},
    {vis:'fxWire', preset:0, blend:0, key:0, opacity:.45},
    {vis:'fxBoil', preset:1, blend:0, key:0}]},
  // a carved frame hung on an airbrushed wall: the painting below is mirrored, the wall is masked out of the
  // frame's window (an inverted oval a little larger than the window, so the frame covers its edge), glitter on top
  {name:'Gallery wall', aspect:.8, layers:[
    {vis:'inkPaint', preset:2, ...BOTTOM, p:{paintAlpha:.8}, pal:['#ff3d7f','#ffb400','#2fb8ff','#8a4dff','#29d38a','#141414'], bg:{mode:0, c0:'#fff1dc', c1:'#ffc7dd'}},
    {vis:'fxKaleido', preset:3, blend:0, key:0},
    {vis:'gradField', preset:2, blend:0, key:0, mask:4, mPos:.025, mX:0, mSize:.29, mSoft:0, mInv:1, p:{haloY:.02, cy:.02, haloSize:.75, horizon:-.62}},
    {vis:'carvedRelief', preset:0, blend:0, key:0, bg:{mode:2}, p:{wall:0, halo:0}},
    {vis:'fxGlitter', preset:1, blend:0, key:0, opacity:.85}]},
  // a room: the molten table on its red floor, in front of a low wall of cartoon stones (a band whose foot is under the
  // floor), under a cave mural: painted streaks with glowing drips, and fronds hanging from the top over the stones
  {name:'Molten room', aspect:.8, layers:[
    {vis:'dripCurtain', preset:0, ...BOTTOM},
    {vis:'voronoi', preset:1, blend:0, key:0, mask:3, mPos:.2, mSize:.5, mSoft:.02, p:{scale:11}},
    {vis:'flora', preset:4, blend:0, key:0},
    {vis:'molten', preset:0, blend:0, key:0, bg:{mode:2}}]},
  {name:'Mercury seal', aspect:1, layers:[
    {vis:'liquidChrome', ...BOTTOM, mo:0, pal:['#08080b','#535867','#f6f7ff','#202432']},
    {vis:'fxPoster', blend:0, key:0, opacity:.58, p:{levels:5}, pal:['#09090d','#34353b','#f6f5eb','#fb3c20']},
    {vis:'sigil', blend:0, key:0, bg:{mode:2}, scale:.78, g:{palCycles:0}, pal:['#ff321a','#ffe2cb']}]},
  {name:'Offset press', aspect:.8, layers:[
    {vis:'cutup', ...BOTTOM, pal:['#17100c','#ff591d','#f6edcc']},
    {vis:'fxBoil', blend:0, key:0, opacity:.48},
    {vis:'gradField', blend:0, key:0, mask:3, mSize:.43, mSoft:.01, opacity:.94, pal:['#ffeac3','#fff3d3']},
    {vis:'textHalftone', blend:0, key:0, bg:{mode:2}, p:{layers:1, gain:1.8, waveAmp:.012, cell:.015, shape:1}, pal:['#150b20','#2d1121'], txt:{str:'OFFSET',font:'Archivo Black'}}]},
  {name:'Ink tide', aspect:.5625, layers:[
    {vis:'marbling', ...BOTTOM, pal:['#080b28','#223773','#f1ebd9','#fe695d','#111535']},
    {vis:'gradField', blend:5, key:0, rate:2, opacity:.65, mask:2, mPos:-.12, mSoft:.65, pal:['#0d1443','#eee7cd','#292259']}]},
  {name:'Afterimage', aspect:1.7778, layers:[
    {vis:'lissajous', ...BOTTOM, p:{stretch:1.65, size:.68, lineW:.009, glow:.5}, pal:['#0b382b','#86ffc3','#14ea81']},
    {vis:'fxTrails', blend:0, key:0},
    {vis:'fxEdge', blend:2, key:0, opacity:.32, pal:['#19ea75','#ccffe8']}]},
  {name:'Spore atlas', aspect:1, layers:[
    {vis:'reactDiff', ...BOTTOM, p:{colSpan:.5}, pal:['#102527','#d6ef9c','#13272d']},
    {vis:'gradLens', blend:5, key:0, scale:.85, mask:4, mSize:.62, mSoft:.18, pal:['#153a46','#fe7342','#d6ef9c']},
    {vis:'textRing', blend:0, key:0, bg:{mode:2}, pal:['#ff641e','#ffdd94'], p:{radius:1.55,repeats:3,tsize:.36,tilt:.12,lean:.32,chrome:.15,depth:.04,wobble:0}, txt:{str:'SPORE ATLAS · '}}]},
  {name:'Butterfly switch',aspect:1.7778,layers:[
    {vis:'kineticStamps',...BOTTOM,p:{size:.59,radius:.79,count:7,jitter:.38,hinge:.68,gradient:.46}},
    {vis:'kineticStamps',preset:2,...BOTTOM,p:{size:.41,radius:.58,count:3,beats:2},pal:['#f779bd','#c099ff','#fff599']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:0,trace:0},pal:['#fff9bb','#ffb389','#ff78ad','#b59cff']}]},
  {name:'Carbon carousel',aspect:1.7778,layers:[
    {vis:'kineticStamps',preset:1,...BOTTOM,p:{size:.36,radius:.56,teeth:28,tilt:.13,gradient:.52}},
    {vis:'kineticStamps',preset:2,...BOTTOM,p:{count:3,size:.43,radius:1.08,tilt:.18,hinge:.36,pulse:.29}},
    {vis:'registration',preset:1,...BOTTOM,p:{ticks:0,bracket:.08}}]},
  {name:'Parts manifest',aspect:1.7778,layers:[
    {vis:'kineticStamps',preset:5,...BOTTOM,bg:{mode:0,c0:'#fffbd4',c1:'#fffbd4'},p:{centre:-.25,size:.39,radius:.53,count:19,cuts:8,gradient:.45},pal:['#14131b','#16161d','#ff85aa','#ffca81','#ddd5fc']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{slots:3,rail:.25,trace:0,target:0}}]},
  {name:'Arc discharge',aspect:1,layers:[
    {vis:'cutup',...BOTTOM,g:{grain:0},p:{shards:24,shardShape:2,shardRamp:1,shardShade:.13,shardWidth:.17,mirror:1,panels:2,text:0,band:0,boxes:0,blocks:.06,glitch:0},pal:['#191725','#4642ff','#c6ff48','#f5f6f8']},
    {vis:'registration',preset:2,...BOTTOM,p:{trace:.76},pal:['#ff60ac','#ffea9d']}]},
  {name:'Violet relay',aspect:.5625,layers:[
    {vis:'kineticStamps',preset:3,...BOTTOM,p:{count:16,size:.18,radius:.74,centre:.1,tilt:.09,hinge:.62,spread:.85},pal:['#642bfe','#acff3e','#f0fcfc']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:.1,left:1,slots:10,ticks:18,target:.09},pal:['#c6ff55','#270b5e','#6d2bef']}]},
  // pattern ink (05c-pattern-ink.js): a room drawn in patterns, or your own picture (drop it into the cut-out) run through Pattern ink
  {name:'Armchair, blinds', aspect:.8, layers:[{vis:'patternRoom', preset:0, ...BOTTOM}]},
  {name:'Night watcher', aspect:.8, layers:[{vis:'patternRoom', preset:1, ...BOTTOM}]},
  {name:'Window cat', aspect:.8, layers:[{vis:'patternRoom', preset:2, ...BOTTOM}]},
  {name:'Big coat', aspect:.8, layers:[{vis:'patternRoom', preset:3, ...BOTTOM}]},
  {name:'Witch and ghost', aspect:.8, layers:[{vis:'patternRoom', preset:4, ...BOTTOM}]},
  {name:'Your picture in pattern ink', aspect:.8, layers:[
    {vis:'cutout', preset:0, ...BOTTOM, bg:{mode:0, c0:'#8a867e', c1:'#6f6c66'}, p:{shadow:0, size:1.1, y:-.05, tint:1, tintPos:0}, pal:['#141414','#2a2a2a']},
    {vis:'fxPatternInk', preset:0, ...BOTTOM}]},
  {name:'Choir of ashes',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,mo:0,p:{focus:-.45,pool:1.14},pal:['#091522','#28132e','#a21555','#f53442','#ffefb2']},
    {vis:'thornWings',...BOTTOM,mo:0,bg:{mode:2},p:{span:.91,arch:.72,web:.94,veins:.97}},
    {vis:'boneOracle',...BOTTOM,mo:0,bg:{mode:2},p:{size:.9,height:.03,flare:.04}},
    {vis:'watchBriar',preset:3,...BOTTOM,mo:0,p:{twigs:.46}},
    {vis:'forkFire',preset:1,...BOTTOM,mo:0,p:{x:-.57,y:.61,fan:2.68,rays:4}}]},
  {name:'Pitch familiar',aspect:1,layers:[
    {vis:'stormGround',preset:5,...BOTTOM,mo:0},
    {vis:'thornWings',preset:2,...BOTTOM,mo:0,p:{arch:.63,span:.83,ribs:4,drop:.95}},
    {vis:'boneOracle',preset:2,...BOTTOM,mo:0,p:{height:0,flare:.15,horn:.61,bone:.18,teeth:3,jaw:.025}},
    {vis:'forkFire',preset:2,...BOTTOM,mo:0,p:{rays:1,tilt:-1.09,y:-.88,x:-.67},pal:['#392432','#dcb478','#dfccbe','#fff3f4','#ffeedc']}]},
  {name:'The watchers',aspect:1.7778,layers:[
    {vis:'stormGround',preset:1,...BOTTOM,mo:0,p:{pool:1.7}},
    {vis:'watchBriar',preset:5,...BOTTOM,mo:0,p:{stretch:1.92,arc:1,count:12}},
    {vis:'boneOracle',preset:4,...BOTTOM,mo:0,p:{size:1.26,height:.05}},
    {vis:'forkFire',preset:5,...BOTTOM,mo:0}]},
  {name:'Under a dead moon',aspect:.5625,layers:[
    {vis:'stormGround',preset:3,...BOTTOM,mo:0,p:{moon:.2,mx:0,my:.51,phase:.47}},
    {vis:'thornWings',preset:1,...BOTTOM,mo:0,p:{span:.59,arch:.57,root:-.43,drop:.54}},
    {vis:'watchBriar',preset:1,...BOTTOM,mo:0,p:{size:.28,radius:.15,angle:.25}},
    {vis:'forkFire',preset:3,...BOTTOM,mo:0,p:{reach:.76,y:-.91}}]},
  {name:'Ossuary',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,focus:0,pool:1.44}},
    {vis:'boneOracle',preset:1,...BOTTOM,mo:0,p:{size:1.84,jaw:.2}},
    {vis:'watchBriar',preset:2,...BOTTOM,mo:0,p:{radius:.8,twigs:.35}}]},
  {name:'Thorn reliquary',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,mo:0,p:{pool:1.48,moon:0,curl:-1.6,focus:0},pal:['#1d101a','#621128','#be2514','#ce462a','#fec84b']},
    {vis:'vigil',preset:2,...BOTTOM,p:{horizon:-.6,arc:-.16,height:.34,gap:0,rows:3}},
    {vis:'boneOracle',preset:4,...BOTTOM,mo:0,p:{size:1.28,horn:.29,flare:.14,broken:-.54,yaw:.17,height:.02,wind:.33,cloak:.75}},
    {vis:'watchBriar',preset:5,...BOTTOM,mo:0,p:{count:7,angle:.25,arc:1,bind:1,twigs:.23,size:.128,drift:.056,bow:.41,radius:.76,barbs:4,stem:.017}},
    {vis:'fxPigment',...BOTTOM,p:{size:.029,protect:.8,amount:.89}}]},
  {name:'Vesper host',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,mo:0,p:{focus:-.22,pool:1.11,moon:.102,mx:.72,my:.8,wind:.18},pal:['#081321','#19243c','#702055','#fa3160','#fff4b9']},
    {vis:'vigil',preset:2,...BOTTOM,p:{height:.54,count:11,horizon:-.43,gap:.34,rows:2}},
    {vis:'thornWings',...BOTTOM,bg:{mode:2},mo:0,p:{root:-.19,span:.79,arch:.83,drop:.99,ribs:5,web:.95,veins:.96,lift:.12,skew:.32}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{veil:1,height:.12,fire:0,horn:0,wind:.46,silk:1,cloak:1,turn:.118},pal:['#080919','#2e4053','#719289','#fffbef','#fb203f']},
    {vis:'fxPigment',...BOTTOM,p:{size:.027,protect:.69,amount:.85}},
    {vis:'vigil',preset:1,...BOTTOM,mo:0,p:{count:8,arc:.13,height:.36,gap:0,bank:1,sway:.69}},
    {vis:'forkFire',preset:1,...BOTTOM,mo:0,p:{x:-.46,y:.46,reach:1.31,width:.013,rays:4}}]},
  {name:'King of rust',aspect:1,layers:[
    {vis:'stormGround',preset:5,...BOTTOM,p:{pool:1.2,wind:.47,focus:.26}},
    {vis:'vigil',...BOTTOM,bg:{mode:2},p:{horizon:-.68,arc:.16,count:12,gap:.27,rows:3,light:0}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},mo:0,p:{broken:.65,horn:.53,flare:.16,yaw:-.48,wind:-.53,bone:.57,size:1.19,height:.12,cloak:1,teeth:4}},
    {vis:'vigil',preset:1,...BOTTOM,mo:0,p:{count:9,height:.45,horizon:-.91,arc:.18,bank:.92}},
    {vis:'fxPigment',preset:3,...BOTTOM,p:{size:.032,protect:.75}}]},
  {name:'Marsh lights',aspect:1.7778,layers:[
    {vis:'stormGround',preset:1,...BOTTOM,p:{pool:1.66,focus:.15,moon:.19,phase:.44,mx:-.49}},
    {vis:'vigil',preset:2,...BOTTOM,p:{count:18,rows:4,gap:0,height:.48,horizon:-.43,arc:.3}},
    {vis:'fxPigment',preset:4,...BOTTOM,p:{size:.038}},
    {vis:'vigil',preset:4,...BOTTOM,mo:0,p:{height:.49,count:13,rows:2,gap:0,arc:.18,bank:.83,vary:.72,sway:.66}}]},
  {name:'Enamel garden',aspect:1,layers:[
    {vis:'flower',...BOTTOM,g:{zoom:1.1,grain:0},pal:['#320649','#ee226c','#ffbb75','#fff5bc','#12727b']},
    {vis:'fxPigment',preset:2,...BOTTOM,p:{size:.044,protect:.55,relief:.8}}]},
  {name:'Silver current',aspect:1.7778,layers:[
    {vis:'liquidChrome',preset:1,...BOTTOM,p:{skyPos:.59,groundPos:.21,tint:.26,bright:.91,rippleAmp:.77,rippleScale:5.5},g:{grain:0},pal:['#061624','#196e8d','#f4f8e8','#9ebccc','#262436']},
    {vis:'fxPigment',preset:5,...BOTTOM,p:{size:.041,protect:.54}}]},
  {name:'The iron oath',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,p:{focus:.12,pool:1.48,curl:-1.9,moon:.137,phase:.88,my:.66,mx:.69},pal:['#120e27','#343150','#5a6191','#628fbe','#ffcc8c']},
    {vis:'vigil',preset:2,...BOTTOM,p:{horizon:-.54,height:.36,count:15,arc:.35}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:1,horn:0,crest:.48,height:.17,cloak:1,wind:.54,bone:.66,fire:1,turn:.12}},
    {vis:'relicBearer',...BOTTOM,bg:{mode:2},mo:0,p:{reach:.74,height:-.13,armour:.96,swing:.2,blade:1.21}},
    {vis:'relicBearer',preset:5,...BOTTOM,p:{side:0,pitch:2.73,splay:.51,bend:.82,armour:.86,lift:.14,lower:.228}},
    {vis:'fxPigment',...BOTTOM,p:{size:.024,protect:.84}},
    {vis:'vigil',preset:1,...BOTTOM,mo:0,p:{height:.21,arc:.1,gap:.16,count:9,bank:.89}}]},
  {name:'Carrion moon',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.52,focus:.32,moon:.28,mx:-.57,my:.48,phase:.72},pal:['#0b0d21','#1b1736','#6a2653','#c53b35','#ffe47d']},
    {vis:'thornWings',preset:2,...BOTTOM,p:{arch:.44,root:-.21,ribs:7,span:1.04,drop:.9}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:2,horn:0,height:.11,wind:-.5,cloak:1,yaw:.26,turn:.2},pal:['#04051b','#303449','#bec9c1','#fff497','#f14222']},
    {vis:'relicBearer',preset:1,...BOTTOM,mo:0,p:{swing:.084,reach:.705,lift:.19,height:-.174}},
    {vis:'fxPigment',preset:3,...BOTTOM,p:{size:.027,protect:.81}}]},
  {name:'Censer rite',aspect:1.7778,layers:[
    {vis:'stormGround',preset:1,...BOTTOM,p:{focus:0,pool:1.55,moon:0}},
    {vis:'vigil',preset:2,...BOTTOM,p:{horizon:-.42,height:.72,count:14,arc:.14,gap:.23}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:3,horn:0,height:.23,wind:.27,cloak:1,crest:.55,turn:.12,fire:1},pal:['#06131c','#31525a','#73ab85','#ffe9a8','#ff3217']},
    {vis:'relicBearer',preset:5,...BOTTOM,mo:3,p:{height:-.1,lower:.38,spread:.48,splay:1.11,plate:.42}},
    {vis:'fxPigment',...BOTTOM,p:{size:.03}},
    {vis:'vigil',preset:4,...BOTTOM,p:{count:19,arc:.2,bank:.94,height:.36,gap:.16}}]},
  {name:'The forked tide',aspect:1,layers:[
    {vis:'stormGround',preset:2,...BOTTOM,p:{focus:-.23,pool:1.47,moon:.11,mx:-.73}},
    {vis:'thornWings',preset:1,...BOTTOM,p:{root:-.18,arch:.79,span:.82,skew:.29}},
    {vis:'boneOracle',preset:4,...BOTTOM,p:{height:.19,wind:-.39,horn:.46,cloak:1,broken:.31}},
    {vis:'relicBearer',preset:3,...BOTTOM,mo:0,p:{height:-.11,reach:.72,armour:.41}},
    {vis:'relicBearer',preset:2,...BOTTOM,p:{height:-.11,splay:.88,reach:.65}},
    {vis:'fxPigment',...BOTTOM,p:{size:.028,protect:.73}}]},
  {name:'Astral key',aspect:.8,layers:[
    {vis:'stormGround',preset:3,...BOTTOM,p:{moon:0,focus:.17,pool:1.1}},
    {vis:'watchBriar',preset:2,...BOTTOM,p:{bind:1,count:8,radius:.69,twigs:.2,stretch:.88}},
    {vis:'relicBearer',preset:4,...BOTTOM,mo:0,p:{solo:1,root:.04,splay:0,bend:2.89,upper:.35,lower:.33,lift:.08,height:-.1,reach:.59,pitch:-.23,blade:1.34}},
    {vis:'fxPigment',...BOTTOM,p:{size:.025}}]},
  // Keep the final accent above the paint where it must stay sharp.
  {name:'Moth cathedral',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.47,focus:.32,moon:0,curl:-1.24,load:.78,wind:.18},pal:['#060821','#271837','#72182d','#e34d24','#ffeca5']},
    {vis:'sunReliquary',...BOTTOM,bg:{mode:2},mo:0,p:{cy:.29,radius:.347,points:32,chains:0,length:.24,width:.006,eclipse:.95},pal:['#140e25','#904029','#ffb33b','#fbd579','#fffbe4']},
    {vis:'thornWings',...BOTTOM,bg:{mode:2},mo:0,p:{kind:2,span:.734,arch:.82,drop:.84,root:-.19,lift:.13,web:1,veins:.74,ribs:9,pattern:1,lag:2.1},pal:['#111122','#312348','#e44c2d','#c89c59','#fff3c4']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{height:.24,size:.84,horn:0,veil:1,cloak:1,silk:1,fire:1,wind:-.35,turn:.14},pal:['#0b091d','#63535e','#fcb486','#fff6d5','#ef4021']},
    {vis:'relicBearer',preset:5,...BOTTOM,mo:3,p:{splay:.67,bend:2.83,root:.165,height:-.034,lower:.235,upper:.31,plate:.31,armour:.29,pitch:-.64,lift:.11,spread:.51},pal:['#0d0b1e','#76677a','#e4bc8d','#fff2b6','#ff451c']},
    {vis:'drownedKeep',preset:4,...BOTTOM,p:{height:.31,gate:.26,rows:2,shore:-.88,spire:.28,rise:.72,towers:15,lit:.71,water:.92},pal:['#07051b','#28162e','#963127','#fd7928','#fff7cd']},
    {vis:'fxPigment',...BOTTOM,p:{size:.022,amount:.86,protect:.79,canvas:.58}},
    {vis:'sunReliquary',preset:5,...BOTTOM,p:{cy:-.29,radius:.087,points:12,width:.005,length:.066,fall:.48,chains:5,sway:.17}}]},
  {name:'The drowned bell',aspect:1.7778,layers:[
    {vis:'stormGround',...BOTTOM,mo:0,p:{pool:1.86,focus:.19,wind:.43,moon:0,curl:1.9},pal:['#060819','#0b2842','#195875','#41b6bb','#f3f7c7']},
    {vis:'sunReliquary',preset:1,...BOTTOM,mo:0,p:{radius:.296,cy:.337,points:84,length:.235,chains:5,fall:.81,sway:.15},pal:['#081227','#624c57','#f49752','#f7c673','#fffbd9']},
    {vis:'drownedKeep',preset:1,...BOTTOM,mo:0,p:{gate:.27,towers:17,shore:-.29,spire:.55,height:.66,rise:.76,flock:9,air:.61,layout:29,water:1,chop:.58,rows:3,lit:.28},pal:['#060c1d','#15384c','#337e94','#ffb76b','#fffcc7']},
    {vis:'drownedKeep',preset:2,...BOTTOM,p:{gate:.49,rows:1,shore:-.79,layout:13,towers:12,windows:.3,water:1,spire:.57},pal:['#050716','#0e152b','#274351','#ed9653','#ffe8a5']},
    {vis:'fxPigment',...BOTTOM,p:{size:.031,wet:.39,amount:.83,protect:.7}},
    {vis:'vigil',preset:5,...BOTTOM,bg:{mode:2},mo:0,p:{height:.33,horizon:-.93,bank:.83,width:.64}}]},
  {name:'Snow carrion',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.75,focus:.54,curl:.83,wind:.31},pal:['#050b16','#364750','#879b9c','#dddccc','#fffce9']},
    {vis:'fxContour',preset:2,...BOTTOM,opacity:.18,p:{count:13,width:.17,jag:.33,keep:.22}},
    {vis:'sunReliquary',preset:4,...BOTTOM,p:{radius:.43,cy:.21,length:.25,points:36,width:.006},pal:['#161524','#471c20','#801426','#c22719','#ff391b']},
    {vis:'thornWings',...BOTTOM,bg:{mode:2},mo:0,p:{kind:1,root:-.3,span:.87,arch:.88,drop:1.13,sweep:.88,web:1,tear:.21,lift:.19,veins:.65,pattern:.72,ribs:6,rough:.22},pal:['#090d19','#1a222d','#586677','#d3dbd1','#fffbde']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:2,horn:0,height:.19,size:1.01,yaw:.35,crest:.51,wind:.54,cloak:1,fire:1,turn:.17},pal:['#070813','#273041','#778186','#ede6c9','#ff210c']},
    {vis:'relicBearer',preset:1,...BOTTOM,p:{root:.2,height:-.107,pitch:.49,reach:.59,splay:.71,blade:1.13,lift:.21,plate:.47,armour:.26}},
    {vis:'fxPigment',preset:3,...BOTTOM,p:{size:.026,protect:.86,dry:.76,canvas:.67}}]},
  {name:'Pilgrims at dusk',aspect:1.7778,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:.32,phase:1,mx:-.35,my:.44,pool:1.73,wind:.26,focus:-.37,curl:-.79},pal:['#140d23','#532032','#bc2822','#f98132','#fffac6']},
    {vis:'drownedKeep',preset:3,...BOTTOM,p:{flock:17,air:.53,layout:7,towers:12,height:.57,rise:.19,shore:-.37,gate:0,rows:3,mist:.78,water:0},pal:['#201128','#44213a','#e6652f','#ffac33','#ffed93']},
    {vis:'vigil',preset:2,...BOTTOM,p:{height:.51,count:22,gap:0,horizon:-.59,arc:.05,rows:3,mist:.61,bank:.82}},
    {vis:'fxMarks',preset:0,...BOTTOM,opacity:.24,p:{size:.013,crawl:.12,jitter:.76,solid:0,specks:.17}},
    {vis:'fxPigment',preset:4,...BOTTOM,p:{size:.03,protect:.68}},
    {vis:'vigil',...BOTTOM,bg:{mode:2},mo:0,p:{height:.97,rows:1,count:6,gap:.23,horizon:-.96,arc:.17,mist:.27,vary:.68,bank:1,light:.77},pal:['#090713','#2b1121','#97352d','#ffc252','#fff3bd']}]},
  {name:'Reliquary of salt',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.37,moon:0,focus:-.28,curl:2.42},pal:['#150918','#421229','#972228','#de421c','#ffb96e']},
    {vis:'sunReliquary',preset:1,...BOTTOM,p:{radius:.64,length:.34,cy:.03,eclipse:.62,points:91,chains:0,angle:1.57,width:.006},pal:['#1a0a19','#581327','#ff8d3a','#ffd380','#fffad7']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:3,horn:0,crest:.52,size:1.91,cloak:0,height:.073,fire:1,yaw:.08,turn:.069,breath:.019,bone:1},pal:['#070d19','#12615e','#e9c584','#fff3c3','#f53513']},
    {vis:'watchBriar',preset:5,...BOTTOM,mo:0,p:{radius:.82,arc:.29,count:5,angle:-.25,twigs:.51,bind:1,barbs:4,bow:.48,size:.125,drift:.028}},
    {vis:'fxPigment',...BOTTOM,p:{size:.026,amount:.93,canvas:.83,protect:.75}}]},
  {name:'Mouth of the pit',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.56,moon:0,focus:.17,curl:2.4},pal:['#16061a','#80102c','#d93814','#ff9917','#ffed99']},
    {vis:'sunReliquary',preset:1,...BOTTOM,p:{cy:.21,radius:.33,length:.24,points:59,chains:0}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{height:.21,size:1.14,cloak:.86,horn:.43,fire:1}},
    {vis:'charnelBank',...BOTTOM,bg:{mode:2},mo:0,p:{floorY:-.59,rise:1.08,bones:.98,travel:.086}},
    {vis:'fxPigment',...BOTTOM,p:{size:.022,protect:.86}}]},
  {name:'Basalt crossing',aspect:1.7778,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.7,moon:.21,mx:-.19,my:.45},pal:['#040822','#244374','#4497ac','#ffc586','#fffdd5']},
    {vis:'drownedKeep',preset:1,...BOTTOM,p:{gate:.08,shore:-.25,height:.61,flock:13,water:1}},
    {vis:'charnelBank',preset:1,...BOTTOM,p:{gap:.16,travel:.22,floorY:-1.24,rise:2.14}},
    {vis:'fxPigment',preset:4,...BOTTOM,p:{size:.025,protect:.75}}]},
  {name:'The last ember',aspect:.5625,layers:[
    {vis:'stormGround',...BOTTOM,p:{pool:1.38,focus:.4,moon:0},pal:['#030416','#201540','#47207c','#974fc4','#f699aa']},
    {vis:'sunReliquary',preset:2,...BOTTOM,p:{cy:.41,radius:.23,length:.13}},
    {vis:'vigil',preset:5,...BOTTOM,bg:{mode:2},mo:0,p:{height:.76,horizon:-.66,bank:.84}},
    {vis:'charnelBank',preset:4,...BOTTOM,mo:0,p:{gap:.32,travel:.048,rise:.84,floorY:-.74}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.019,protect:.87}}]},
  {name:'Marrow herald',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.42,focus:.1,curl:-2.1},pal:['#100719','#532039','#cb391e','#ffab42','#fffcc0']},
    {vis:'sunReliquary',preset:1,...BOTTOM,p:{radius:.36,cy:.31,length:.25,chains:0}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{body:1,height:.26,horn:.35,cloak:1,bone:1}},
    {vis:'relicBearer',preset:1,...BOTTOM,mo:0,p:{attach:1,reach:.69,armour:.08,plate:.24}},
    {vis:'relicBearer',preset:5,...BOTTOM,p:{attach:1,side:1,plate:.18}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.017,protect:.85}}]},
  {name:'Iron vesper',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.54},pal:['#050821','#302667','#755199','#daa2af','#ffeec8']},
    {vis:'thornWings',preset:1,...BOTTOM,p:{kind:1,root:-.1,span:.97,arch:.89}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{body:2,face:1,horn:0,height:.24,cloak:1}},
    {vis:'relicBearer',preset:2,...BOTTOM,mo:0,p:{attach:1,side:2,reach:.55,armour:1,plate:.98,delay:2.4}},
    {vis:'fxPigment',...BOTTOM,p:{size:.024,protect:.83}}]},
  {name:'Coil keeper',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:.18,mx:.56,my:.66,focus:-.36},pal:['#030b20','#133b4b','#1e8575','#d0be52','#fff3a9']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{body:3,face:3,horn:0,height:.33,size:.86,cloak:1},pal:['#071221','#18535a','#bcaf69','#ffeda6','#60ffce']},
    {vis:'relicBearer',preset:4,...BOTTOM,mo:0,p:{attach:1,reach:.62,pitch:-.19}},
    {vis:'relicBearer',preset:5,...BOTTOM,p:{attach:1,side:1,plate:.18}},
    {vis:'fxPigment',...BOTTOM,p:{size:.019,protect:.84}}]},
  {name:'The chain warden',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.44,focus:.13,curl:2},pal:['#120613','#681422','#cb3423','#ff9738','#ffeb96']},
    {vis:'sunReliquary',preset:1,...BOTTOM,p:{cy:.21,radius:.44,length:.26,chains:0,points:48}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:4,body:2,horn:0,size:.88,height:.22,cloak:1,fire:1}},
    {vis:'relicBearer',preset:2,...BOTTOM,p:{attach:1,item:6,side:2,action:1,lift:.39,swing:.44,beats:3,delay:3.14,reach:.54,armour:.95,pitch:-.08,splay:.49,bend:2.35,blade:.87}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.018,protect:.88}}]},
  {name:'Keeper of embers',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:.11,mx:-.7,my:.66,pool:1.33,curl:-1.68},pal:['#02071a','#16333a','#387e78','#97b492','#ffdeb4']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:5,body:0,horn:0,crest:.5,size:.92,height:.19,wind:.22,cloak:1}},
    {vis:'relicBearer',preset:2,...BOTTOM,p:{attach:1,item:7,side:1,pitch:-.03,reach:.79,splay:.69,lift:.1,swing:.08}},
    {vis:'relicBearer',preset:4,...BOTTOM,p:{attach:1,item:8,side:0,reach:.51,pitch:.12,lift:.22,swing:.13,spark:1}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.021,protect:.84}}]},
  {name:'Moth invocation',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.6,curl:.91},pal:['#100625','#351252','#b72965','#ff967a','#ffe1be']},
    {vis:'thornWings',preset:1,...BOTTOM,p:{kind:2,root:-.13,span:.77,arch:.77,web:1,pattern:1}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{body:3,face:6,horn:0,crest:.28,size:.86,height:.22,cloak:1,fire:1}},
    {vis:'relicBearer',preset:5,...BOTTOM,p:{attach:1,item:5,side:2,action:2,reach:.54,plate:.24,pitch:.12,spark:1,lift:.58,swing:.35,splay:.51,bend:2.34,delay:.38,beats:2}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.015,protect:.87}}]},
  {name:'Cinder lake',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:.16,mx:.13,my:.69,focus:.19,pool:1.5},pal:['#170615','#8d1332','#e8481c','#ffbc32','#fff6c9']},
    {vis:'underworld',preset:2,...BOTTOM,mo:0,p:{height:1.46,opening:.75,horizon:-.29,depth:3,light:.95}},
    {vis:'vigil',preset:2,...BOTTOM,p:{height:.46,count:7,gap:.16,horizon:-.82,arc:.13,bank:.85,rows:1}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.021,protect:.8}},
    {vis:'phantomAir',preset:5,...BOTTOM,mo:2,p:{fog:.32,embers:.47}}]},
  {name:'The hollow nave',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,focus:.33,pool:1.45},pal:['#070625','#281347','#712c67','#ff7b68','#ffebbb']},
    {vis:'underworld',preset:1,...BOTTOM,mo:5,p:{horizon:-.39,height:1.06,depth:3,travel:.034}},
    {vis:'phantomAir',preset:2,...BOTTOM,mo:1,p:{level:-.65,spread:.48,fog:.71}},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:5,horn:0,body:0,height:.04,size:.84,crest:.42,cloak:1}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.016,protect:.88}}]},
  {name:'Violet conduit',aspect:.8,layers:[
    {vis:'stormGround',...BOTTOM,p:{moon:0,pool:1.46,focus:.24},pal:['#030819','#172550','#284a7a','#5bb4bf','#c7fffa']},
    {vis:'underworld',preset:4,...BOTTOM,p:{horizon:-.55,height:.88,opening:.86}},
    {vis:'phantomAir',preset:3,...BOTTOM,mo:4,p:{radius:.61,cy:.19,power:1},pal:['#110724','#47085a','#9c10fa','#cd2daf','#fff7ff']},
    {vis:'boneOracle',...BOTTOM,bg:{mode:2},p:{face:4,horn:0,body:3,height:.22,size:.78,cloak:1,fire:1},pal:['#06081a','#331958','#85cacc','#b4ffed','#ff59bf']},
    {vis:'relicBearer',preset:5,...BOTTOM,p:{attach:1,action:2,plate:.25,lift:.53,spark:.85}},
    {vis:'fxPigment',preset:1,...BOTTOM,p:{size:.014,protect:.87}},
    {vis:'phantomAir',preset:4,...BOTTOM,p:{fog:.44,level:-.81,embers:.23,size:.012}}]},
  ...COVEN.map(covenScene),
  ...REVELATIONS.map(revelationScene),
  ...CONJURATIONS.map(conjurationScene),
  ...VESTMENTS.map(vestmentScene),
  ...METAMORPHOSES.map(metamorphosisScene),
  {name:'Signal pilgrim',aspect:1.7778,layers:[
    {vis:'stormGround',...BOTTOM,g:{loop:16,grain:.045},p:{moon:0,pool:1.72,focus:-.24,curl:1.75},pal:['#060524','#301363','#ff4228','#ff8750','#fff6c7']},
    {vis:'lissajous',blend:2,key:.06,x:-.3,rate:2,p:{stretch:1.45,size:.68,lineW:.007,glow:.38},pal:['#09051a','#ff9b66','#ffe397']},
    {vis:'kineticStamps',...BOTTOM,bg:{mode:2},p:{stamp:3,layout:0,centre:-.53,radius:.63,size:.19,count:12,orbit:-1,spin:2,cuts:48,teeth:7},pal:['#160931','#30125e','#ff5137']},
    ...covenParts(4).map(l=>({...l,x:.52,y:-.14,scale:.46,pal:['#0b061b','#391455','#ff5236','#ffda76','#f5ffb0']})),
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:0,ticks:36,trace:0,target:.065,swatches:4},pal:['#ffeaba','#ff734a','#af8bff']}]},
  {name:'Phase loom',aspect:1,layers:[
    {vis:'lines',preset:2,...BOTTOM,g:{loop:12,grain:.035},p:{mode:2,spacing:.035,duty:.13,scroll:1},pal:['#061f26','#13424a']},
    {vis:'lissajous',blend:2,key:.05,p:{size:.81,lineW:.012,glow:.35},pal:['#021c28','#11e7dc','#cbff97']},
    {vis:'lissajous',preset:4,blend:6,key:.08,rate:2,off:.25,p:{size:.61,lineW:.017},pal:['#170c24','#ff5065','#feda93']},
    {vis:'kineticStamps',...BOTTOM,bg:{mode:2},rate:3,p:{stamp:4,count:9,layout:0,size:.12,radius:.72,orbit:1,spin:-1,cuts:32},pal:['#ff5b68','#ffd08d','#e8ff94']}]},
  {name:'Soft circuit',aspect:.5625,layers:[
    {vis:'kineticStamps',...BOTTOM,bg:{mode:0,c0:'#ffe8c3',c1:'#ffe8c3'},g:{loop:10,grain:.06},p:{stamp:3,layout:3,count:16,size:.34,teeth:14,tilt:.06,cuts:16},pal:['#3923ac','#fc4826','#fa8b66']},
    {vis:'kineticStamps',...BOTTOM,bg:{mode:2},rate:2,p:{stamp:2,layout:0,radius:.25,size:.34,count:5,orbit:-1,spin:1,cuts:48},pal:['#130e33','#4114aa','#1a1043']},
    {vis:'textMarquee',...BOTTOM,bg:{mode:0,c0:'#160d34',c1:'#160d34'},mask:3,mSize:.19,mSoft:0,p:{tsize:.11,rowGap:.5,scroll:1,skew:.18,fill:0,wordGap:.6},txt:{str:'SOFT CIRCUIT · '},pal:['#fff0c1','#fff095']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:0,trace:0,ticks:18,target:0,swatches:0},pal:['#1a1043','#3923ac']}]},
  {name:'Tidal observatory',aspect:1.7778,layers:[
    {vis:'stormGround',...BOTTOM,g:{loop:8,grain:0},scale:1.15,track:{id:1,depth:.16,dx:.16,dy:.06,roll:3,zoom:.055},
      p:{moon:.18,mx:-.42,my:.42,pool:1.6,focus:-.3,curl:-1.5},pal:['#070c29','#092f55','#167d95','#88efc7','#fff3b2']},
    {vis:'lissajous',...BOTTOM,blend:2,key:.045,track:{id:1,depth:.52,dx:.16,dy:.06,roll:3,zoom:.055,phase:.08},
      p:{size:.65,stretch:1.42,lineW:.008,glow:.32},pal:['#061329','#4dbfda','#fffec8']},
    {vis:'kineticStamps',...BOTTOM,bg:{mode:2},track:{id:1,depth:.85,dx:.16,dy:.06,roll:3,zoom:.055},
      p:{stamp:4,layout:0,count:10,radius:.57,size:.19,orbit:1,spin:-2,cuts:48},pal:['#101238','#fc4a32','#fff9bb']},
    {vis:'kineticStamps',...BOTTOM,bg:{mode:2},track:{id:1,depth:1.45,dx:.16,dy:.06,roll:3,zoom:.055,phase:.12},
      p:{stamp:3,layout:0,count:16,radius:1.26,size:.36,teeth:14,orbit:-1,spin:1,cuts:64},pal:['#030924','#091038','#261746']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:0,trace:0,swatches:0,ticks:32,target:.06},pal:['#fff2bc','#bcecd3']}]},
  {name:'Liquid type',aspect:1.7778,layers:[
    {vis:'lines',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.026,duty:.14,scroll:1},pal:['#0a0718','#2c1642']},
    {vis:'textMarquee',...BOTTOM,on:false,matteId:1,bg:{mode:2},p:{tsize:.33,rowGap:.15,scroll:1,skew:.2,fill:0,angle:.12,wordGap:.42},txt:{str:'WAVE FORM · '},pal:['#ffffff','#ffffff']},
    {vis:'stormGround',...BOTTOM,matte:1,p:{moon:0,pool:1.7,focus:.04,curl:-1.9},pal:['#463dfc','#e3295c','#ff602c','#ffd947','#ffffbf']},
    {vis:'registration',...BOTTOM,bg:{mode:2},p:{rail:0,trace:0,ticks:18,swatches:0,target:0},pal:['#ffbd55','#fff3d4']}]},
  {name:'Night vessel',aspect:1,layers:[
    {vis:'stormGround',...BOTTOM,g:{loop:12,grain:0},p:{moon:0,pool:1.6},pal:['#151131','#5b2b89','#e55b64','#ffc672','#fff9cd']},
    ...covenParts(0).map(l=>({...l,matteId:1,on:false})),
    {vis:'stormGround',...BOTTOM,matte:1,rate:2,p:{moon:.19,mx:0,my:.13,pool:.61,curl:1.7},pal:['#06071b','#122053','#117483','#72ffda','#f9ffd0']}]},
  {name:'Echo press',aspect:.8,layers:[
    {vis:'lines',label:'Paper',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.025,duty:.13,scroll:0},pal:['#fff0cb','#f3dbb4']},
    ...[['Cyan plate','#00c7dd',-.012,0],['Vermilion plate','#ff4128',.012,.5],['Black key','#16112a',0,.25]].map(([label,ink,x,phase],i)=>({
      vis:'textMarquee',label,g:{grain:0},blend:3,key:0,bg:{mode:2},x,scale:1.1,
      track:{id:1,dx:.025,dy:.013,roll:1.5,zoom:0,phase,depth:i===2?0:1},
      p:{tsize:.23,rowGap:.29,scroll:1,alt:1,skew:.15,fill:2,lineW:.055,angle:.17,wordGap:.45,wave:.11,waveFreq:1},
      txt:{str:'ECHO · '},pal:[ink,ink]})),
    {vis:'registration',label:'Trim marks',...BOTTOM,g:{grain:0},bg:{mode:2},p:{rail:0,trace:0,target:.09,swatches:0,ticks:20},pal:['#191731','#201038']}]},
  {name:'Double bill',aspect:.8,layers:[
    {vis:'textHalftone',label:'Halftone ampersand',...BOTTOM,g:{loop:8,grain:0,palCycles:0},bg:{mode:0,c0:'#fff0cc',c1:'#fff0cc'},
      txt:{str:'&',font:'Bodoni Moda'},p:{tsize:1.47,layers:2,shape:0,blend:1,cell:.028,waveAmp:.068,waveFreq:4,ripple:.5,misreg:1.1,rot:.42,gain:1.04,colorX:0},pal:['#ff5741','#3431fa','#3431fa']},
    {vis:'kineticStamps',label:'Orbiting seals',...BOTTOM,bg:{mode:2},g:{grain:0},p:{stamp:3,layout:0,count:3,jitter:.06,pulse:.16,size:.145,radius:.69,orbit:1,spin:-2,teeth:14,cuts:18},pal:['#1521b3','#fe3b1a','#2023a1']},
    {vis:'textMarquee',label:'Billing strip',...BOTTOM,bg:{mode:0,c0:'#151228',c1:'#151228'},g:{grain:0},mask:3,mSize:.155,mSoft:0,
      txt:{str:'DOUBLE BILL  /  ',font:'Syne'},p:{tsize:.116,scroll:1,alt:0,fill:0,skew:0,wordGap:.38,rowGap:1},pal:['#ffefbd','#ffefbd']},
    {vis:'registration',label:'Printer marks',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,ticks:24,trace:0,target:.06,swatches:3},pal:['#151228','#2524cf','#ff3726']}]},
  {name:'Subcarrier',aspect:.8,layers:[
    {vis:'textTopo',label:'Signal contours',...BOTTOM,g:{loop:8,grain:0,palCycles:0},bg:{mode:0,c0:'#09131c',c1:'#09131c'},
      txt:{str:'SUB\nCARRIER',font:'Barlow Condensed',lineH:.74},p:{tsize:.98,warp:.27,warpScale:1.35,spacing:.084,flow:1,index:4,reach:2,fade:.94,inside:0,lineW:.18,glow:0,fillShift:0},pal:['#dbff38','#3af3ce','#167ba0','#29417b']},
    {vis:'lissajous',label:'Oscilloscope',blend:2,key:.06,g:{grain:0},p:{size:.69,stretch:1.07,lineW:.008,glow:.16},pal:['#020311','#ff3569','#ff7531']},
    {vis:'registration',label:'Scope frame',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,trace:.52,ticks:42,target:.07,swatches:0},pal:['#dbff38','#24eabb','#ff5651']}]},
  {name:'Vesper tide',aspect:.8,layers:[
    {vis:'stormGround',label:'Drowned sun',...BOTTOM,g:{loop:8,grain:0},p:{moon:.23,mx:0,my:.48,pool:1.4,curl:1.5},pal:['#090414','#1e0832','#311146','#70254e','#f74735']},
    {vis:'kineticStamps',label:'Solar crown',...BOTTOM,bg:{mode:2},g:{grain:0},y:.48,p:{stamp:4,layout:0,radius:.335,count:18,jitter:0,pulse:.12,hinge:.26,size:.05,orbit:-1,spin:2,cuts:18},pal:['#ffdf8a','#e95831','#ffdf8a']},
    {vis:'textDrip',label:'Molten title',y:-.12,...BOTTOM,bg:{mode:2},g:{grain:0},txt:{str:'Vesper',font:'Pirata One'},p:{tsize:.95,len:1.03,chance:.48,width:.038,goo:.032,wobble:.007,gloss:.56,colorY:.55},pal:['#ffe5a5','#ffbd74','#ef4f28','#8f112f']}]},
  {name:'Relay bloom',aspect:1,layers:[
    {vis:'lines',label:'Graph paper',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.045,duty:.08,scroll:0},pal:['#100f24','#302349']},
    ...[['Cobalt','#3b56ff'],['Mint','#17edce'],['Citron','#ecff40'],['Coral','#ff4c39'],['Orchid','#ed57ff']].map(([label,ink],i)=>({
      vis:'kineticStamps',label,...BOTTOM,g:{grain:0},bg:{mode:2},scale:1.12-i*.16,
      track:{id:1,path:'eight',dx:.56,dy:.48,zoom:0,roll:14,depth:1,phase:i/5},
      p:{stamp:4,count:12,layout:0,size:.095,radius:.215,jitter:0,pulse:.14,orbit:i%2?-1:1,spin:-1,weight:.36,hinge:.48,beats:2},
      pal:[ink,ink]})),
    {vis:'registration',label:'Frame',...BOTTOM,g:{grain:0},bg:{mode:2},p:{rail:0,target:.035,trace:0,ticks:30,swatches:5},pal:['#ffe6b4','#17edce','#ecff40','#ff4c39','#ed57ff']}]},
  {name:'Mirror press',aspect:.8,layers:[
    {vis:'lines',label:'Ivory stock',...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.028,duty:.09,scroll:0},pal:['#fff0d2','#e7d3ae']},
    ...[-1,1].map(side=>({
      vis:'kineticStamps',label:side<0?'Left fan':'Right fan',...BOTTOM,bg:{mode:2},g:{grain:0},
      x:side*.44,scale:.76,flipX:side>0?1:0,turn:side*22,
      p:{stamp:3,layout:0,count:9,size:.29,radius:.34,jitter:0,pulse:.22,orbit:1,spin:-1,weight:.7,hinge:.75,beats:2,teeth:12},
      pal:['#1d28a3','#6719c9','#ff3218']})),
    ...[-1,1].map(side=>({
      vis:'textMarquee',label:side>0?'Upper title':'Lower title',...BOTTOM,bg:{mode:2},g:{grain:0},y:side*.68,turn:side*6,scale:1.35,flipY:side<0?1:0,flipX:side<0?1:0,
      mask:3,mPos:side*.68,mSize:.4,mSoft:0,txt:{str:'MIRROR / ',font:'Syne'},p:{tsize:.135,rowGap:1.5,scroll:1,fill:0,skew:0,wordGap:.24},pal:['#141024','#141024']})),
    {vis:'registration',label:'Crop marks',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,trace:0,target:0,ticks:18,swatches:3},pal:['#151228','#2524cf','#ff3726']}]},
  {name:'Counterform',aspect:1,layers:[
    {vis:'lines',label:'Ink ground',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.05,duty:.08,scroll:0},pal:['#0a0e25','#1a2747']},
    ...[0,1,2].map(i=>({
      vis:'kineticStamps',label:'Vermilion '+(i+1),...BOTTOM,g:{grain:0},bg:{mode:2},
      track:{id:1,dx:.56,dy:.56,zoom:0,roll:18,phase:i/3},
      p:{stamp:3,layout:0,count:10,size:.17,radius:.14,jitter:0,pulse:.15,orbit:1,spin:1,hinge:.38,teeth:8},
      pal:['#ff3818','#ff7338','#ff2457']})),
    ...[0,1,2].map(i=>({
      vis:'kineticStamps',label:'Ice '+(i+1),...BOTTOM,g:{grain:0},bg:{mode:2},
      track:{id:2,playback:'reverse',dx:.37,dy:.37,zoom:0,roll:24,phase:(i+.5)/3},
      p:{stamp:2,layout:0,count:1,size:.22,radius:0,jitter:0,pulse:.19,orbit:0,spin:2,hinge:.28,teeth:22,weight:.56},
      pal:['#50ffea','#cbfff8','#45abff']})),
    {vis:'registration',label:'Index',...BOTTOM,g:{grain:0},bg:{mode:2},p:{rail:0,target:.092,trace:.24,ticks:32,swatches:0},pal:['#e0f9af','#65dfdf','#ff4d28']}]},
  {name:'Sun dial',aspect:1,layers:[
    {vis:'lines',label:'Night paper',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.036,duty:.09,scroll:0},pal:['#100b20','#37203c']},
    {vis:'kineticStamps',label:'Outer teeth',...BOTTOM,bg:{mode:2},g:{grain:0},
      repeater:{mode:'ring',count:16,columns:4,spread:.71,size:.27,step:22.5,orbit:1,spin:1},
      p:{stamp:3,count:1,layout:0,size:.61,radius:0,jitter:0,pulse:.25,spin:0,hinge:.46,teeth:12},pal:['#ff4320','#ffdc62']},
    {vis:'kineticStamps',label:'Inner petals',...BOTTOM,bg:{mode:2},g:{grain:0},
      repeater:{mode:'ring',count:9,spread:.32,size:.2,step:40,orbit:-1,spin:-1},
      p:{stamp:4,count:1,layout:0,size:.62,radius:0,jitter:0,pulse:.24,spin:1,weight:.82},pal:['#63ffdc','#529aff']},
    {vis:'registration',label:'Dial marks',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,target:.086,trace:0,ticks:36,swatches:0},pal:['#ffe0a3','#e8ff94']}]},
  {name:'Night shift',aspect:.8,layers:[
    {vis:'lines',label:'Midnight',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.036,duty:.055,scroll:0},pal:['#0a0921','#221553']},
    {vis:'kineticStamps',label:'Orbit',...BOTTOM,bg:{mode:2},g:{grain:0},p:{stamp:4,count:16,layout:0,size:.155,radius:.29,orbit:1,spin:-1,jitter:0,pulse:.25,hinge:.4},pal:['#ff3f20','#ff9564']},
    {vis:'kineticStamps',label:'Iris',...BOTTOM,bg:{mode:2},g:{grain:0},p:{stamp:3,count:1,layout:0,size:.145,radius:0,spin:-1,jitter:0,pulse:.18,hinge:.42,teeth:12},pal:['#ffeccd','#b7ff3a']},
    ...['NIGHT SHIFT','AFTER HOURS'].map((str,i)=>({
      vis:'textReveal',label:i?'Second line':'Headline',...BOTTOM,y:i?-.51:.51,bg:{mode:2},g:{grain:0},
      txt:{str,font:'Anton',track:.04},p:{tsize:.95,mode:6,timing:i,easing:1,bend:i?-1:1,direction:i,order:1-i,hold:.45,stagger:.48,dist:1.6,glow:0,colorStep:0},
      pal:i?['#b7ff3a','#b7ff3a']:['#ffeccd','#ffeccd']})),
    {vis:'registration',label:'Frame',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,target:.04,trace:0,ticks:36,swatches:0},pal:['#ffe0a3','#e8ff94']}]},
  {name:'Pressure type',aspect:.8,layers:[
    {vis:'lines',label:'Night paper',preset:2,...BOTTOM,g:{loop:8,grain:0},p:{mode:2,spacing:.036,duty:.09,scroll:0},pal:['#100b20','#37203c']},
    {vis:'stormGround',label:'Current',...BOTTOM,on:false,matteId:1,g:{grain:0},p:{moon:0,load:.05,weave:0,pool:1.7,focus:.04,curl:-1.9},pal:['#000000','#444444','#888888','#bbbbbb','#ffffff']},
    {vis:'textMarquee',label:'Headline',...BOTTOM,bg:{mode:2},g:{grain:0},displace:1,warpX:.1,warpY:.05,warpEdge:1,
      txt:{str:'PRESSURE / ',font:'Barlow Condensed'},p:{tsize:.28,rowGap:.2,scroll:1,alt:1,fill:2,skew:0,wordGap:.3,lineW:.045},pal:['#67ffdd','#ff541d','#ffee62']},
    {vis:'registration',label:'Frame',...BOTTOM,bg:{mode:2},g:{grain:0},p:{rail:0,target:.04,trace:0,ticks:36,swatches:0},pal:['#ffe0a3','#e8ff94']}]},
  {name:'Glass harbour',aspect:1,layers:[
    {vis:'stormGround',label:'Twilight',...BOTTOM,scale:1.14,cameraDepth:.14,g:{loop:8,grain:0},
      camera:{panX:.16,panY:.036,zoom:.17,roll:3,focusX:-.18,focusY:.18},
      p:{moon:0,pool:1.6,focus:.27,curl:-1.24},pal:['#0b0624','#291148','#aa2453','#fa623c','#ffdd96']},
    {vis:'sunReliquary',label:'Beacon',preset:1,...BOTTOM,cameraDepth:.4,mo:0,bg:{mode:2},g:{grain:0},
      p:{cy:.36,radius:.30,points:42,length:.17,chains:0,width:.006},pal:['#320c42','#da4326','#ff9d47','#ffec98']},
    {vis:'drownedKeep',label:'Distant keep',preset:1,...BOTTOM,scale:1.26,cameraDepth:.8,g:{grain:0},p:{gate:.08,shore:-.32,height:.52,flock:13,water:1}},
    {vis:'charnelBank',label:'Near shore',preset:1,...BOTTOM,scale:1.5,cameraDepth:1.65,g:{grain:0},p:{gap:.31,travel:.04,floorY:-1.14,rise:1.72}},
    {vis:'registration',label:'Viewfinder',...BOTTOM,cameraFixed:true,g:{grain:0},bg:{mode:2},p:{rail:0,target:.042,trace:0,ticks:32,swatches:0},pal:['#ffe8a4','#ffc788']}]},
  ...mechScenes(),
  ...shellScenes(),
  ...guardianScenes(),
  ...wreckScenes(),
  ...steeredScenes(),
  ...brushScenes(),
  ...songScenes(),
  ...pairingScenes(),
  ...feverScenes(),
  ...mascotScenes(),
  ...ribScenes(), ...liquidScenes(), ...lightScenes(), ...diagramScenes(), ...growthScenes(),
  ...crossingScenes(),
  ...videoScenes(),
  // Portal and Collage glyphs together. With an audio file or live audio, the doors and the glyphs follow its beat
  {name:'Hall of wonders', layers:[
    {vis:'rays', preset:2, ...BOTTOM, pal:['#ffcf33', '#ff7f3f', '#e8356d'], bg:{mode:0, c0:'#ffcf33', c1:'#ff7f3f'}},
    {vis:'portal', preset:17, blend:0, key:0, bg:{mode:2}, p:{doors:1, beat:1}},
    {vis:'texture', preset:5, blend:4, key:0, opacity:.3}]},
  {name:'The fortune wheel', layers:[
    {vis:'glyphs', preset:3, ...BOTTOM, p:{eyeSize:.5, rays:48, rayLen:1.5, spin:1, boil:0, goldPos:0, flow:0}, pal:['#f7c548', '#ff7a3f'], bg:{mode:0, c0:'#ff4f3a', c1:'#c22f4a'}},
    {vis:'glyphs', preset:22, blend:0, key:0, bg:{mode:2}, scale:.86, p:{disc:1, beat:1, symScale:1}},
    {vis:'texture', preset:4, blend:4, key:0, opacity:.5}]},
  {name:'Knock on the beat', layers:[
    {vis:'portal', preset:12, ...BOTTOM, p:{rows:2, slide:4, doors:1, beat:1, swaps:4, crest:.5, family:11}},
    {vis:'texture', preset:5, blend:4, key:0, opacity:.8}]},
  {name:'Moon procession', layers:[
    {vis:'portal', preset:10, ...BOTTOM, p:{inside:3, crest:.8, family:2, bend:0, gates:4, glyphSize:.9, beat:1, light:.1, haze:.25}},
    {vis:'particles', preset:5, blend:2, key:0, opacity:.16},
    {vis:'texture', preset:5, blend:4, key:0}]},
  {name:'Totem dance', layers:[
    {vis:'glyphs', preset:24, ...BOTTOM, p:{rings:2, turn:1, tone:.5, swaps:0, bare:1}, pal:['#18b6c9', '#0f7f9a', '#5b2a86', '#3a1a5c']},
    {vis:'glyphs', preset:25, blend:0, key:0, bg:{mode:2}, p:{wings:.45, climb:3, beat:1, swapShare:.8}},
    {vis:'texture', preset:1, blend:5, key:0, opacity:.5}]},
  {name:'Window shopping', layers:[
    {vis:'petalVortex', preset:2, ...BOTTOM},
    {vis:'portal', preset:15, blend:0, key:0, bg:{mode:2}, p:{mixed:1, crest:.6}},
    {vis:'fxRgb', preset:0, blend:0, key:0, opacity:.5}]},
];
const USCN_KEY = 'gradientForms.userScenes.v1';
let USER_SCN = [];
try{ USER_SCN = JSON.parse(localStorage.getItem(USCN_KEY) || '[]') || []; if(!Array.isArray(USER_SCN)) USER_SCN = []; }catch(e){ USER_SCN = []; }
function saveUserScn(){ try{ localStorage.setItem(USCN_KEY, JSON.stringify(USER_SCN)); return true; }catch(e){ return false; } }
function sceneList(){ return SCENE_DEFS.concat(USER_SCN.map(u=>Object.assign({}, u, {user:true}))); }
/* Scene groups: the starters sit in themed groups; your saved scenes sit in groups you make (each
   scene keeps its group; the order of the groups is kept in this browser); starters you star show in
   Favourites at the top. groupScenes and moveUserScene are pure, so the tests can run them. */
const STARTER_GROUPS = [
  ['Shell collection', ['Specimen plate', 'Night tide pool', 'Cutaway spiral']],
  ['Mech yard', ['Dust convoy', 'Red sun duel', 'Turnaround sheet', 'Kit box art', 'Squad cards', 'Neon patrol']],
  ['Guardians', ['Lamp warden', 'Mirror temple', 'Signal loss', 'Idol poster', 'Three wardens', 'Changing of the guard', 'Inner sanctum']],
  ['Audio life forms', ['Canopy caller', 'Dawn chorus', 'Call and answer', 'Trill weave', 'Honey totem', 'Totem duet', 'Powder keg', 'Gilded garden', 'Songbird specimen']],
  ['Fever rooms', ['Fever ward', 'Altar of static', 'Idol close up', 'Idol in the wreck', 'Guardian, file damaged', 'Petals still loading', 'Congregation', 'Eight hundred fingers', 'Tank failure', 'Night swim', 'Moth in the machine', 'Porch light', 'Open wide', 'Swallowed signal']],
  ['Bones and bursts', ['Bone carnival', 'Rib cage over the sun', 'Claws round the engraving', 'Tendrils on the tide', 'Winged title', 'Spine in the snow', 'Slime reliquary', 'Marrow mandala']],
  ['Diagrams and names', ['Line-up over the reef', 'Lab notebook', 'Mission control', 'Night train', 'Constellation of dials', 'Answer in chrome']],
  ['Fireworks and light trails', ['Midnight over the bones', 'Countdown', 'Sparklers round the reliquary', 'Comb the dark', 'Round the world at midnight', 'Long exposure title']],
  ['Shiny lettering', ['Chrome over bones', 'Coral reef sign', 'Balloon shop', 'Oil on the dance floor', 'Gold drip marquee', 'Now you see it']],
  ['Mascots', ['Mascot parade', 'Perfectly normal mouse', 'Santa left in the sun', 'Old adverts', 'Bake sale', 'Bootleg shelf', 'Lost episode', 'Visitor in the fever room']],
  ...pairingGroups(),
  ...crossingGroups(),
  ['Your own video', videoScenes().map(s => s.name)],
  ['Wreckage', ['Glitch totem', 'Shard gate', 'Liquid on wire', 'Dragged portrait', 'Wreck sheet', 'Square burst']],
  ['Grown pictures', ['Striped guardian', 'Rings round the eclipse', 'Coral reef at night', 'Overgrown title', 'Cell mandala', 'Fingerprint of a flower']],
  ['Steered figures', ['Engraved guardian', 'Pressed rings', 'Hyperbolic rings', 'Ribbon under the spiral', 'Two suns of checks', 'Late petals']],
  ['Brush studies', ['Rubbed out', 'Punched rings', 'Letter ribbon', 'Rolling word', 'Drawn flower', 'Loose scrawl']],
  ['Type', ['Neon over vortex', 'Type window', 'Synth sphere', 'Rave stack', 'Glitch fringe']],
  ['Tunnels & vortices', ['Storm in space', 'LED wall rave', 'Wireframe tunnel', 'Spotlit vortex', 'Ripple rings', 'Halftone vortex', 'Tunnel EQ',
    'Comet over vortex', 'Glass vortex', 'Blob tunnel', 'Fractal wormhole', 'Droste bloom', 'Hyperbolic portal', 'Strobe vortex']],
  ['Kaleido & mandalas', ['Kaleido lattice', 'Kaleido bloom flowers', 'Feeding ground', 'Julia mandala', 'Ferro bloom', 'Whirlpool sigil']],
  ['Graphic & gradient', ['Tinted specimens', 'Sigil on gradient', 'Truchet glow', 'Collage window', 'Sheet over collage', 'Dust globe', 'Op pulse', 'Collage wall', 'Bead serpents']],
  ['Liquid & light', ['Bubbles over Julia', 'Singing soap', 'Eclipse over film', 'Cathedral foam', 'Abyss glow', 'Ebru veil', 'Spectral shards', 'Dust in the nave', 'Butterfly nebula']],
  ['Effects & finishes', ['Mirror corridor', 'Light painting', 'Sand bloom', 'Terminal jellies', 'Thermal bloom', 'Neon outline', 'Old film', 'Arcade CRT', 'Boiling collage', 'Slit portrait']],
  ['Masks & splits', ['Split horizon', 'Porthole', 'Blend panels']],
  ['Metamorphoses', METAMORPHOSES.map(d=>d[0])],
  ['Dark vestments', VESTMENTS.map(d=>d[0])],
  ['Conjurations', CONJURATIONS.map(d=>d[0])],
  ['Dark revelations', REVELATIONS.map(d=>d[0])],
  ['Hooded coven', COVEN.map(d=>d[0])],
  ['Spectral realms', ['Cinder lake','The hollow nave','Violet conduit']],
  ['Ritual gestures', ['The chain warden','Keeper of embers','Moth invocation']],
  ['Living armoury', ['Marrow herald','Iron vesper','Coil keeper']],
  ['Charnel landscapes', ['Mouth of the pit','Basalt crossing','The last ember']],
  ['Night altarpieces', ['Moth cathedral','The drowned bell','Snow carrion','Pilgrims at dusk','Reliquary of salt']],
  ['Ritual armoury', ['The iron oath','Carrion moon','Censer rite','The forked tide','Astral key']],
  ['Paint workshop', ['Vesper host','Thorn reliquary','King of rust','Marsh lights','Enamel garden','Silver current']],
  ['Painted rituals', ['Choir of ashes','Pitch familiar','The watchers','Under a dead moon','Ossuary']],
  ['Type studies', ['Double bill','Subcarrier','Vesper tide']],
  ['Layer studies', ['Signal pilgrim','Phase loom','Soft circuit','Tidal observatory','Liquid type','Night vessel','Echo press','Relay bloom','Mirror press','Counterform','Sun dial','Night shift','Pressure type','Glass harbour']],
  ['Motion graphics', ['Butterfly switch','Carbon carousel','Parts manifest','Arc discharge','Violet relay']],
  ['Studio studies', ['Mercury seal','Offset press','Ink tide','Afterimage','Spore atlas']],
  ['Poster kits', ['Altar totem', 'Arcade portal', 'Pop-surreal tableau', 'Psychedelic collage', 'Gallery wall', 'Molten room']],
  ['Doorways & symbols', ['Hall of wonders', 'The fortune wheel', 'Knock on the beat', 'Moon procession', 'Totem dance', 'Window shopping']],
  ['Pattern ink', ['Armchair, blinds', 'Night watcher', 'Window cat', 'Big coat', 'Witch and ghost', 'Your picture in pattern ink']],
];
const MY_GROUP = 'My scenes', USGRP_KEY = 'gradientForms.sceneGroups.v1';
let USER_GROUPS = [];
try{ USER_GROUPS = JSON.parse(localStorage.getItem(USGRP_KEY) || '[]') || []; if(!Array.isArray(USER_GROUPS)) USER_GROUPS = []; }catch(e){ USER_GROUPS = []; }
function saveUserGroups(){ try{ localStorage.setItem(USGRP_KEY, JSON.stringify(USER_GROUPS)); return true; }catch(e){ return false; } }
// the order of your groups: the saved list, then any group a scene names that the list lacks (My scenes first if it's unlisted but used)
function userGroupOrder(user, groups){
  const out = [], add = g=>{ if(g && !out.includes(g)) out.push(g); };
  if(!groups.includes(MY_GROUP) && user.some(u=>(u.group || MY_GROUP) === MY_GROUP)) add(MY_GROUP);
  groups.forEach(add); user.forEach(u=>add(u.group || MY_GROUP));
  return out;
}
// the scene list in groups: [{name, kind: 'fav' | 'starter' | 'user', items: indexes into sceneList()}]
function groupScenes(defs, user, starterGroups, groups, fav){
  const out = [], L = defs.length, byName = new Map(defs.map((d, i)=>[d.name, i])), placed = new Set();
  const favI = (fav || []).map(n=>byName.get(n)).filter(i=>i !== undefined);
  if(favI.length) out.push({name:'Favourites', kind:'fav', items:favI});
  for(const [g, names] of starterGroups){
    const items = names.map(n=>byName.get(n)).filter(i=>i !== undefined);
    items.forEach(i=>placed.add(i));
    if(items.length) out.push({name:g, kind:'starter', items});
  }
  const rest = defs.map((d, i)=>i).filter(i=>!placed.has(i));
  if(rest.length) out.push({name:'More starters', kind:'starter', items:rest});
  for(const g of userGroupOrder(user, groups)) out.push({name:g, kind:'user', items:user.map((u, k)=>(u.group || MY_GROUP) === g ? L + k : -1).filter(i=>i >= 0)});
  return out;
}
/* the sidebar search finds scenes too: every word must appear in the scene's name, its group's name or the
   names of the visualizers it stacks. Returns [{i, group}] (indexes into sceneList()), name matches first;
   nothing for an empty query, so the visualizer list isn't buried under every scene. Pure, so the tests run it. */
function sceneMatches(q, list, groups){
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if(!words.length) return [];
  const grp = {}; for(const G of groups) for(const i of G.items) grp[i] = G.name;   // a starter's own group comes after Favourites, so it wins
  const has = t => { t = t.toLowerCase(); return words.every(w => t.includes(w)); }, named = [], other = [];
  list.forEach((e, i)=>{
    const vis = (e.layers || []).map(l => { const sc = SCENES[l.vis || (l.st && l.st.scene)]; return sc ? sc.name : ''; }).join(' ');
    const hit = {i, group: grp[i] || ''};
    if(has(e.name)) named.push(hit); else if(has(e.name + ' ' + hit.group + ' ' + vis)) other.push(hit);
  });
  return named.concat(other);
}
/* Overview's Scenes mode (18e-scene-overview.js) and the , . keys: every scene once, in the Layers tab's groups
   and order, through the Layers tab's filter. A starred starter shows once, under Favourites. Pure, so the tests run them. */
const sceneFilterHit = (e, q) => { q = String(q || '').trim().toLowerCase(); return !q || String(e.name).toLowerCase().includes(q); };
function sceneTiles(list, groups, q){
  const seen = new Set(), out = [];
  for(const G of groups) for(const i of G.items){
    if(seen.has(i) || !list[i] || !sceneFilterHit(list[i], q)) continue;
    seen.add(i); out.push({i, group: G.name});
  }
  return out;
}
// the scene d (+1 or -1) away from scene cur, round the list; the first (or last) when cur isn't in it; -1 for an empty list
function sceneStep(tiles, cur, d){
  if(!tiles.length) return -1;
  const k = tiles.findIndex(t => t.i === cur);
  return tiles[k < 0 ? (d > 0 ? 0 : tiles.length - 1) : (k + d + tiles.length) % tiles.length].i;
}
// the groups the scene lists show: starters whose sets are off stay out until a filter looks for them (06c-sets.js)
function sceneGroupsShown(){
  const all = groupScenes(SCENE_DEFS, USER_SCN, STARTER_GROUPS, USER_GROUPS, SETTINGS.scFav);
  const shown = SC_FILTER.trim() ? all : offeredScenes(all, SCENE_DEFS, CUR_SCENE);
  if(!byDate()) return shown;
  const scn = sceneList();   // every scene once, by the day it was added (06d-added.js)
  return groupByDay([...new Set(shown.flatMap(G => G.items))], i => sceneAdded(scn[i]), SETTINGS.browseSort).map(D => ({name: D.name, kind: 'day', items: D.items}));
}
// the live list: your scenes and groups, your favourites, and the filter typed in the Layers tab or Overview
const sceneTileList = () => sceneTiles(sceneList(), sceneGroupsShown(), SC_FILTER);
function stepScene(d){ const i = sceneStep(sceneTileList(), CUR_SCENE, d); if(i >= 0) loadScene(i); }
// move your scene k into group g, just before your scene `before` (or to the end of g); returns its new index
function moveUserScene(user, k, g, before){
  const e = user.splice(k, 1)[0]; if(!e) return -1;
  e.group = g;
  let at = user.length;
  if(before !== null && before !== undefined && before >= 0) at = before > k ? before - 1 : before;
  else for(let j = user.length - 1; j >= 0; j--) if((user[j].group || MY_GROUP) === g){ at = j + 1; break; }
  user.splice(at, 0, e);
  return at;
}
function layerFromDef(d){
  const L = bankList(d.vis), i = Math.min(d.preset || 0, L.length - 1);
  const st = stateFromEntry(L[i], i);
  st.aspect = S.aspect; st.res = S.res;
  st.mo = d.mo != null ? motionFromSet(d.vis, d.mo, true) : motionFromSet(d.vis, 0, false);
  if(d.txt && st.text) Object.assign(st.text, d.txt);
  if(d.drawn) st.drawn = cleanDrawn(d.drawn);
  if(d.p) Object.assign(st.p, d.p);
  if(d.g) Object.assign(st.g, d.g);
  if(d.pal) st.pal = Object.assign({}, st.pal, {mode:1, stops:d.pal.slice()});
  if(d.bg) Object.assign(st.bg, d.bg);
  return newLayer(st, layerProps(d));
}
// Store two normalized coordinates per sample, independent of input event
// frequency. Keep the last eighth of the layer loop for an eased return.
function sampleRevealPath(events){
  const points=[];
  let j=1;
  const start=events[0][0], duration=events[events.length-1][0]-start;
  for(let i=0;i<96;i++){
    const t=start+duration*i/95;
    while(j<events.length-1 && events[j][0]<t) j++;
    const a=events[j-1], b=events[j];
    const f=b[0]>a[0] ? (t-a[0])/(b[0]-a[0]) : 1;
    points.push(...[1,2].map(k=>Math.round(1000*(a[k]+f*(b[k]-a[k])))/1000));
  }
  return points;
}
function revealPose(points,phase){
  const t=(phase-Math.floor(phase))*8/7;
  const last=points.length-2;
  const pos=Math.min(1,t)*last/2;
  const i=2*Math.floor(pos), j=i===last?0:i+2;
  const r=(t-1)*7;
  const f=i===last?r*r*(3-2*r):pos-i/2;
  return [points[i]+f*(points[j]-points[i]),points[i+1]+f*(points[j+1]-points[i+1])];
}
function sanitizeState(o){
  if(!o || !SCENES[o.scene]) return null;
  if(o.revealTrack!==undefined){
    const pts=o.revealTrack?.points;
    if(o.scene==='boneOracle' && Array.isArray(pts) && pts.length===192 &&
       pts.every(v=>Number.isFinite(v) && v>=0 && v<=1)){
      o.revealTrack={points:pts,play:o.revealTrack.play===true};
    }else delete o.revealTrack;
  }
  o.p = Object.assign(defaultsFor(o.scene), o.p); o.g = Object.assign(globalDefaults(), o.g);
  if(typeof o.bank !== 'number') o.bank = 0;
  if(SCENES[o.scene].text){
    o.text = Object.assign({}, TEXT_DEFAULT, o.text || {});
    // images arrive in links and files: only inline base64 images, never URLs or markup
    if(typeof o.text.image !== 'string' || !SAFE_IMAGE.test(o.text.image)){ o.text.image = ''; o.text.useImage = 0; }
  }
  // a cut-out's picture: only an inline base64 image (links and files carry it), never a URL or markup
  if(SCENES[o.scene].image){ if(typeof o.img !== 'string' || (o.img && !SAFE_IMAGE.test(o.img))) o.img = ''; } else delete o.img;
  const video = SCENES[o.scene].image && cleanVideo(o.video);   // a video file in its place: only which one and how it plays (11b-video.js)
  if(video) o.video = video; else delete o.video;
  const drawn = SCENES[o.scene].drawn && cleanDrawn(o.drawn);   // strokes drawn on the canvas
  if(drawn) o.drawn = drawn; else delete o.drawn;
  o.bank = Math.max(0, Math.min(o.bank, bankList(o.scene).length - 1));
  o.pal = Object.assign({mode:0, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67], stops:['#ff0000','#00ff00','#0000ff']}, o.pal || {});
  const pos = o.pal.positions;
  if(!Array.isArray(pos) || pos.length !== o.pal.stops.length || pos[0] !== 0 || !pos.every((x,i)=>Number.isFinite(x) && x < 1 && (!i || x >= pos[i-1]))) delete o.pal.positions;
  o.bg = Object.assign({mode:0, c0:'#000000', c1:'#000000', shift:0, cycles:1}, o.bg || {});
  delete o.preset;
  o.mo = sanitizeMotion(o.scene, o.mo);
  return o;
}
function setLayers(list, active){
  cancelMorph();
  const aspect = S ? S.aspect : .5625, res = S ? S.res : 1;
  for(const l of list) for(const key of ['matte','displace','steer']){
    if(l[key] && !matteSource(l,list,key)) delete l[key];
  }
  list.forEach((l,i)=>{ if(l.keyId && list.findIndex(x=>x.keyId===l.keyId)<i) delete l.keyId; });   // a copy doesn't share the original's keyframes
  placeCamera(list,list.find(l=>l.camera)?.camera);
  LAYERS = list; ACTIVE = Math.max(0, Math.min(list.length - 1, active));
  freeDetail();   // the smaller buffers of layers that went; those still needed come back with the next frame
  if(SOLO && !list.includes(SOLO)) SOLO = null;
  for(const l of LAYERS){ l.st.aspect = aspect; l.st.res = res; }
  S = LAYERS[ACTIVE].st;
  moFade = null; moGain = S.mo && S.mo.on ? 1 : 0;
  buildPresetList(); buildPanel(); resize(); saveHash();
}
// a scene's layers, built fresh: a starter's from its definition, yours from what you saved
function sceneLayers(e){
  return e.user
    ? e.layers.map(l=>{ const st = sanitizeState(clone(l.st)); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean)
    : e.layers.map(layerFromDef);
}
function loadScene(i){
  const e = sceneList()[i]; if(!e) return;
  const list = sceneLayers(e);
  if(!list.length) return;
  const from = SETTINGS.morph && SETTINGS.xfKind !== 'cut' && !recording ? xfSnapshot() : null;   // with Morph on, scenes crossfade in too
  CUR_SCENE = i;
  // a starter made for one frame shape (aspect = width / height) switches to it
  if(e.aspect && S){ S.aspect = e.aspect; if(typeof aspectSel !== 'undefined') aspectSel.value = String(e.aspect); }
  setLayers(list, list.length - 1);
  if(from) startXfade(from, SETTINGS.xfKind, SETTINGS.morphDur*1000);
}
function setActiveLayer(i){
  if(i < 0 || i >= LAYERS.length || i === ACTIVE) return;
  cancelMorph();
  const prev = S; ACTIVE = i; S = LAYERS[i].st; S.aspect = prev.aspect; S.res = prev.res;
  moFade = null; moGain = S.mo && S.mo.on ? 1 : 0;
  buildPresetList(); buildPanel(); resize(); saveHashSoon();
}
function addLayer(vis, preset){
  const L = LAYERS.length ? LAYERS : [newLayer(S, BOTTOM)], list = bankList(vis), p = preset > 0 && preset < list.length ? preset | 0 : 0;
  const st = stateFromEntry(list[p], p);
  st.mo = motionFromSet(vis, 0, false);
  L.push(newLayer(st, isFx(vis) ? {blend:0, key:0} : undefined));   // an effect replaces what's below (Normal), with nothing keyed out
  setLayers(L, L.length - 1);
}
/* Panel layouts: split the frame into panels with one layer in each, so every panel has its own visualizer,
   preset, motion and colours. A panel is a panel mask; its layer is moved to the panel's centre and scaled to
   cover it (cropped, never letterboxed). Rectangles are [x0, y0, x1, y1] in shares of the frame, y from the
   bottom; the first is the bottom layer. Missing layers are added from the selected layer's visualizer, each on
   its next preset; layers past the last panel stay as they are, over the panels. */
const PANEL_LAYOUTS = [
  ['Side by side', [[0, 0, .5, 1], [.5, 0, 1, 1]]],
  ['Stacked', [[0, .5, 1, 1], [0, 0, 1, .5]]],
  ['Big left, two right', [[0, 0, 2/3, 1], [2/3, .5, 1, 1], [2/3, 0, 1, .5]]],
  ['Big top, two below', [[0, 1/3, 1, 1], [0, 0, .5, 1/3], [.5, 0, 1, 1/3]]],
  ['Three columns', [[0, 0, 1/3, 1], [1/3, 0, 2/3, 1], [2/3, 0, 1, 1]]],
  ['Three rows', [[0, 2/3, 1, 1], [0, 1/3, 1, 2/3], [0, 0, 1, 1/3]]],
  ['Grid of four', [[0, .5, .5, 1], [.5, .5, 1, 1], [0, 0, .5, .5], [.5, 0, 1, .5]]],
];
const PANEL_GAPS = [['No gap', 0], ['Thin gap', .015], ['Wide gap', .04]];   // shares of the frame height
let PANEL_GAP = 0;
const r4 = v => Math.round(v*1e4)/1e4;
// one panel's mask and framing; the gap insets only the edges panels share (aspect: the frame's width / height)
function panelProps(r, gap, aspect){
  const gx = gap/2/(aspect || 1), gy = gap/2;
  const x0 = r[0] > 0 ? r[0] + gx : 0, x1 = r[2] < 1 ? r[2] - gx : 1, y0 = r[1] > 0 ? r[1] + gy : 0, y1 = r[3] < 1 ? r[3] - gy : 1;
  const cx = x0 + x1 - 1, cy = y0 + y1 - 1, w = 2*(x1 - x0), h = 2*(y1 - y0);   // frame units, -1 to 1 both ways
  return {mask: 5, mX: r4(cx), mPos: r4(cy), mW: r4(w), mSize: r4(h), mSoft: 0, mInv: 0, x: r4(cx), y: r4(cy), scale: r4(Math.max(w, h)/2)};
}
function applyPanels(k, gap){
  const L = LAYERS.length ? LAYERS : [newLayer(S, BOTTOM)];
  if(!PANEL_LAYOUTS[k]){   // off: every panel layer back to the whole frame
    for(const l of L) if(Math.round(+l.mask || 0) === 5){ Object.assign(l, {mask: 0, x: 0, y: 0, scale: 1}); delete l.formats; }
    setLayers(L, ACTIVE); return;
  }
  const rects = PANEL_LAYOUTS[k][1], src = (L[ACTIVE] && !isFx(L[ACTIVE].st.scene) ? L[ACTIVE] : L.find(l => !isFx(l.st.scene))) || L[0];
  const vis = src.st.scene, list = bankList(vis);
  for(let n = 1; L.length < rects.length; n++){
    const p = ((src.st.bank | 0) + n) % list.length, st = stateFromEntry(list[p], p);
    st.mo = motionFromSet(vis, 0, false);
    L.push(newLayer(st));
  }
  rects.forEach((r, i) => { Object.assign(L[i], {blend: 0, key: 0, opacity: 1, on: true}, panelProps(r, gap, S ? +S.aspect : 1)); delete L[i].formats; });
  setLayers(L, Math.min(ACTIVE, L.length - 1));
}
function removeLayer(i){
  if(LAYERS.length < 2) return;
  const camera=LAYERS[0].camera;
  LAYERS.splice(i, 1);
  placeCamera(LAYERS,camera);
  Object.assign(LAYERS[0], i === 0 ? BOTTOM : {});
  setLayers(LAYERS, ACTIVE > i || ACTIVE >= LAYERS.length ? ACTIVE - 1 : ACTIVE);
}
function moveLayer(i, dir){
  const j = i + dir; if(j < 0 || j >= LAYERS.length) return;
  [LAYERS[i], LAYERS[j]] = [LAYERS[j], LAYERS[i]];
  const a = ACTIVE === i ? j : ACTIVE === j ? i : ACTIVE;
  setLayers(LAYERS, a);
}
// drag to reorder (#58): take layer i out and put it at position j; the selected layer stays selected
function moveLayerTo(i, j){
  const n = LAYERS.length; j = Math.max(0, Math.min(n - 1, j));
  if(i === j || i < 0 || i >= n) return;
  const act = LAYERS[ACTIVE], [l] = LAYERS.splice(i, 1);
  LAYERS.splice(j, 0, l);
  setLayers(LAYERS, LAYERS.indexOf(act));
}
/* Solo (#58): preview one layer on its own, toggled or held (a live aid: exports always render the
   whole stack). An effect layer has nothing of its own, so soloing it shows it over the layers below.
   It holds the layer itself, so reordering keeps it; it ends when that layer is removed. */
let SOLO = null;
function soloLayers(){
  const i = LAYERS.indexOf(SOLO);
  if(i < 0 || recording) return null;
  return isFx(SOLO.st.scene) ? LAYERS.slice(0, i + 1).filter(l => layerOn(l) || l === SOLO) : [SOLO];
}
function setSolo(l){
  SOLO = l && LAYERS.includes(l) ? l : null;
  document.querySelectorAll('.lyr').forEach(r=>{ const on = LAYERS[+r.dataset.i] === SOLO; r.classList.toggle('solo', on); const b = r.querySelector('[data-a="solo"]'); if(b){ b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } });
  const list = document.querySelector('.layers'); if(list) list.classList.toggle('soloing', !!SOLO);
  requestDraw();
}

/* GPU: each layer renders into an offscreen texture, then a blend pass merges it onto the stack */
const COMP_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 uRes, uOff; uniform sampler2D uBase, uLayer, uCoverage;
uniform int uCapture, uChannel;
uniform sampler2D uField;
uniform vec2 uWarp;
uniform int uWarpEdge;
uniform float uFeather;
uniform int uSmooth;   // the layer's picture is smaller than it shows: enlarge it with a cubic filter, as bilinear leaves a visible grid
float coverage(vec2 uv){
  vec2 v=texture(uCoverage,uv).rg;
  return abs(uChannel)==1 ? v.r : v.g;
}
float matteAmount(vec2 uv){
  float a=coverage(uv);
  if(uFeather>0.){
    vec2 r=vec2(uFeather*uRes.y/uRes.x,uFeather);
    a*=4.;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
      if(i==0 && j==0) continue;
      a+=coverage(uv+r*vec2(i,j))*(i==0 || j==0 ? 2. : 1.);
    }
    a/=16.;
  }
  return uChannel<0 ? 1.-a : a;
}
vec4 layerAt(vec2 uv){
  if(uSmooth==0) return textureLod(uLayer,uv,0.);
  // cubic B-spline from four bilinear reads
  vec2 n=vec2(textureSize(uLayer,0)), x=uv*n-.5, f=fract(x), i=x-f, g=1.-f;
  vec2 w0=g*g*g/6., w1=2./3.-f*f*(2.-f)*.5, w3=f*f*f/6., a=w0+w1, b=1.-a;
  vec2 lo=(i-.5+w1/a)/n, hi=(i+1.5+w3/b)/n;
  return a.y*(a.x*textureLod(uLayer,lo,0.)+b.x*textureLod(uLayer,vec2(hi.x,lo.y),0.))
    +b.y*(a.x*textureLod(uLayer,vec2(lo.x,hi.y),0.)+b.x*textureLod(uLayer,hi,0.));
}
uniform vec4 uOrientation; // inverse local rotation and reflection, column major
uniform vec2 uPivot;
uniform vec4 uCopies[24]; // offset in short-edge units, inverse rotation and scale
uniform int uCount, uMirror;
uniform vec4 uCamera;
uniform vec4 uTrack; // translation and inverse rotation / scale
uniform int uBlend, uFirst;
uniform float uOpacity, uKey, uSoft, uKinv, uScale, uTr, uGrain, uTime, uAlpha;   // uAlpha: carry the stack's transparency (PNG-sequence export)
uniform int uMask; uniform float uMPos, uMX, uMSize, uMW, uMSoft, uMInv;
// the layer's mask (1 inside), in frame coordinates: y from -1 to 1, x scaled to match; at least a pixel or two soft
float layerMask(){
  if(uMask == 0) return 1.;
  vec2 p = (gl_FragCoord.xy/uRes*2. - 1.)*vec2(uRes.x/uRes.y, 1.);
  float d;                                          // negative inside
  if(uMask == 1) d = uMPos - p.y;                   // top: above the edge
  else if(uMask == 2) d = p.y - uMPos;              // bottom: below it
  else if(uMask == 3) d = abs(p.y - uMPos) - uMSize*.5;
  else if(uMask == 4) d = length((p - vec2(uMX, uMPos))/vec2(.78, 1.)) - uMSize;
  else { vec2 q = gl_FragCoord.xy/uRes*2. - 1.; d = max(abs(q.x - uMX) - uMW*.5, abs(q.y - uMPos) - uMSize*.5); }   // panel: shares of the frame
  float s = max(uMSoft*.5, 3./uRes.y);
  if(uMask == 5) d -= s;                            // a panel's soft edge falls outside it, so panels that meet leave no seam
  float m = 1. - smoothstep(-s, s, d);
  return uMInv > .5 ? 1. - m : m;
}
float grainHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec3 ovl(vec3 b, vec3 l){ return mix(2.*b*l, 1. - 2.*(1. - b)*(1. - l), step(.5, b)); }
vec3 sft(vec3 b, vec3 l){ return mix(2.*b*l + b*b*(1. - 2.*l), sqrt(b)*(2.*l - 1.) + 2.*b*(1. - l), step(.5, l)); }
void main(){
  vec2 st = gl_FragCoord.xy/uRes;
  vec4 bt = uFirst == 1 ? vec4(0.) : texture(uBase, st);
  float ab = uAlpha > .5 ? bt.a : 1.;               // backdrop alpha; the backdrop is premultiplied in alpha mode
  vec3 b = uAlpha > .5 ? bt.rgb/max(bt.a, .0001) : bt.rgb;
  vec2 local = st - .5;
  float inFrame=1.;
  if(uWarpEdge>=0){
    // Coverage stores alpha and premultiplied luminance. Empty space is neutral.
    vec2 field=texture(uField,st).rg;
    float signedLight=2.*field.g-field.r;
    if(uWarpEdge==3){fragColor=vec4(vec3(.5+.5*signedLight),1.);return;}
    vec2 uv=st+signedLight*uWarp*min(uRes.x,uRes.y)/uRes;
    if(uWarpEdge==1) uv=1.-abs(mod(uv,2.)-1.);
    if(uWarpEdge==2) uv=fract(uv);
    if(uWarpEdge==0 && (any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))) inFrame=0.;
    local=uv-.5;
  }
  if(any(notEqual(uCamera,vec4(0.,0.,1.,0.)))){
    local=mat2(uCamera.z,-uCamera.w,uCamera.w,uCamera.z)*(local*uRes)/uRes+uCamera.xy;
  }
  if(any(notEqual(uTrack,vec4(0.,0.,1.,0.)))){
    vec2 p=(local-uTrack.xy*.5)*uRes;
    local=mat2(uTrack.z,-uTrack.w,uTrack.w,uTrack.z)*p/uRes;
  }
  // Work in pixels so portrait and landscape frames preserve proportions.
  if(any(notEqual(uOrientation,vec4(1.,0.,0.,1.)))){
    vec2 p=(local-uPivot*.5)*uRes;
    local=mat2(uOrientation.xy,uOrientation.zw)*p/uRes+uPivot*.5;
  }
  vec2 ls = (local - uOff*.5)/uScale + .5;
  float inside = step(0., ls.x)*step(ls.x, 1.)*step(0., ls.y)*step(ls.y, 1.);
  vec4 lt;
  if(uCount==0) lt=layerAt(clamp(ls,0.,1.));
  else {
    vec2 p=(local-uPivot*.5)*uRes;
    vec4 sum=vec4(0.);
    // Front to back, accumulating premultiplied coverage before the frame mask.
    for(int i=0;i<24;i++){
      if(i>=uCount || sum.a>=1.) break;
      vec4 tr=uCopies[i];
      vec2 q=mat2(tr.z,-tr.w,tr.w,tr.z)*(p-tr.xy*min(uRes.x,uRes.y));
      if(uMirror==1 && i%2==1) q.x=-q.x;
      vec2 uv=(q/uRes+(uPivot-uOff)*.5)/uScale+.5;
      if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) continue;
      vec4 src=layerAt(uv);
      if(uTr<.5) src.a=1.;
      if(uKey>0.){
        float light=dot(src.rgb,vec3(.299,.587,.114))/max(src.a,.0001);
        src*=smoothstep(uKey-uSoft-.001,uKey+uSoft+.001,uKinv>.5?1.-light:light);
      }
      sum+=(1.-sum.a)*src;
    }
    lt=sum;
    inside=1.;
  }
  float la = uTr > .5 || uCount>0 ? lt.a : 1.;
  vec3 l = uTr > .5 || uCount>0 ? lt.rgb/max(lt.a, .0001) : lt.rgb;
  float lum = dot(l, vec3(.299, .587, .114));
  float kl = uKinv > .5 ? 1. - lum : lum;
  float m = uKey > 0. && uCount==0 ? smoothstep(uKey - uSoft - .001, uKey + uSoft + .001, kl) : 1.;
  float a = inFrame*inside*m*la, mk = layerMask();
  if(uCapture==1){
    float alpha=clamp(a*mk*uOpacity,0.,1.);
    fragColor=vec4(alpha,alpha*clamp(lum,0.,1.),0.,1.);
    return;
  }
  if(uChannel!=0) mk*=matteAmount(st);
  vec3 c;
  if(uBlend == 0) c = l;
  else if(uBlend == 1) c = b + l;
  else if(uBlend == 2) c = 1. - (1. - b)*(1. - l);
  else if(uBlend == 3) c = b*l;
  else if(uBlend == 4) c = ovl(b, l);
  else if(uBlend == 5) c = sft(b, l);
  else if(uBlend == 6) c = abs(b - l);
  else if(uBlend == 7) c = b + l - 2.*b*l;
  else if(uBlend == 8) c = max(b, l);
  else if(uBlend == 9) c = min(b, l);
  else if(uBlend == 10 || uBlend == 11){
    float k = uTr > .5 || uKey>0. ? inside*la*m : inside*la*kl;
    c = uBlend == 10 ? b*k : b*(1. - k); a = 1.;
  }
  else c = min(b/max(1. - l, .001), vec3(1.));
  a *= mk;                                          // outside its mask the layer isn't there at all (stencils too)
  if(uAlpha > .5){
    // W3C compositing: the blend only applies where there is a backdrop, then source-over; output premultiplied
    if(uBlend == 10 || uBlend == 11){ float k = uTr > .5 || uKey>0. ? inside*la*m : inside*la*kl; k = mix(1., uBlend == 10 ? k : 1. - k, mk); fragColor = bt*mix(1., k, uOpacity); return; }
    float as = clamp(a*uOpacity, 0., 1.);
    vec3 cr = clamp(mix(l, c, ab), 0., 1.);
    fragColor = vec4(as*cr + (1. - as)*ab*b, as + ab*(1. - as));
    return;
  }
  vec3 o = clamp(mix(b, c, a*uOpacity), 0., 1.);
  // film grain for the whole stack, added once on the last layer (layers themselves render without it)
  if(uGrain > 0.) o = clamp(o + (grainHash(gl_FragCoord.xy + fract(uTime*7.13)*311.) - .5)*uGrain, 0., 1.);
  fragColor = vec4(o, 1.);
}`;
let compProg = null;
const layerFBs = [];
function getCompositor(){
  return compProg || (compProg = quadProgram(COMP_FS, ['uBase','uLayer','uCoverage','uField','uWarp','uWarpEdge','uChannel','uCapture','uSmooth','uFeather','uRes','uOff','uCamera','uTrack','uOrientation','uPivot','uCopies','uCount','uMirror','uBlend','uFirst','uOpacity','uKey','uSoft','uKinv','uScale','uTr','uGrain','uTime','uAlpha','uMask','uMPos','uMX','uMSize','uMW','uMSoft','uMInv']));
}
function ensureLayerFBs(w, h){ ensureFBSet(layerFBs, 3, w, h); }
/* Offscreen buffers for layers and the transparency matte are half-float (RGBA16F) where the GPU can
   render to them, so blend modes and dark gradients don't band; otherwise 8-bit. Decided once per
   context: the first incomplete half-float framebuffer switches everything to 8-bit. */
let fbFloat = null;
function fbHalfFloat(){ if(fbFloat === null) fbFloat = !!gl.getExtension('EXT_color_buffer_float'); return fbFloat; }
function ensureFBSet(arr, n, w, h, float=fbHalfFloat()){
  if(arr.length === n && arr[0].w === w && arr[0].h === h && arr[0].float === float) return;
  for(const f of arr){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); }
  arr.length = 0;
  for(let i = 0; i < n; i++){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if(float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    arr.push({fb, tex, w, h, float});
    if(float && i === 0 && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE){
      fbFloat = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ensureFBSet(arr, n, w, h);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function layerOrientation(layer){
  const a=(layer.turn || 0)*Math.PI/180;
  const c=Math.cos(a), s=Math.sin(a), x=layer.flipX?-1:1, y=layer.flipY?-1:1;
  return [x*c,-y*s,x*s,y*c];
}
/* Which part of a layer's own picture can reach the frame (#298): its mask's rectangle, or the whole frame, taken
   back through the compositor's moves (COMP_FS: camera, shared motion, turn, copies, offset and scale). Drawing is
   held to that box. L: the layer as composited, with keyframes and modulation applied; pivot: whose turn and copies
   apply. Returns [x, y, width, height] in pixels, or null when no part of it shows. */
let LAYER_BOXES = true;   // off: draw every layer in full (the render tests compare the two)
function maskRect(L, w, h){
  const m = Math.round(+L.mask || 0), full = [0, 0, w, h];
  if(!m || +L.mInv > .5) return full;
  const y = +L.mPos || 0, x = +L.mX || 0, size = L.mSize === undefined ? .6 : +L.mSize, s = Math.max((L.mSoft === undefined ? .05 : +L.mSoft)*.5, 3/h);   // the shader's soft edge
  let x0 = -1, x1 = 1, y0 = -1, y1 = 1;
  if(m === 1) y0 = y - s;
  else if(m === 2) y1 = y + s;
  else if(m === 3){ y0 = y - size*.5 - s; y1 = y + size*.5 + s; }
  else if(m === 4){ const rx = .78*(size + s)*h/w; x0 = x*h/w - rx; x1 = x*h/w + rx; y0 = y - size - s; y1 = y + size + s; }
  else { const mw = (L.mW === undefined ? 1 : +L.mW)*.5 + 2*s; x0 = x - mw; x1 = x + mw; y0 = y - size*.5 - 2*s; y1 = y + size*.5 + 2*s; }
  const px = (v, n) => Math.max(0, Math.min(n, (v*.5 + .5)*n));
  return [px(x0, w), px(y0, h), px(x1, w), px(y1, h)];
}
// a point of the frame (pixels) in the layer's own picture, for each of its copies: map(x, y, copy) → [x, y]
function layerUnmap(L, pivot, track, camera, ph, w, h){
  const cam = cameraPose(camera, pivot, ph, w, h), t = track ? trackPose(track, ph) : [0, 0, 1, 0], o = layerOrientation(pivot);
  const px = (+pivot.x || 0)*.5, py = (+pivot.y || 0)*.5, ox = (+L.x || 0)*.5, oy = (+L.y || 0)*.5, scale = Math.max(.05, +L.scale || 1);
  const copies = pivot.repeater ? copyTransforms(pivot.repeater, ph) : null, short = Math.min(w, h);
  return {n: copies ? copies.length/4 : 1, map(fx, fy, i){
    let x = fx - w*.5, y = fy - h*.5;
    [x, y] = [cam[2]*x + cam[3]*y + cam[0]*w, cam[2]*y - cam[3]*x + cam[1]*h];
    x -= t[0]*.5*w; y -= t[1]*.5*h;
    [x, y] = [t[2]*x + t[3]*y, t[2]*y - t[3]*x];
    x -= px*w; y -= py*h;
    [x, y] = [o[0]*x + o[2]*y, o[1]*x + o[3]*y];
    if(copies){
      const c = copies[4*i + 2], s = copies[4*i + 3];
      x -= copies[4*i]*short; y -= copies[4*i + 1]*short;
      [x, y] = [c*x + s*y, c*y - s*x];
      if(pivot.repeater.mirror && i % 2) x = -x;
    }
    return [(x + (px - ox)*w)/scale + w*.5, (y + (py - oy)*h)/scale + h*.5];
  }};
}
function layerBox(L, pivot, track, camera, ph, w, h){
  const [rx0, ry0, rx1, ry1] = maskRect(L, w, h);
  if(rx1 <= rx0 || ry1 <= ry0) return null;
  const {n, map} = layerUnmap(L, pivot, track, camera, ph, w, h);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for(let i = 0; i < n; i++){
    let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity;
    for(const [fx, fy] of [[rx0, ry0], [rx1, ry0], [rx0, ry1], [rx1, ry1]]){   // every step is affine, so the corners are enough
      const [x, y] = map(fx, fy, i);
      a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y);
    }
    if(a1 < 0 || b1 < 0 || a0 > w || b0 > h) continue;   // this copy is out of sight
    x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1);
  }
  if(!(x1 >= x0)) return null;
  // two pixels more on each side for the texture filter
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(w, Math.ceil(x1) + 2); y1 = Math.min(h, Math.ceil(y1) + 2);
  return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
}
/* Smaller buffers for smaller layers (#299). A layer that covers a quarter of the frame's pixels doesn't need all of
   them drawn: its picture goes into a buffer about its size on screen, and is composited from there. The sizes are
   fixed, so a scale that moves doesn't reallocate buffers every frame. */
const DETAIL_SIZES = [1/4, 3/8, 1/2, 2/3, 5/6, 1];
// Visualizers with lines, dots or streaks a set number of pixels wide: in a smaller picture those would show thicker or
// brighter, so Auto draws them in full. `npm run test:render -- --full` finds any that belong here
const DETAIL_FULL = new Set(['bands', 'beadCoils', 'cymatics', 'dripCurtain', 'fractal', 'glyphSynth', 'gradientGlass', 'gradLens', 'gridWreck', 'iridescent',
  'lines', 'marbling', 'markerVortex', 'particles', 'pictureDust', 'portal', 'prism', 'retroGrid', 'signalOrchard', 'specimen', 'splinters', 'streakTunnel',
  'textHalftone', 'textMarquee', 'textSynth', 'textTopo', 'texture']);
const DETAIL_SETTLE = 30;   // frames a layer must fit a smaller buffer before it moves there; it moves to a larger one at once
const DETAIL_KEEP = 300;    // stack draws a buffer may go unused before it is freed
const detailFBs = new Map();   // size -> {layer, matte, points: buffer sets, w, h, used: the draw it last served}
let LAYER_DETAIL = true;   // off: draw every layer at the frame's size (the render tests compare the two)
let AUTO_DETAIL = true;    // off while proofs are drawn: like exports, they show Auto layers in full
let DETAIL = null;         // the entry being drawn into, or null at the frame's size
let detailDraws = 0;
// the size of the picture a scene is being drawn at
const drawW = ()=> DETAIL ? DETAIL.w : viewW(), drawH = ()=> DETAIL ? DETAIL.h : viewH();
function freeDetail(idle = 0){
  for(const [size, D] of detailFBs) if(detailDraws - D.used >= idle){
    for(const f of [...D.layer, ...D.matte, ...D.points]){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); }
    detailFBs.delete(size);
  }
}
function detailBuffers(size, w, h){
  let D = detailFBs.get(size);
  if(!D) detailFBs.set(size, D = {layer: [], matte: [], points: []});
  D.w = Math.max(1, Math.round(w*size)); D.h = Math.max(1, Math.round(h*size)); D.used = detailDraws;
  ensureFBSet(D.layer, 1, D.w, D.h);
  return D;
}
// how many frame pixels one pixel of a full-size layer covers, along an edge: its scale, copies, shared motion and camera together
function layerReach(L, pivot, track, camera, ph, w, h){
  const cam = cameraPose(camera, pivot, ph, w, h), t = track ? trackPose(track, ph) : [0, 0, 1, 0];
  return Math.max(.05, +L.scale || 1)*(pivot.repeater ? pivot.repeater.size : 1)/(Math.hypot(cam[2], cam[3])*Math.hypot(t[2], t[3]));
}
// Auto: the smallest size that still has a pixel for every one shown. L keeps the size it is at, so one that hovers around a step stays put
function autoDetail(L, reach){
  const fit = DETAIL_SIZES.find(s => s >= reach - .001) || 1, at = L._detail;
  if(!at || fit >= at.size){ L._detail = {size: fit, fits: 0}; return fit; }
  if(++at.fits >= DETAIL_SETTLE) L._detail = {size: fit, fits: 0};
  return L._detail.size;
}
// Effects and trails read or keep full-size pictures, and an Overview tile is small already. Exports, proofs and PNGs draw
// Auto layers in full; so do displaced layers, whose map can stretch any part of them
function detailSize(L, reach, displaced){
  const sc = SCENES[L.st.scene], set = DETAIL_CHOICES[L.detail | 0][1];
  if(!LAYER_DETAIL || VIEW || sc.kind === 'fx' || sc.feedback) return 1;
  if(set) return set;
  if(!AUTO_DETAIL || DETAIL_FULL.has(L.st.scene) || displaced || simExact || (recording && !recording.bench)) return 1;
  // 3D forms have hard edges, which shrinking the picture smooths: leave a small one some pixels to shrink
  return autoDetail(L, sc.kind === '3d' ? Math.max(reach, Math.min(reach*1.15, 2/3)) : reach);
}
// a box in the frame-size picture, in the smaller one: whole pixels, with two to spare for the filter
function detailBox(box, D, w, h){
  const kx = D.w/w, ky = D.h/h, x0 = Math.max(0, Math.floor(box[0]*kx) - 2), y0 = Math.max(0, Math.floor(box[1]*ky) - 2);
  return [x0, y0, Math.min(D.w, Math.ceil((box[0] + box[2])*kx) + 2) - x0, Math.min(D.h, Math.ceil((box[1] + box[3])*ky) + 2) - y0];
}
function compositeLayer(L, baseTex, first, grain, now, track, ph, capture, coverage, pivot=L, field=null, preview=false, own=layerFBs[0], smooth=false){   // own: the buffer holding the layer's picture
  const {pr, loc} = getCompositor(), w = viewW(), h = viewH();   // the whole frame, or an Overview tile's corner (VIEW)
  gl.useProgram(pr);
  gl.viewport(0, 0, w, h);
  bindQuad();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,coverage || layerFBs[0].tex);
  gl.uniform1i(loc.uCoverage,0);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,field || layerFBs[0].tex);
  gl.uniform1i(loc.uField,3);
  gl.uniform2f(loc.uWarp,L.warpX || 0,L.warpY || 0);
  gl.uniform1i(loc.uWarpEdge,field ? (preview?3:L.warpEdge) : -1);
  gl.uniform1i(loc.uCapture,capture?1:0);
  gl.uniform1i(loc.uChannel,coverage ? (L.matteLuma?2:1)*(L.matteInvert?-1:1) : 0);
  gl.uniform1f(loc.uFeather,coverage ? L.matteBlur || 0 : 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, own.tex);
  gl.uniform1i(loc.uSmooth,smooth?1:0);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, baseTex || layerFBs[0].tex);
  gl.uniform1i(loc.uLayer, 1); gl.uniform1i(loc.uBase, 2);
  gl.uniform2f(loc.uRes, w, h);
  gl.uniform4f(loc.uCamera,...cameraPose(LAYERS[0]?.camera,pivot,ph,w,h));
  if(track) gl.uniform4f(loc.uTrack,...trackPose(track,ph));
  else gl.uniform4f(loc.uTrack,0,0,1,0);
  gl.uniform4f(loc.uOrientation,...layerOrientation(pivot));
  const repeat=pivot.repeater;
  gl.uniform1i(loc.uCount,repeat?.count || 0);
  if(repeat){
    gl.uniform1i(loc.uMirror,repeat.mirror);
    gl.uniform4fv(loc.uCopies,copyTransforms(repeat,ph));
  }
  gl.uniform2f(loc.uPivot,+pivot.x || 0,+pivot.y || 0);
  gl.uniform2f(loc.uOff, +L.x || 0, +L.y || 0);
  gl.uniform1i(loc.uBlend, L.blend|0); gl.uniform1i(loc.uFirst, first ? 1 : 0);
  gl.uniform1f(loc.uOpacity, +L.opacity); gl.uniform1f(loc.uKey, +L.key); gl.uniform1f(loc.uSoft, +L.soft);
  gl.uniform1f(loc.uKinv, +L.kinv || 0); gl.uniform1f(loc.uTr, isTransparent(L.st) ? 1 : 0); gl.uniform1f(loc.uScale, Math.max(.05, +L.scale || 1));
  gl.uniform1f(loc.uGrain, grain || 0); gl.uniform1f(loc.uTime, now || 0);
  gl.uniform1f(loc.uAlpha, recording && recording.alpha ? 1 : 0);
  gl.uniform1i(loc.uMask, Math.round(+L.mask || 0)); gl.uniform1f(loc.uMPos, +L.mPos || 0); gl.uniform1f(loc.uMX, +L.mX || 0);
  gl.uniform1f(loc.uMSize, L.mSize === undefined ? .6 : +L.mSize); gl.uniform1f(loc.uMW, L.mW === undefined ? 1 : +L.mW); gl.uniform1f(loc.uMSoft, L.mSoft === undefined ? .05 : +L.mSoft); gl.uniform1f(loc.uMInv, +L.mInv || 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,null);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,null);
}
// entry point used by the live view, PNG and every exporter; the result goes to OUT_FB (null = the canvas)
function previewDisplacement(){
  return !recording && !overviewOn && !xfade && !tlPlay && !VIEW && LAYERS[ACTIVE]?.displace &&
    document.getElementById('previewField')?.checked && matteSource(LAYERS[ACTIVE],LAYERS,'displace');
}
function scenesInUse(){
  if(!layered()) return [S.scene, ...showPrograms(S, LAYERS)];
  const vis=previewDisplacement() ? [LAYERS[ACTIVE]] : soloLayers() || LAYERS.filter(l=>layerOn(l));
  return layerPrograms(vis.flatMap(l=>[l,matteSource(l,LAYERS),matteSource(l,LAYERS,'displace')].filter(Boolean)),LAYERS);
}
let TL_BLANK = false;   // a gap in the playing timeline (14d-timeline.js): draw() shows black
let TL_FADE = 1;        // how far the timeline's base clip has faded in (1: fully; 0: black)
let TL_OVER = [];       // clips on the timeline's blended lanes, bottom to top: {look: {layers, active, s}, ph, blend, op}, and in a transition from: {look, ph, op}, kind, k
const tlOverScenes = () => [].concat(...TL_OVER.flatMap(o => o.from ? [o.from, o] : [o]).map(o => layerPrograms(drawnLayers(o.look.layers), o.look.layers)));
function draw(ph, now){
  if(!scenesReady(scenesInUse().concat(xfScenes(), tlOverScenes()))) return;   // keep the last picture until every shader is compiled
  if(!VIEW) lookCut(now);
  const finish = (!TL_BLANK || TL_OVER.length) && !VIEW && (GRADE.black || GRADE.shoulder || GRADE.dither);
  const target = OUT_FB, effects = TL_BLANK && !TL_OVER.length ? [] : rackLayers(now);   // Output effects (12g-output-rack.js)
  if(finish) ensureFBSet(gradeBuffers,1,canvas.width,canvas.height);
  if(effects.length) ensureFBSet(rackFBs,1,canvas.width,canvas.height);
  const graded = finish ? gradeBuffers[0].fb : target;
  OUT_FB = effects.length ? rackFBs[0].fb : graded;
  try{
    if(!TL_OVER.length || !drawTlOver(ph, now)){
      if(TL_BLANK){ gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
      drawTlBase(ph, now);
    }
    if(effects.length){
      if(RACK.type) drawFlyerOverlay(ph);
      drawRack(effects, ph, now, graded);
    }
  }finally{ OUT_FB = target; }
  if(finish){ gl.bindFramebuffer(gl.FRAMEBUFFER,target); drawGrade(); }
  if(!(effects.length && RACK.type)) drawFlyerOverlay(ph);   // the show's type on top (12c-flyer-overlay.js)
}
// the timeline's base, dimmed towards black while its clip fades in or out (TL_FADE)
const tlDimFB = [];
function drawTlBase(ph, now){
  const out = OUT_FB;
  if(TL_FADE < 1) ensureFBSet(tlDimFB, 1, canvas.width, canvas.height);
  const dim = TL_FADE < 1 ? tlDimFB[0] : null;
  if(dim) OUT_FB = dim.fb;
  try{
    if(xfade) drawXfade(ph, now);   // a transition between two looks
    else drawStack(ph, now);
  } finally { OUT_FB = out; }
  if(dim) xfMix(dim.tex, dim.tex, out, 'dip', (1 - TL_FADE)/2);   // a dip on its way out: the picture, darker
}
// the timeline's blended lanes: the picture under them goes into a buffer, then each lane's clip is laid over it
// with the lane's blend mode, its bottom layer taking the blend. A lane in a transition is drawn twice, once with
// the clip going out laid over the picture below and once with the one coming in, and the transition blends the two:
// so every kind works there, and the lanes below never show through half way. A clip fading in or out blends the
// picture without it into the picture with it
const tlFBs = [], tlMixFBs = [];
function drawTlOver(ph, now){
  const w = canvas.width, h = canvas.height, out = OUT_FB;
  ensureFBSet(tlFBs, 2, w, h);
  if(!tlFBs[0] || !tlFBs[1]) return false;
  if(TL_OVER.some(o => o.from || o.op < 1)) ensureFBSet(tlMixFBs, 2, w, h);
  try{
    OUT_FB = tlFBs[0].fb;
    if(TL_BLANK){ gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    else drawTlBase(ph, now);
    let base = tlFBs[0];
    TL_OVER.forEach((o, i)=>{
      const dst = i === TL_OVER.length - 1 ? null : tlFBs[(i + 1) % 2], to = dst ? dst.fb : out;
      const lay = (c, fb, op) => {
        const keep = {L: LAYERS, A: ACTIVE, S};
        OUT_FB = fb; LAYERS = c.look.layers; ACTIVE = c.look.active; S = c.look.s;
        try{ drawStack(c.ph, now, {fb: base.fb, tex: base.tex, blend: o.blend, op}); }
        finally{ LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; }
      };
      const [m0, m1] = tlMixFBs;
      if(o.from && m0 && m1){ lay(o.from, m0.fb, o.from.op); lay(o, m1.fb, o.op); xfMix(m0.tex, m1.tex, to, o.kind, o.k); }
      else if(o.op < 1 && m1){ lay(o, m1.fb, 1); xfMix(base.tex, m1.tex, to, 'fade', o.op); }
      else lay(o, to, o.op);
      base = dst;
    });
  } finally { OUT_FB = out; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  return true;
}
// Animation is transient. Never save a sampled value back into a clip's base look.
const clipValues = new WeakMap(), keyValues = new WeakMap();   // st -> {opacity, scale, hue}, and st -> {p, g, bg, layer}: slider values from keyframes (14d-timeline.js)
// a state's sliders in one group, and a layer's own settings, with the clip's keyframes in place
// st -> {p, g}: slider values that hold for one draw, set by drawStack and gone after it (routes on a form's own sliders, keys held in keyboard play, and recorded performances)
const liveValues = new WeakMap();
const keyed = (st, scope) => { const k = keyValues.get(st)?.[scope], v = liveValues.get(st)?.[scope]; return k || v ? Object.assign({}, st[scope], k, v) : st[scope]; };
const keyedLayer = L => { const k = keyValues.get(L.st)?.layer, F = L.formats ? formatLayer(L) : L; return k ? Object.assign({}, F, k) : F; };
// the current look (one visualizer or the layer stack) into OUT_FB; over: lay it over a picture already drawn
// ({fb, tex, blend, op}: its bottom layer blends with the lane's mode, at the clip's opacity)
// A link only resolves with one unambiguous body in the current look.
function shoulderParent(layer, stack){
  if(layer.st.scene!=='relicBearer') return null;
  const own=keyed(layer.st,'p');
  if(!own.attach || own.solo) return null;
  const bodies=stack.filter(l=>l.st.scene==='boneOracle');
  return bodies.length===1 ? bodies[0] : null;
}
function wingDrift(layer, stack, ph){
  if(layer.st.scene!=='thornWings') return 0;
  const bodies=stack.filter(l=>l.st.scene==='boneOracle');
  if(bodies.length!==1) return 0;
  const body=keyedLayer(bodies[0]), phase=((ph*body.rate+body.off)%1+1)%1;
  const pose=shoulderPose(body.st,phase);
  return pose.lift*pose.zoom*(clipValues.get(body.st)?.scale ?? body.scale)/(clipValues.get(layer.st)?.scale ?? keyedLayer(layer).scale);
}
function drawStack(ph, now, over){
  if(!over && !layered()){
    const keys = clipValues.get(S);
    const layer=LAYERS[0];
    if(!layer?.camera && !layer?.formats && !layer?.repeater && !layer?.routes && !layer?.track && !layer?.turn && !layer?.flipX && !layer?.flipY && keys?.opacity == null && keys?.scale == null && !keyValues.get(S)?.layer && !perfMovesLayer(layer)){
      const p = layer && liveParams(layer, ph, now), g = liveView(layer, ph);   // keys being played, and a recorded performance
      if(p || g) liveValues.set(S, {p, g});
      gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB);
      try{ drawScene(S, ph, now); } finally { liveValues.delete(S); }
      return;
    }
  }
  const w = viewW(), h = viewH();   // an Overview tile (VIEW) draws its stack at its own size
  ensureLayerFBs(w, h);
  detailDraws++; freeDetail(DETAIL_KEEP);
  const preview=!over && previewDisplacement();
  const vis = preview ? [LAYERS[ACTIVE]] : (!over && soloLayers()) || LAYERS.filter(l => layerOn(l));   // Solo previews one layer (never in exports)
  if(!vis.length && over){   // nothing to lay over: the picture under it shows as it is
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, over.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, OUT_FB);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    return;
  }
  if(!vis.length){ gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  let base = over ? over.tex : null;
  for(const l of LAYERS){ const p = liveParams(l, ph, now), g = liveView(l, ph); if(p || g) liveValues.set(l.st, {p, g}); }
  // grain once for the whole stack: the strongest Grain among the visible layers (GIF exports turn it off)
  const keepGrain = grainOverride, stackGrain = grainOverride ?? Math.max(0, ...vis.map(l => +keyed(l.st,'g').grain || 0));
  grainOverride = 0;
  try{
    // a layer as it is composited: its keyed sliders, modulation, the clip's opacity and scale keys, then the lane it is on
    function placed(L,k,capture){
      const parent=shoulderParent(L,LAYERS), owner=trackOwner(L,LAYERS), now1=routedLayer(keyedLayer(L),ph,now);
      const pivot=owner===L ? now1 : routedLayer(keyedLayer(owner),ph,now);
      const keys = clipValues.get(L.st);
      const mixed = capture ? {...now1,...keys} : keys ? {...now1, ...keys, opacity:(keys.opacity ?? now1.opacity)*(over ? over.op : 1), blend:over && k===0 ? over.blend : now1.blend} : over ? Object.assign({}, now1, {opacity: (+now1.opacity)*over.op}, k === 0 ? {blend: over.blend} : null) : now1;
      return {parent, owner, pivot, layer:parent ? {...mixed,x:pivot.x,y:pivot.y,scale:clipValues.get(parent.st)?.scale ?? pivot.scale} : mixed};
    }
    // Trails and simulations move on each frame, so they are always drawn
    const keepsState = l => !!(SCENES[l.st.scene].feedback || SCENES[l.st.scene].sim);
    const unseen = (P,L) => LAYER_BOXES && !preview && !(P.layer.opacity > 0) && !keepsState(L);
    function pass(L,k,capture,coverage,field,P){
      const fbk = !!SCENES[L.st.scene].feedback;
      // no box for Trails (its next frame reads all of this one) or a displaced layer (it can be read from anywhere)
      const box = !LAYER_BOXES || fbk || field || preview ? undefined : unseen(P,L) ? null : layerBox(P.layer,P.pivot,P.owner.track,LAYERS[0]?.camera,ph,w,h);
      if(fbk) feedbackBegin(L, w, h, now, SCENES[L.st.scene].below, ph);   // before the layer's buffer is bound: it may clear its own
      const reach = layerReach(P.layer,P.pivot,P.owner.track,LAYERS[0]?.camera,ph,w,h);
      const size = preview || box === null ? 1 : detailSize(L, reach, !!field), D = size < 1 ? detailBuffers(size, w, h) : null;
      const own = D ? D.layer[0] : layerFBs[0];
      gl.bindFramebuffer(gl.FRAMEBUFFER, own.fb);
      gl.viewport(0, 0, own.w, own.h); gl.clearColor(0, 0, 0, recording && recording.alpha ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const clock=keyedLayer(P.parent || L);
      const r = Math.max(1, Math.round(+clock.rate || 1)), lp = ((ph*r + (+clock.off || 0)) % 1 + 1) % 1;
      FX_SRC = base;   // effect layers read the stack so far (null under the bottom layer: black)
      LAYER_LOOP = masterLoop()/r;   // this layer's own loop length (Strobe's safety cap)
      DRAW_BOX = box && box[2]*box[3] < w*h ? (D ? detailBox(box, D, w, h) : box) : null;
      DETAIL = D;
      STEER = P.steer || null;
      VIEW_SHIFT = focalShift(P.parent || L, P.owner, LAYERS[0]?.camera, w, h);
      try{ if(box !== null || keepsState(L)) withLinkedPal(L, ()=>drawScene(L.st, lp, now, P.parent?.st, wingDrift(L,LAYERS,ph))); }
      finally { STEER = DETAIL = DRAW_BOX = FX_SRC = FX_PREV = FX_WAS = FX_THEN = null; FX_DT = 0; LAYER_LOOP = 0; VIEW_SHIFT = [0, 0]; }
      if(fbk && SCENES[L.st.scene].below) keepBelow(L, base, w, h);
      if(fbk) feedbackEnd(L, w, h);   // keep what it drew for its next frame
      const dst = capture ? capture[0] : k === vis.length - 1 ? null : layerFBs[1 + (k % 2)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : OUT_FB);
      compositeLayer(P.layer, base, k === 0 && !over, k === vis.length - 1 && !over ? stackGrain : 0, now, P.owner.track, ph, capture, coverage, P.pivot, field, !!preview, own, !!D && reach > size + .001);   // the picture under a lane has its grain already
      if(!capture) base = dst ? dst.tex : null;
    }
    // One capture suffices unless the target has two different input maps.
    const cached=new Map();
    function captureSource(src,k,buffers,depth=false){
      if(!src) return null;
      const last=cached.get(buffers);
      if(last?.src!==src || last.depth!==depth){
        ensureFBSet(buffers,1,w,h);
        const P=placed(src,k,true);
        if(depth) P.steer={prog:src.st.scene+'#depth',depth};
        pass(src,k,buffers,null,null,P);
        cached.set(buffers,{src,depth});
      }
      return buffers[0].tex;
    }
    vis.forEach((L,k)=>{
      const P=placed(L,k,false), hidden=unseen(P,L);
      const shows=s=>s && (!hidden || keepsState(s)) ? s : null;   // a hidden layer needs no matte
      const src=shows(matteSource(L,LAYERS));
      const map=shows((preview || P.layer.warpX || P.layer.warpY) && matteSource(L,LAYERS,'displace'));
      const coverage=captureSource(src,k,coverageFBs);
      const field=captureSource(map,k,src && map!==src ? fieldFBs : coverageFBs);
      const steer=preview || hidden && !keepsState(L) ? null : steerOf(L,LAYERS);
      if(steer) P.steer={prog:steer.prog,...steerField(captureSource(steer.src,k,steerFBs,steer.depth),P.layer,h),
        amounts:[0,1,2].map(i=>steer.to[i] ? +P.layer['steer'+(steer.to[i][1]+1)] || 0 : 0),
        ...steerPlace(P.layer,P.pivot,P.owner.track,LAYERS[0]?.camera,ph,w,h)};
      pass(L,k,false,coverage,field,P);
    });
  } finally { grainOverride = keepGrain; for(const l of LAYERS) liveValues.delete(l.st); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
}

/* Feedback (Trails): each such layer keeps its own last two frames on the layer object (never saved).
   It reads the older and its picture is copied into the other; the pair swaps once per output frame,
   when 'now' moves on, so anti-aliasing sub-frames all read the same history. dt is the time since
   the last frame, so trails behave the same at any frame rate; a jump back or a long gap (a seek, an
   export starting) clears them. Exports call resetFeedback() and render a few seconds first. */

let FB_GEN = 0; let feedbackEpoch = 0;
function resetFeedback(){ FB_GEN++; }
function fbClear(f){ gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.viewport(0, 0, f.w, f.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
function feedbackBegin(L, w, h, now, below, ph){
  if(L._fb && L._fb.epoch !== feedbackEpoch) delete L._fb;
  const F = L._fb || (L._fb = {epoch: feedbackEpoch, set: [], now: null, dt: 0, gen: -1});
  let moved = false;
  const sized = F.set.length === 2 && F.set[0].w === w && F.set[0].h === h && F.set[0].float === fbHalfFloat();
  ensureFBSet(F.set, 2, w, h);
  if(!sized || F.gen !== FB_GEN){ F.set.forEach(fbClear); F.now = null; F.gen = FB_GEN; }
  if(now !== F.now){
    const dt = F.now === null ? 0 : now - F.now;
    if(F.now !== null && !(dt > 0 && dt < .5)){ F.set.forEach(fbClear); F.dt = 0; }
    else F.dt = dt;
    F.now = now; moved = true; F.set.reverse();   // last frame's picture becomes the one read
  }
  FX_PREV = F.set[0].tex; FX_DT = F.dt;
  if(below){   // the datamoshes measure movement, so they also keep the picture below them as it was
    F.below ||= []; ensureFBSet(F.below, 2, w, h);
    if(below === 'stuck') stuckStep(L, F, ph, now, moved);
    else if(moved) F.below.reverse();
    FX_WAS = F.below[0].tex; FX_THEN = F.below[1].tex;
  }
}
// keep the picture an effect reads (a texture) for its next frame
let copyFB = null;
/* Datamosh bloom repeats one movement, so it keeps two frames in a row and holds on to them until it starts again.
   F.stuck: what started it (id), how many of the two frames it has (n), when it got the second (at) and the time between them (dt) */
function stuckStep(L, F, ph, now, moved){
  const p = L.st.p, id = p.when < .5 ? 'l' + Math.floor(ph*Math.max(1, Math.round(p.cuts)) + 1e-6) : p.when < 1.5 ? 'c' + LOOK_CUT.at : 'k' + (kickCount() < 0 ? Math.floor(ph*4 + 1e-6) : kickCount());
  let k = F.stuck;
  if(!k || moved && !(F.dt > 0)) k = F.stuck = {id: p.when < .5 ? null : id, n: 3, at: now, dt: 0};   // 3: nothing to repeat until something starts it
  if(moved && k.n === 1){ k.n = 2; k.dt = now - k.at; k.at = now; }
  if(moved && (k.id !== id || k.n === 2 && k.at === now && LOOK_CUT.at === now)) F.stuck = k = {id, n: 0, at: now, dt: 0};   // two frames either side of a cut are no movement
  FX_STUCK = k.n === 2 ? [now - k.at, k.dt] : [0, 0];
}
function keepBelow(L, tex, w, h){
  const F = L._fb; if(!F?.below) return;
  let to = F.below[1];
  if(F.stuck){ const k = F.stuck; if(k.n === 0){ to = F.below[0]; k.n = 1; } else if(k.n !== 2 || k.at !== F.now) return; }
  if(!tex){ fbClear(to); return; }
  if(!copyFB) copyFB = gl.createFramebuffer();
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, copyFB); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
// when what plays last changed to something else (another look, preset or clip), in the clock draw() is given
const LOOK_CUT = {key: null, at: -1e9, last: -1e9, ids: new WeakMap(), n: 0};   // ids: each stack of layers seen, so two clips of one look count as a change
function lookCut(now){
  if(!LOOK_CUT.ids.has(LAYERS)) LOOK_CUT.ids.set(LAYERS, ++LOOK_CUT.n);
  const key = LOOK_CUT.ids.get(LAYERS) + '|' + LAYERS.map(l => l.st.scene + (l.st.bank|0)).join() + '|' + S.scene + (S.bank|0) + '|' + TL_OVER.map(o => o.look.s.scene).join();
  const gap = now - LOOK_CUT.last;   // after a seek, a pause or an export's start there is no old picture to carry over
  if(LOOK_CUT.key !== null && LOOK_CUT.key !== key && gap >= 0 && gap < .5) LOOK_CUT.at = now;
  if(LOOK_CUT.at > now) LOOK_CUT.at = -1e9;
  LOOK_CUT.key = key; LOOK_CUT.last = now;
}
function feedbackEnd(L, w, h){
  if(L._fb && L._fb.epoch !== feedbackEpoch) delete L._fb;
  const F = L._fb;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, layerFBs[0].fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.set[1].fb);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}

// how many scene renders one frame of the stack takes (some transparent layers render twice: singlePassTransparency)
function layerCostText(){
  const vis = LAYERS.filter(l=>layerOn(l, editFormat())), tr = vis.filter(l=>isTransparent(l.st) && !singlePassTransparency(l.st.scene)).length, passes = vis.length + tr;
  return `This stack renders ${passes} scene pass${passes === 1 ? '' : 'es'} per frame${tr ? ` (${tr} of them to work out transparency)` : ''}${passes > 2 && !autoRes() ? '; if playback stutters, try View → Preview quality → Auto' : ''}.`;
}
// the Add-a-layer search: every visualizer and effect the query matches (the sidebar search's rules: by
// visualizer or preset name), in list order (forms, then text, then effects), each with the preset to start
// on: the first preset the query named, else the visualizer's first. With nothing typed only the sets that are on are
// listed (06c-sets.js); a search looks through all of them, and what is in a set that is off comes last, marked off
const LAYER_ADD_GROUPS = [['forms', 'Forms'], ['text', 'Text'], ['fx', 'Effects (change the layers below)']];
function layerAddMatches(q){
  const out = [];
  for(const [g] of LAYER_ADD_GROUPS) for(const v of VIS_ORDER){
    if((SCENES[v].section || 'forms') !== g) continue;
    const list = bankList(v), m = visMatch(q, SCENES[v].name, list.map(e => e.name));
    if(m) out.push({vis: v, group: g, off: !offered(v), preset: Math.max(m.preset, 0), presetName: m.preset >= 0 ? list[m.preset].name : ''});
  }
  return out.filter(h => !h.off).concat(q && String(q).trim() ? out.filter(h => h.off) : []);
}
// the search box: focus it to list everything, type to filter, ↑/↓ to move, Enter or a click picks the
// highlighted match (by default adding it as a new layer on top; the timeline's lane picker passes its own), Esc clears (then leaves)
function layerAddSearch(box, ul, onPick = (vis, preset) => addLayer(vis, preset)){
  let hits = [], hi = 0;
  const show = on => { ul.hidden = !on; box.setAttribute('aria-expanded', on ? 'true' : 'false'); if(!on) box.removeAttribute('aria-activedescendant'); };
  const mark = () => ul.querySelectorAll('li[data-k]').forEach(li => { const on = +li.dataset.k === hi; li.classList.toggle('hi', on); li.setAttribute('aria-selected', on ? 'true' : 'false');
    if(on){ box.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({block: 'nearest'}); } });
  const render = () => {
    hits = layerAddMatches(box.value); hi = 0; ul.innerHTML = '';
    let g = null;
    hits.forEach((h, k) => {
      const head = h.off ? 'off' : h.group;
      if(head !== g){ g = head; const li = document.createElement('li'); li.className = 'grp'; li.setAttribute('role', 'presentation'); li.textContent = h.off ? 'From sets that are off' : LAYER_ADD_GROUPS.find(x => x[0] === g)[1]; ul.appendChild(li); }
      const li = document.createElement('li');
      li.id = 'lyAddO' + k; li.dataset.k = k; li.setAttribute('role', 'option');
      li.innerHTML = `<span>${esc(SCENES[h.vis].name)}</span>${h.off && !h.presetName ? `<small>${esc(homeSet(h.vis).name)}</small>` : ''}${h.presetName ? `<small>${esc(h.presetName)}</small>` : ''}`;
      li.onpointerdown = e => e.preventDefault();   // keep the focus in the box
      li.onclick = () => onPick(h.vis, h.preset);
      ul.appendChild(li);
    });
    if(!hits.length){ const li = document.createElement('li'); li.className = 'none'; li.textContent = 'No visualizer or preset matches.'; ul.appendChild(li); }
    else if(!box.value.trim() && hits.length < VIS_ORDER.length){ const li = document.createElement('li'); li.className = 'none'; li.textContent = 'These are the sets you have on. Type to search all of them.'; ul.appendChild(li); }
    show(true); mark();
  };
  box.onfocus = render;
  box.oninput = render;
  box.onblur = () => show(false);
  box.onkeydown = e => {
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); if(ul.hidden) render(); else if(hits.length){ hi = (hi + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; mark(); } }
    else if(e.key === 'Enter'){ e.preventDefault(); const h = hits[hi]; if(!ul.hidden && h) onPick(h.vis, h.preset); }
    else if(e.key === 'Escape'){ e.preventDefault(); if(box.value){ e.stopPropagation(); box.value = ''; render(); } else { show(false); box.blur(); } }
  };
}
/* panel section */
const lockTitle = l => l.lock ? 'Locked: Randomise leaves this layer alone (click to unlock)' : 'Lock: keep this layer when randomising';
function layerLabel(l){
  return l.label || SCENES[l.st.scene].name;
}
function copyLayerLabel(l){
  const base=layerLabel(l).replace(/ copy( \d+)?$/,'').slice(0,36);
  const names=new Set(LAYERS.map(layerLabel));
  let candidate=base+' copy', i=2;
  while(names.has(candidate)) candidate=base+' copy '+i++;
  return candidate;
}
function layerActions(sec){
  const current=LAYERS[ACTIVE];
  const input=sec.querySelector('#layerLabel'), rename=sec.querySelector('#layerRename');
  const duplicate=sec.querySelector('#layerDuplicate');
  input.value=current.label || '';
  input.placeholder=SCENES[current.st.scene].name;
  const reset=()=>{ input.value=current.label || ''; rename.disabled=true; };
  input.oninput=()=>{ rename.disabled=input.value.trim()===(current.label || ''); };
  input.onkeydown=e=>{
    if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); reset(); input.blur(); }
  };
  saveOnEnter(input,rename);
  rename.onclick=()=>{
    flushPendingSave();
    const name=input.value.trim().slice(0,48);
    if(name) current.label=name;
    else delete current.label;
    buildPanel(); saveHash();
    document.getElementById('layerLabel').focus({preventScroll:true});
  };
  duplicate.onclick=()=>{
    if(current.st.scene==='boneOracle' && LAYERS.some(l=>trackOwner(l,LAYERS)===current && l!==current) &&
       !confirm('A second body will detach the linked wings and arms. Duplicate this body anyway?')) return;
    flushPendingSave();
    const copy=newLayer(clone(current.st),layerProps(current));
    // A new source cannot take ownership of references to the original.
    delete copy.matteId; delete copy.keyId;
    copy.label=copyLayerLabel(current);
    const list=LAYERS.slice();
    list.splice(ACTIVE+1,0,copy);
    if(SOLO===current) SOLO=copy;
    CUR_SCENE=-1;
    setLayers(list,ACTIVE+1);
    document.getElementById('layerDuplicate').focus({preventScroll:true});
  };
}

function buildLayersSection(){
  const sec = section('Layers', true);
  buildCharacterSection();   // it has its own tab
  const N = LAYERS.length, scn = sceneList();
  const curUser = CUR_SCENE >= SCENE_DEFS.length ? USER_SCN[CUR_SCENE - SCENE_DEFS.length] : null, curStarter = CUR_SCENE >= 0 && CUR_SCENE < SCENE_DEFS.length ? SCENE_DEFS[CUR_SCENE] : null;
  const favs = SETTINGS.scFav || [], ugs = userGroupOrder(USER_SCN, USER_GROUPS);
  if(!ugs.includes(MY_GROUP)) ugs.unshift(MY_GROUP);
  const intoG = curUser ? (curUser.group || MY_GROUP) : (ugs.includes(SC_INTO) ? SC_INTO : MY_GROUP);
  const rows = [], format = editFormat();
  for(let i = N - 1; i >= 0; i--){
    const l = LAYERS[i], shown = layerOn(l, format), own = !!l.formats?.[format], st = l.st, e = bankList(st.scene)[st.bank|0];
    const meta = i === 0 && N > 1 ? 'bottom · sets the loop length' : BLENDS[l.blend|0].split(':')[0];
    const fx = isFx(st.scene), th = l._thumb && !fx ? ` style="background-image:url(${l._thumb})"` : '';
    rows.push(`<div class="lyr${i === ACTIVE ? ' on' : ''}${shown ? '' : ' hid'}${l === SOLO ? ' solo' : ''}${l.lock ? ' locked' : ''}" data-i="${i}">
      <input type="checkbox" ${shown ? 'checked' : ''} title="Show this layer${own ? ' (only changes ' + format + ')' : ''}" aria-label="Show layer ${i + 1}${own ? ', only in ' + format : ''}">
      <span class="lthumb${fx ? ' fx' : ''}"${th} title="Drag to reorder" aria-hidden="true">${fx ? 'FX' : ''}</span>
      <span class="ln" title="${esc(layerLabel(l))}"><b>${i + 1}. ${esc(layerLabel(l))}</b><small>${own ? 'Own ' + format + ' layout · ' : ''}${l.label ? esc(SCENES[st.scene].name)+' · ' : ''}${esc(e ? e.name : 'Custom')} · ${esc(meta)}${st.mo && st.mo.on ? ' · motion' : ''}${i > 0 && linkSpec(l) ? ' · colours: ' + esc(linkLabel(l)) : ''}</small></span>
      <span class="lbtns"><button data-a="lock" class="${l.lock ? 'on' : ''}" aria-pressed="${l.lock ? 'true' : 'false'}" title="${lockTitle(l)}" aria-label="Lock layer ${i + 1}" ${N < 2 ? 'disabled' : ''}>${l.lock ? '🔒' : '🔓'}</button><button data-a="solo" class="${l === SOLO ? 'on' : ''}" aria-pressed="${l === SOLO ? 'true' : 'false'}" title="Solo: show only this layer (click to toggle, hold to peek)" aria-label="Solo layer ${i + 1}" ${N < 2 ? 'disabled' : ''}>S</button><button data-a="up" title="Move up" aria-label="Move up" ${i === N - 1 ? 'disabled' : ''}>↑</button><button data-a="dn" title="Move down" aria-label="Move down" ${i === 0 ? 'disabled' : ''}>↓</button><button data-a="x" title="Remove layer" aria-label="Remove layer" ${N < 2 ? 'disabled' : ''}>×</button></span>
      <input type="range" class="lop" min="0" max="1" step="0.01" value="${+l.opacity}" title="Opacity (double-click: 100%)" aria-label="Layer ${i + 1} opacity">
    </div>`);
  }
  sec.innerHTML = `
    <div class="layers">${rows.join('')}</div>
    <div class="layerActions">
      <input type="text" id="layerLabel" maxlength="48" aria-label="Selected layer name" title="Clear the name and choose Rename to restore the visualizer name">
      <button id="layerRename" disabled>Rename</button>
      <button id="layerDuplicate" title="Copy the selected layer directly above it">Duplicate</button>
    </div>
    <div id="figurePlacement"></div>
    <div class="lyAddBox"><input type="search" class="pfilter" id="lyAdd" placeholder="+ Add a layer on top: search…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lyAddList" aria-label="Add a layer on top: search visualizers and presets"><ul id="lyAddList" role="listbox" aria-label="Visualizers to add" hidden></ul></div>
    <div class="btns"><button id="lyVideo" title="Add a video file from your computer as a layer. Effects already on top stay on top of it">+ Add a video file…</button></div>
    <div id="lyProps"></div>
    <details class="sub" id="formatLayout"></details>
    <details class="sub" id="orientation"><summary>Rotate &amp; flip</summary></details>
    <details class="sub" id="layerRepeater"></details>
    <details class="sub" id="layerRoutes"></details>
    <details class="sub" id="sceneCamera"></details>
    <details class="sub" id="sharedMotion"></details>
    <details class="sub" id="layerGroups"></details>
    <div class="btns"><button id="lyExplore" title="Open Overview's Explore combinations on this look: variations of these layers, or new combinations built on this visualizer as it is">Explore combinations from this</button></div>
    <div class="lyPanels"><select id="lyPanels" aria-label="Panels" title="Split the frame into panels, one layer in each (each with its own look). Missing layers are added from the selected one, on its next presets"><option value="">Panels: lay out as…</option>${PANEL_LAYOUTS.map((p, i)=>`<option value="${i}">${esc(p[0])}</option>`).join('')}${LAYERS.some(l => Math.round(+l.mask || 0) === 5) ? '<option value="-1">Off (whole frame again)</option>' : ''}</select><select id="lyGap" aria-label="Gap between panels" title="Gap between panels">${PANEL_GAPS.map((g, i)=>`<option value="${i}"${i === PANEL_GAP ? ' selected' : ''}>${g[0]}</option>`).join('')}</select></div>
    <div id="sceneBox">
    <input type="search" class="pfilter" id="scFilter" placeholder="Filter scenes…" aria-label="Filter scenes" value="${esc(SC_FILTER)}">
    <details class="sub" id="scManage"${SETTINGS.sections?.[SC_MANAGE] ? ' open' : ''}><summary>Save and organize</summary>
    <div class="saveRow"><input type="text" id="scName" placeholder="Save this as a scene…" maxlength="40"><select id="scInto" aria-label="Save into group" title="Save into this group">${ugs.map(g=>`<option${g === intoG ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select><button id="scSave">Save</button></div>
    ${curUser ? `<div class="erow"><label for="scMove">This scene's group</label><select id="scMove">${ugs.map(g=>`<option${g === (curUser.group || MY_GROUP) ? ' selected' : ''}>${esc(g)}</option>`).join('')}<option value="__new">New group…</option></select></div>` : ''}
    <div class="saveRow" id="scNewRow" hidden><input type="text" id="scNewName" placeholder="Name for a new group" maxlength="30"><button id="scNewAdd">Add group</button></div>
    <div class="btns">${curUser ? '<button id="scOver">Overwrite this scene</button><button id="scDel">Delete</button>' : ''}${curStarter ? `<button id="scFav" aria-pressed="${favs.includes(curStarter.name) ? 'true' : 'false'}" title="Show this starter in Favourites">${favs.includes(curStarter.name) ? '★ Favourite' : '☆ Favourite'}</button>` : ''}<button id="scNew" title="Make a group for your scenes">New group</button></div>
    </details>
    <div class="hint" id="scMsg"></div>
    <div id="scGroups"></div></div>
    ${N > 1 ? '<div class="btns"><button id="lySave" title="Keep this stack in Browse → Scenes">Save as a scene…</button><button id="lyFlat">Keep only this layer</button></div>' : ''}
    <div class="hint" id="lyHint">${N > 1
      ? `The Look tab edits the highlighted layer, and picking a form in Browse swaps it. <kbd>L</kbd> selects the next layer. ${layerCostText()}`
      : 'Add a layer to stack another form or an effect on this one, or start from a scene (Browse → Scenes).'}</div>`;
  const scs = sec.querySelector('#sceneBox');   // the scene list lives in Browse: it is built here and moved there below
  layerActions(sec);
  buildFigurePlacement();
  buildLayerGroups(sec.querySelector('#layerGroups'));
  buildFormatLayout(sec.querySelector('#formatLayout'),LAYERS[ACTIVE]);
  const orientation=sec.querySelector('#orientation'), selected=LAYERS[ACTIVE];
  const pivot=trackOwner(selected,LAYERS);
  if(pivot!==selected){
    const note=document.createElement('p');
    note.className='hint'; note.textContent='This part follows the body. Rotate or flip the whole figure here.';
    orientation.appendChild(note);
  }
  for(const def of [['turn','Rotation (°)',-180,180,1,0],['flipX','Flip horizontal',0,1,1,0,B],['flipY','Flip vertical',0,1,1,0,B]]){
    orientation.appendChild(sliderRow(def,pivot,()=>{ requestDraw(); saveHashSoon(); }));
  }
  buildRepeater(sec.querySelector('#layerRepeater'),pivot);
  buildLayerRoutes(sec.querySelector('#layerRoutes'),selected);
  buildCamera(sec.querySelector('#sceneCamera'),pivot);
  buildSharedMotion(sec.querySelector('#sharedMotion'));
  const at = id => sec.querySelector(id), cam = LAYERS[0].camera;
  adv(at('#formatLayout'), !!(cam?.hold || selected.formats && Object.keys(selected.formats).length));
  adv(at('#layerRepeater'), !!pivot.repeater);
  adv(at('#layerRoutes'), !!Object.keys(selected.routes || {}).length);
  adv(at('#sceneCamera'), !!cam && !cam.paused && !cam.hold);
  adv(at('#sharedMotion'), LAYERS.some(l => l.track));
  adv(at('#layerGroups')); adv(at('.lyPanels'), LAYERS.some(l => Math.round(+l.mask || 0) === 5)); adv(at('#lyExplore').parentNode);
  sec.querySelectorAll('.lyr').forEach(row=>{
    const i = +row.dataset.i;
    row.onclick = e=>{ if(e.target.closest('button,input')) return; setActiveLayer(i); };
    row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Edit layer ${i + 1}: ${layerLabel(LAYERS[i])}`);
    row.onkeydown = e=>{ if(e.target !== row || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); setActiveLayer(i); const n = document.querySelector('.lyr.on'); if(n) n.focus(); };
    row.querySelector('input').onchange = e=>{ setLayerOn(LAYERS[i], e.target.checked); row.classList.toggle('hid', !e.target.checked); refreshCharacterControls(); saveHashSoon(); };
    row.querySelectorAll('button').forEach(b=>{ if(b.dataset.a !== 'solo' && b.dataset.a !== 'lock') b.onclick = ()=>{ const a = b.dataset.a; if(a === 'up') moveLayer(i, 1); else if(a === 'dn') moveLayer(i, -1); else removeLayer(i); }; });
    // Lock: Randomise (and Randomise all layers) leave a locked layer alone
    const lk = row.querySelector('[data-a="lock"]');
    lk.onclick = ()=>{ const L = LAYERS[i]; L.lock = !L.lock;
      lk.textContent = L.lock ? '🔒' : '🔓'; lk.classList.toggle('on', L.lock); lk.setAttribute('aria-pressed', L.lock ? 'true' : 'false'); lk.title = lockTitle(L);
      row.classList.toggle('locked', L.lock); saveHashSoon(); refreshCharacterControls(); syncMouse(); };   // the mouse chip and cursor say whether it can move
    // Solo: a quick click toggles it; holding it shows the layer alone until you let go
    const sb = row.querySelector('[data-a="solo"]');
    let held = null;
    sb.onpointerdown = e=>{ if(e.button !== 0) return; held = {prev: SOLO, t: performance.now()}; setSolo(LAYERS[i]); };
    const release = ()=>{ if(!held) return; const h = held; held = null;
      if(performance.now() - h.t > 350) setSolo(h.prev === LAYERS[i] ? null : h.prev);   // held: back to how it was
      else if(h.prev === LAYERS[i]) setSolo(null); };                                      // clicked again: off
    sb.onpointerup = release; sb.onpointercancel = release; sb.onpointerleave = release;
    sb.onclick = e=>{ if(e.detail === 0) setSolo(SOLO === LAYERS[i] ? null : LAYERS[i]); };   // keyboard (Enter / Space)
    // opacity in the row: the same value as the slider in the layer's settings below
    const op = row.querySelector('.lop');
    op.oninput = ()=>{ LAYERS[i].opacity = +op.value; refreshSliders(); saveHashSoon(); };
    op.ondblclick = ()=>{ LAYERS[i].opacity = 1; op.value = 1; refreshSliders(); saveHashSoon(); };
    sliderReg.push({obj: LAYERS[i], id: 'opacity', r: op, t: {}, step: .01});   // morphs and the settings slider keep it in step
    // drag the thumbnail to reorder (pointer events, so it works with touch too)
    row.querySelector('.lthumb').onpointerdown = e=>layerDragStart(e, i, sec.querySelector('.layers'));
  });
  layerAddSearch(sec.querySelector('#lyAdd'), sec.querySelector('#lyAddList'));
  sec.querySelector('#lyVideo').onclick = ()=>pickVideo('layer');
  sec.querySelector('#lyExplore').onclick = ()=>{ if(!exFromNow()) flash('#lyExplore', 'Not with a simulation or Strobe'); };
  sec.querySelector('#lyGap').onchange = e=>{ PANEL_GAP = +e.target.value || 0; };
  sec.querySelector('#lyPanels').onchange = e=>{ if(e.target.value !== '') applyPanels(+e.target.value, PANEL_GAPS[PANEL_GAP][1]); };
  if(N > 1){
    const L = LAYERS[ACTIVE], box = sec.querySelector('#lyProps');
    const head = document.createElement('div'); head.className = 'erow';
    head.innerHTML = `<label for="lyBlend">Layer ${ACTIVE + 1} blend</label><select id="lyBlend">${BLENDS.map((b, i)=>`<option value="${i}"${i === (L.blend|0) ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
    head.querySelector('select').onchange = e=>{ L.blend = +e.target.value; buildPanel(); saveHashSoon(); };
    box.appendChild(head);
    if(!isFx(L.st.scene) && !SCENES[L.st.scene].feedback){
      const row = document.createElement('div'); row.className = 'erow';
      row.innerHTML = `<label for="lyDetail">Detail</label><select id="lyDetail" title="How large this layer is drawn before it is placed. Auto draws a small layer smaller, which is faster, and exports it in full. Half and Quarter also soften the layer, in exports too, and can thicken fine lines">${DETAIL_CHOICES.map(([name], i)=>`<option value="${i}"${i === (L.detail|0) ? ' selected' : ''}>${name}</option>`).join('')}</select>`;
      row.querySelector('select').onchange = e=>{ L.detail = +e.target.value; requestDraw(); saveHashSoon(); };
      box.appendChild(adv(row, !!L.detail));
    }
    advAdded(box, !!L.matte, ()=>buildMatteControls(box,L));
    advAdded(box, !!L.displace, ()=>buildDisplacement(box,L));
    advAdded(box, !!L.steer, ()=>buildSteering(box,L));
    for(const d of LAYER_DEFS){
      if(ACTIVE === 0 && ['rate'].includes(d[0])) continue;
      if(L.formats?.[format] && FORMAT_PLACE.some(p => p[0] === d[0])) continue;   // in Format layout, above
      if(MASK_DETAIL.includes(d[0]) && !maskUses(Math.round(+L.mask || 0), d[0])) continue;   // only the mask settings this kind uses
      box.appendChild(adv(sliderRow(d, L, d[0] === 'opacity' ? ()=>{ refreshSliders(); saveHashSoon(); } : d[0] === 'mask' ? ()=>{ buildPanel(); saveHashSoon(); } : saveHashSoon), !['soft','kinv','off'].includes(d[0]) || +L[d[0]] !== d[5]));   /// opacity: the row's slider follows
    }
    box.appendChild(paletteLinkControls(L));
  }
  renderSceneGroups(scs.querySelector('#scGroups'));
  const flt = scs.querySelector('#scFilter');
  flt.oninput = ()=>{ SC_FILTER = flt.value; renderSceneGroups(scs.querySelector('#scGroups')); if(overviewOn && ovMode === 'scenes'){ syncOverviewBar(); requestDraw(); } };
  const snap = name=>({name, group: scs.querySelector('#scInto').value || MY_GROUP, added: new Date().toISOString(), layers:LAYERS.map(l=>Object.assign(layerProps(l), {st:clone(l.st)}))});
  scs.querySelector('#scInto').onchange = e=>{ SC_INTO = e.target.value; };
  scs.querySelector('#scSave').onclick = ()=>{
    const name = scs.querySelector('#scName').value.trim() || `Scene ${scn.length + 1}`;
    SC_INTO = scs.querySelector('#scInto').value;
    USER_SCN.push(snap(name)); const ok = saveUserScn();
    CUR_SCENE = SCENE_DEFS.length + USER_SCN.length - 1;
    buildPanel();
    if(!ok){ const m = document.getElementById('scMsg'); if(m) m.textContent = 'Saved for this session only: this browser is blocking storage.'; }
  };
  saveOnEnter(scs.querySelector('#scName'), scs.querySelector('#scSave'));
  if(curUser) scs.querySelector('#scOver').onclick = ()=>{
    const e = scn[CUR_SCENE]; if(!e || !e.user) return;
    USER_SCN[CUR_SCENE - SCENE_DEFS.length] = Object.assign(snap(e.name), {group: curUser.group || MY_GROUP, added: curUser.added}); saveUserScn();
    scs.querySelector('#scMsg').textContent = `Updated "${e.name}".`;
  };
  if(curUser) scs.querySelector('#scDel').onclick = ()=>{
    const e = scn[CUR_SCENE]; if(!e || !e.user) return;
    confirmDelete(scs.querySelector('#scDel'), ()=>{ USER_SCN.splice(CUR_SCENE - SCENE_DEFS.length, 1); saveUserScn(); CUR_SCENE = -1; buildPanel(); });
  };
  const manage = scs.querySelector('#scManage'), keepOpen = v => { (SETTINGS.sections || (SETTINGS.sections = {}))[SC_MANAGE] = v; saveSettings(); };
  manage.querySelector('summary').addEventListener('click', ()=>setTimeout(()=>keepOpen(manage.open), 0));
  const saveAs = sec.querySelector('#lySave');
  if(saveAs) saveAs.onclick = ()=>{ showBrowse('scenes'); manage.open = true; keepOpen(true); const n = scs.querySelector('#scName'); n.focus(); n.scrollIntoView({block:'nearest'}); };
  const flat = sec.querySelector('#lyFlat');
  if(flat) flat.onclick = ()=>{ const st = S; CUR_SCENE = -1; setLayers([newLayer(st, BOTTOM)], 0); };
  // favourites (starters), new groups, and moving the current scene between your groups
  const fav = scs.querySelector('#scFav');
  if(fav) fav.onclick = ()=>{ const list = SETTINGS.scFav || (SETTINGS.scFav = []), k = list.indexOf(curStarter.name); if(k < 0) list.push(curStarter.name); else list.splice(k, 1); saveSettings(); buildPanel(); };
  const newRow = scs.querySelector('#scNewRow'), newName = scs.querySelector('#scNewName');
  let moveAfter = false;   // a new group made from "This scene's group" takes the current scene
  scs.querySelector('#scNew').onclick = ()=>{ newRow.hidden = !newRow.hidden; if(!newRow.hidden) newName.focus(); };
  scs.querySelector('#scNewAdd').onclick = ()=>{
    const g = newName.value.trim(); if(!g) return;
    USER_GROUPS = userGroupOrder(USER_SCN, USER_GROUPS); if(!USER_GROUPS.includes(g)) USER_GROUPS.push(g); saveUserGroups();
    SC_INTO = g;
    if(moveAfter && curUser) placeUserScene(USER_SCN.indexOf(curUser), g, null); else buildPanel();
  };
  saveOnEnter(newName, scs.querySelector('#scNewAdd'));
  const mv = scs.querySelector('#scMove');
  if(mv) mv.onchange = ()=>{
    if(mv.value === '__new'){ moveAfter = true; newRow.hidden = false; newName.focus(); return; }
    placeUserScene(USER_SCN.indexOf(curUser), mv.value, null);
  };
  const home = document.getElementById('scenePick'), left = document.getElementById('left'), top = left.scrollTop;
  home.replaceChildren(scs); left.scrollTop = top;   // stay where the list was scrolled to
}

// filter text and the group new scenes go into survive panel rebuilds
let SC_FILTER = '', SC_INTO = MY_GROUP;
const SC_MANAGE = 'Scenes › Save and organize';
// move your scene k (into group g, before your scene `before`), keep the current scene current, save, redraw
function placeUserScene(k, g, before){
  if(k < 0) return;
  const cur = CUR_SCENE >= SCENE_DEFS.length ? USER_SCN[CUR_SCENE - SCENE_DEFS.length] : null;
  moveUserScene(USER_SCN, k, g, before);
  if(cur) CUR_SCENE = SCENE_DEFS.length + USER_SCN.indexOf(cur);
  saveUserScn(); buildPanel();
}
// the scene buttons, group by group: collapsible (remembered), filterable; your groups can be renamed,
// reordered and deleted, and your scenes dragged between them
// drag one of your scenes (pointer events, so touch works too): the group under the pointer lights up
function sceneDragStart(e, b){
  if(e.button !== 0) return;
  const k = +b.dataset.u, x0 = e.clientX, y0 = e.clientY;
  let moved = false, over = null;
  const find = ev=>{ const el = document.elementFromPoint(ev.clientX, ev.clientY); return {g: el && el.closest('details.scGroup[data-kind="user"]'), tb: el && el.closest('button[data-u]')}; };
  const move = ev=>{
    if(!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
    if(!moved){ moved = true; b.classList.add('dragging'); b.setPointerCapture(ev.pointerId); }
    const {g} = find(ev);
    if(over !== g){ if(over) over.classList.remove('dropTarget'); over = g; if(g) g.classList.add('dropTarget'); }
  };
  const end = ev=>{
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
    b.classList.remove('dragging'); if(over) over.classList.remove('dropTarget');
    if(!moved || ev.type !== 'pointerup') return;
    b.dataset.dragged = '1'; setTimeout(()=>{ delete b.dataset.dragged; }, 0);   // the click that follows isn't a load
    const {g, tb} = find(ev);
    if(g) placeUserScene(k, g.dataset.group, tb && tb !== b ? +tb.dataset.u : null);
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
}
function renderSceneGroups(box){
  if(!box) return;
  const scn = sceneList(), q = SC_FILTER.trim().toLowerCase(), mem = SETTINGS.sections || {};
  const groups = sceneGroupsShown();
  const cost = i => scn[i].user ? '' : sceneCost(scn[i].name);   // measured by the benchmark (09m-cost.js)
  box.innerHTML = '';
  groups.forEach((G, gi)=>{
    const items = G.items.filter(i=>sceneFilterHit(scn[i], q));   // the same rule as Overview's Scenes mode
    if(q && !items.length) return;
    const key = 'Scenes › ' + G.name, user = G.kind === 'user';
    const d = document.createElement('details'); d.className = 'sub scGroup'; d.dataset.group = G.name; d.dataset.kind = G.kind;
    d.open = q ? true : key in mem ? mem[key] : (G.kind === 'day' ? gi === 0 : G.kind !== 'starter') || G.items.includes(CUR_SCENE);
    const ui = groups.filter(x=>x.kind === 'user'), uk = ui.indexOf(G);
    d.innerHTML = `<summary><span>${esc(G.name)} <small>${q ? items.length + ' of ' : ''}${G.items.length}</small></span>${user ? `<span class="scgBtns">
      <button data-g="up" title="Move this group up" aria-label="Move ${esc(G.name)} up" ${uk === 0 ? 'disabled' : ''}>↑</button><button data-g="dn" title="Move this group down" aria-label="Move ${esc(G.name)} down" ${uk === ui.length - 1 ? 'disabled' : ''}>↓</button><button data-g="ren" title="Rename this group" aria-label="Rename ${esc(G.name)}">✎</button>${G.name === MY_GROUP && G.items.length ? '' : `<button data-g="del" title="Delete this group (its scenes move to ${MY_GROUP})" aria-label="Delete ${esc(G.name)}">×</button>`}</span>` : ''}</summary>
      <div class="bank">${items.map(i=>`<button data-i="${i}"${user ? ` data-u="${i - SCENE_DEFS.length}"` : ''} class="${i === CUR_SCENE ? 'on' : ''}${scn[i].user ? ' user' : ''}" title="${esc(scn[i].name)} (${scn[i].layers.length} layers)${costNote(cost(i))}${user ? ' · drag to move' : ''}"><span>${esc(scn[i].name)}${costTag(cost(i))}</span></button>`).join('')}${user && !items.length ? '<span class="hint scDrop">Empty: drag scenes here, or save one into it.</span>' : ''}</div>`;
    d.querySelector('summary').addEventListener('click', e=>{
      if(e.target.closest('.scgBtns')){ e.preventDefault(); return; }
      setTimeout(()=>{ if(q) return; (SETTINGS.sections || (SETTINGS.sections = {}))[key] = d.open; saveSettings(); }, 0);
    });
    d.querySelectorAll('.bank button').forEach(b=>b.onclick = ()=>{ if(b.dataset.dragged) return; loadScene(+b.dataset.i); });
    if(user){
      const order = ()=>{ USER_GROUPS = userGroupOrder(USER_SCN, USER_GROUPS); if(!USER_GROUPS.includes(G.name)) USER_GROUPS.push(G.name); return USER_GROUPS.indexOf(G.name); };
      d.querySelectorAll('.scgBtns button').forEach(b=>b.onclick = e=>{
        e.preventDefault(); e.stopPropagation();
        const a = b.dataset.g;
        if(a === 'up' || a === 'dn'){
          const k = order(), names = ui.map(x=>x.name), j = names.indexOf(G.name) + (a === 'up' ? -1 : 1);
          const other = USER_GROUPS.indexOf(names[j]); if(other < 0) return;
          [USER_GROUPS[k], USER_GROUPS[other]] = [USER_GROUPS[other], USER_GROUPS[k]]; saveUserGroups(); buildPanel();
        } else if(a === 'ren'){
          const sp = d.querySelector('summary > span'), inp = document.createElement('input');
          inp.type = 'text'; inp.value = G.name; inp.maxLength = 30; inp.className = 'scRename'; inp.setAttribute('aria-label', 'New name for ' + G.name);
          sp.replaceWith(inp); inp.focus(); inp.select();
          inp.onclick = ev=>{ ev.preventDefault(); ev.stopPropagation(); };
          inp.onkeydown = ev=>{
            if(ev.key === ' ') ev.stopPropagation();
            if(ev.key === 'Escape'){ buildPanel(); return; }
            if(ev.key !== 'Enter') return;
            ev.preventDefault();
            const nn = inp.value.trim(); if(!nn || nn === G.name){ buildPanel(); return; }
            if(ui.some(x=>x.name === nn)){ inp.setCustomValidity('There is already a group with that name'); inp.reportValidity(); return; }
            const k = order(); USER_GROUPS[k] = nn;
            USER_SCN.forEach(u=>{ if((u.group || MY_GROUP) === G.name) u.group = nn; });
            if(SC_INTO === G.name) SC_INTO = nn;
            saveUserGroups(); saveUserScn(); buildPanel();
          };
          inp.onblur = ()=>setTimeout(()=>{ if(document.activeElement !== inp) buildPanel(); }, 150);
        } else if(a === 'del'){
          confirmDelete(b, ()=>{   // armed as ✓ (same width, so the buttons beside it don't move under the pointer)
            order(); USER_GROUPS = USER_GROUPS.filter(g=>g !== G.name);
            USER_SCN.forEach(u=>{ if((u.group || MY_GROUP) === G.name) u.group = MY_GROUP; });
            if(SC_INTO === G.name) SC_INTO = MY_GROUP;
            saveUserGroups(); saveUserScn(); buildPanel();
          }, '✓');
        }
      });
      // drag your scenes between and within your groups: drop on a scene to go before it, anywhere else in a group for its end
      d.querySelectorAll('.bank button[data-u]').forEach(b=>b.onpointerdown = e=>sceneDragStart(e, b));
    }
    box.appendChild(d);
  });
  if(q && !box.children.length) box.innerHTML = '<div class="hint">No scenes match.</div>';
  const hid = q ? 0 : SCENE_DEFS.length - new Set(groups.flatMap(G => G.kind === 'starter' || G.kind === 'day' ? G.items : []).filter(i => i < SCENE_DEFS.length)).size;
  if(hid > 0){
    const m = document.createElement('div'); m.className = 'hint scMore';
    m.innerHTML = `${hid} more scenes use sets that are off. <button class="linkish">Choose sets</button>`;
    m.querySelector('button').onclick = openSets; byDate() ? box.prepend(m) : box.appendChild(m);   // by date, the newest may be among them
  }
}
// rows run top (layer N-1) to bottom (layer 0); dropping layer i into gap g (above row g, or g = N below the
// last row) gives the layer index it ends up with
function dropIndex(g, i, N){ const p = N - 1 - i, q = g > p ? g - 1 : g; return Math.max(0, Math.min(N - 1, N - 1 - q)); }
// drag a layer row by its thumbnail; a line shows where it will land, Escape or dropping outside cancels
function layerDragStart(e, i, list){
  if(e.button !== 0 || !list) return;
  e.preventDefault();
  const src = e.target.closest('.lyr'), mark = document.createElement('div'); mark.className = 'lyrDrop';
  let to = null, moved = false;
  const x0 = e.clientX, y0 = e.clientY;
  src.setPointerCapture(e.pointerId);
  const rows = ()=>[...list.querySelectorAll('.lyr')];
  const move = ev=>{
    if(!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
    if(!moved){ moved = true; src.classList.add('dragging'); list.appendChild(mark); }
    const rs = rows(), lr = list.getBoundingClientRect();
    if(ev.clientX < lr.left - 40 || ev.clientX > lr.right + 40){ to = null; mark.hidden = true; return; }
    // rows run top (highest index) to bottom (index 0): find the gap the pointer is nearest
    let gap = rs.length;
    for(let k = 0; k < rs.length; k++){ const b = rs[k].getBoundingClientRect(); if(ev.clientY < b.top + b.height/2){ gap = k; break; } }
    to = dropIndex(gap, i, rs.length);
    const y = gap < rs.length ? rs[gap].offsetTop - 3 : rs[rs.length - 1].offsetTop + rs[rs.length - 1].offsetHeight + 1;
    mark.hidden = to === i; mark.style.top = y + 'px';
  };
  const end = ev=>{
    src.removeEventListener('pointermove', move); src.removeEventListener('pointerup', end); src.removeEventListener('pointercancel', end);
    window.removeEventListener('keydown', esc, true);
    src.classList.remove('dragging'); mark.remove();
    if(moved && ev && ev.type === 'pointerup' && to !== null && to !== i) moveLayerTo(i, to);
  };
  const esc = ev=>{ if(ev.key === 'Escape'){ ev.stopPropagation(); to = null; end(); } };
  src.addEventListener('pointermove', move); src.addEventListener('pointerup', end); src.addEventListener('pointercancel', end);
  window.addEventListener('keydown', esc, true);
}
