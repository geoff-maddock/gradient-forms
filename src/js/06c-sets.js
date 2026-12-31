/* ============================================================================
   Sets: which forms and effects the pickers offer, so the app opens on a short
   list. Every form and effect belongs to one themed set; the two Essentials sets
   are a few of each kind and are all a new browser has on. Sets only decide what
   is listed (Browse, the arrow keys, Overview, Add a layer, output effects, starter
   scenes, Explore). A form in a set that is off still draws, so links, projects,
   saved scenes and favourites never lose anything, and typing a search finds it.
   The choice is kept in this browser (SETTINGS.sets: the ids of the sets that are on).
   The switches are in 13d-sets-panel.js.
   ========================================================================== */
const SETS = [
  {id:'essentials', kind:'form', name:'Essentials', about:'A few of each kind. A good place to start.',
    ids:['petalVortex', 'flower', 'retroGrid', 'molten', 'gyroid', 'streakTunnel', 'tiles', 'truchet', 'metaballs', 'liquidChrome', 'particles', 'spectrum',
      'cutup', 'gradBrush', 'gradField', 'shape', 'lines', 'textBloom', 'textNeon', 'textMarquee']},
  {id:'shapes', kind:'form', name:'3D shapes', about:'Solid objects that turn, bloom and pulse.',
    ids:['petalVortex', 'flower', 'stack', 'shell', 'chains', 'pills', 'hug', 'disco', 'bubbles', 'ribbonTorus', 'electricCube', 'minimalLattice', 'cubeField', 'seashell', 'songform', 'totem', 'pigment', 'bloom', 'ribs', 'burst', 'mascots']},
  {id:'tunnels', kind:'form', name:'Tunnels & spaces', about:'Places to fly through.',
    ids:['streakTunnel', 'retroGrid', 'gridStack', 'gyroid', 'fractal', 'droste', 'maw', 'portal', 'fever', 'staticSaint', 'drowned', 'signalMoth', 'gullet', 'streaks', 'rays', 'eclipse']},
  {id:'liquid', kind:'form', name:'Liquid & glass', about:'Metal, soap film, ink and slow drips.',
    ids:['molten', 'liquidChrome', 'metaballs', 'ferrofluid', 'iridescent', 'gradientGlass', 'marbling', 'jellyfish', 'prism', 'taffy', 'dripCurtain', 'drops']},
  {id:'maths', kind:'form', name:'Maths & growth', about:'Fractals, tilings, swarms and simulations.',
    ids:['truchet', 'particles', 'lissajous', 'julia', 'voronoi', 'hyperbolic', 'attractors', 'flowField', 'reactDiff', 'slimeMould', 'cymatics', 'markerVortex']},
  {id:'light', kind:'form', name:'Light & rhythm', about:'Flat patterns that work hard with a beat.',
    ids:['tiles', 'spectrum', 'bands', 'jaggedRings', 'opArt', 'strobe', 'patternRoom', 'fireworks', 'lightTrails', 'diagrams']},
  {id:'design', kind:'form', name:'Graphic design', about:'Backgrounds, shapes, brushes and printed marks to build a poster from.',
    ids:['gradField', 'shape', 'lines', 'gradBrush', 'gradBlend', 'gradLens', 'cutout', 'video', 'texture', 'registration', 'kineticStamps', 'sigil', 'glyphSynth', 'guilloche', 'ribbonLoom', 'signalOrchard']},
  {id:'collage', kind:'form', name:'Collage & illustration', about:'Cut paper, faces, gems, flowers and wrecked pictures.',
    ids:['cutup', 'pictureDust', 'glyphs', 'beadCoils', 'arcadeConsole', 'flora', 'ribbons', 'gems', 'mask', 'inkPaint', 'carvedRelief', 'specimen', 'gridWreck', 'splinters', 'crossing', 'hoarding']},
  {id:'type', kind:'form', name:'Type', about:'Your words, as neon, chrome, ink and more.',
    ids:['textBloom', 'textNeon', 'textMarquee', 'textEcho', 'textGlitch', 'textRing', 'textHalftone', 'textDissolve', 'textSynth', 'wordWarp', 'textTopo', 'textReveal', 'textDrip', 'liquidType', 'decode']},
  {id:'machines', kind:'form', name:'Robots & guardians', about:'Walking machines and temple figures.',
    ids:['mecha', 'mechkit', 'guardian']},
  {id:'rituals', kind:'form', name:'Painted rituals', about:'Dark painted figures, wings, relics and ruined places.',
    ids:['stormGround', 'thornWings', 'boneOracle', 'watchBriar', 'forkFire', 'vigil', 'relicBearer', 'drownedKeep', 'sunReliquary', 'charnelBank', 'underworld', 'phantomAir']},
  {id:'fxEssentials', kind:'fx', name:'Essential effects', about:'The ones to reach for first.',
    ids:['fxKaleido', 'fxRgb', 'fxPixel', 'fxTrails', 'fxDisplace', 'fxDust', 'fxPoster', 'fxCarry', 'fxBloom', 'fxGrowth']},
  {id:'fxBend', kind:'fx', name:'Mirror & bend', about:'Move the picture around: mirrors, folds, ripples and slices.',
    ids:['fxKaleido', 'fxDisplace', 'fxDroste', 'fxFold', 'fxWire', 'fxSlit', 'fxPull']},
  {id:'fxFinish', kind:'fx', name:'Print & paint', about:'Redraw the picture in dots, ink, lines, glitter or fewer colours.',
    ids:['fxDust', 'fxPoster', 'fxDither', 'fxEdge', 'fxContour', 'fxMarks', 'fxPigment', 'fxPatternInk', 'fxInk', 'fxGlitter', 'fxGrowth']},
  {id:'fxGlitch', kind:'fx', name:'Glitch & time', about:'Trails, stutters, cuts on the beat and broken screens.',
    ids:['fxRgb', 'fxPixel', 'fxTrails', 'fxMosh', 'fxCarry', 'fxBloom', 'fxSmear', 'fxBoil', 'fxRecut']},
];
const SETS_START = ['essentials', 'fxEssentials'];
const isStartSet = s => SETS_START.includes(s.id);
const setById = id => SETS.find(s => s.id === id);
// the themed set a form or effect belongs to
const homeSet = id => SETS.find(s => !isStartSet(s) && s.ids.includes(id));
// a saved list made safe: known sets once each, and at least one set of forms (effects can all be off)
function cleanSets(list){
  const on = SETS.filter(s => Array.isArray(list) && list.includes(s.id)).map(s => s.id);
  if(!Array.isArray(list)) return SETS_START.slice();
  return on.some(id => setById(id).kind === 'form') ? on : ['essentials'].concat(on);
}
let setsFor = null, setsIds = null;   // what is offered, worked out again only when the list changes
function offeredIds(){
  if(!setsIds || setsFor !== SETTINGS.sets){ setsFor = SETTINGS.sets; setsIds = new Set(SETS.filter(s => cleanSets(SETTINGS.sets).includes(s.id)).flatMap(s => s.ids)); }
  return setsIds;
}
const offered = id => offeredIds().has(id);
// the forms to browse, set by set, or by the day they were added (06d-added.js). A form in two sets that are on is listed once, under its themed set
function offeredSets(){
  const on = cleanSets(SETTINGS.sets);
  const sets = SETS.filter(s => s.kind === 'form' && on.includes(s.id))
    .map(s => ({id: s.id, name: s.name, ids: isStartSet(s) ? s.ids.filter(id => !on.includes(homeSet(id).id)) : s.ids}))
    .filter(s => s.ids.length);
  return byDate() ? daySets(sets.flatMap(s => s.ids)) : sets;
}
const daySets = ids => groupByDay(ids, formAdded, SETTINGS.browseSort).map(D => ({name: D.name, ids: D.items}));
const offeredForms = () => offeredSets().flatMap(s => s.ids);
// the form d (+1 or -1) along from this one; from a form that isn't listed, the first or the last
function stepForm(id, d){
  const L = offeredForms(), i = L.indexOf(id);
  return L[i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length];
}
// a starter scene is offered when its forms are; its effects and the plain backgrounds under it don't count
const SCENE_PLAIN = ['gradField', 'shape', 'lines', 'registration', 'texture', 'cutout', 'video'];
const sceneForms = def => def.layers.map(l => l.vis).filter(v => !isFx(v) && !SCENE_PLAIN.includes(v));
const sceneOffered = def => sceneForms(def).every(offered);
// scene groups (groupScenes) without the starters whose sets are off. Yours, your favourites and the scene that is open always stay
function offeredScenes(groups, defs, cur){
  return groups.map(G => G.kind !== 'starter' ? G : Object.assign({}, G, {items: G.items.filter(i => i === cur || sceneOffered(defs[i]))})).filter(G => G.kind !== 'starter' || G.items.length);
}
