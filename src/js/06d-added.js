/* ============================================================================
   When each form, effect and starter scene was added, oldest first, for Browse's
   Sort menu: [day, form and effect ids, starter scene names]. A new one goes at the
   end of the last entry, or in a new entry for its day (the tests list any that are
   missing). Until it does, it sorts as the newest. Your own scenes keep the time you
   saved them (`added`).
   ========================================================================== */
const ADDED = [
  ['2026-11-30', ['flower', 'stack', 'shell', 'chains', 'pills', 'hug', 'disco', 'bubbles', 'ribbonTorus', 'petalVortex', 'electricCube', 'gradientGlass',
    'minimalLattice', 'retroGrid', 'gridStack', 'tiles', 'streakTunnel', 'cubeField', 'streaks', 'rays', 'bands', 'textEcho', 'textNeon', 'textGlitch',
    'textRing', 'textHalftone', 'textDissolve', 'textSynth', 'textBloom', 'wordWarp', 'jaggedRings'],
    ['Neon over vortex', 'Type window', 'Storm in space', 'Synth sphere', 'Kaleido lattice', 'Rave stack']],
  ['2026-12-01', ['cutup', 'sigil', 'glyphSynth', 'gradField', 'fxKaleido', 'fxPixel', 'fxRgb', 'fxDisplace'],
    ['Tinted specimens', 'Sigil on gradient', 'Spotlit vortex', 'Kaleido bloom flowers', 'LED wall rave', 'Glitch fringe', 'Whirlpool sigil']],
  ['2026-12-02', ['fxWire', 'shape', 'lines', 'spectrum', 'truchet', 'lissajous', 'maw', 'julia', 'voronoi', 'metaballs', 'fractal', 'droste', 'fxDroste'],
    ['Wireframe tunnel', 'Ripple rings', 'Halftone vortex', 'Tunnel EQ', 'Truchet glow', 'Comet over vortex', 'Feeding ground', 'Julia mandala',
    'Glass vortex', 'Blob tunnel', 'Fractal wormhole', 'Droste bloom']],
  ['2026-12-03', ['hyperbolic', 'iridescent', 'ferrofluid', 'cymatics', 'opArt', 'gyroid', 'jellyfish', 'marbling', 'prism', 'fxTrails', 'fxDither', 'fxPoster',
    'fxEdge', 'strobe', 'particles', 'texture', 'glyphs', 'fxBoil'],
    ['Hyperbolic portal', 'Bubbles over Julia', 'Ferro bloom', 'Singing soap', 'Op pulse', 'Cathedral foam', 'Abyss glow', 'Ebru veil', 'Spectral shards',
    'Light painting', 'Terminal jellies', 'Thermal bloom', 'Neon outline', 'Strobe vortex', 'Dust in the nave', 'Old film', 'Arcade CRT', 'Collage wall',
    'Boiling collage']],
  ['2026-12-04', ['beadCoils', 'fxSlit', 'portal'],
    ['Bead serpents', 'Slit portrait', 'Split horizon', 'Porthole', 'Altar totem']],
  ['2026-12-05', ['arcadeConsole', 'flora', 'cutout', 'dripCurtain', 'ribbons'], ['Arcade portal']],
  ['2026-12-06', ['drops', 'gems', 'mask', 'inkPaint', 'carvedRelief', 'fxGlitter', 'molten', 'liquidChrome'], ['Pop-surreal tableau', 'Psychedelic collage', 'Gallery wall']],
  ['2026-12-07', ['markerVortex', 'gradLens', 'flowField', 'reactDiff', 'slimeMould'], ['Molten room']],
  ['2026-12-14', ['eclipse', 'gradBrush', 'specimen', 'fxRecut', 'pictureDust', 'attractors', 'fxDust'],
    ['Eclipse over film', 'Collage window', 'Mirror corridor', 'Sheet over collage', 'Sand bloom', 'Dust globe', 'Butterfly nebula']],
  ['2026-12-16', ['textMarquee', 'textTopo', 'textReveal', 'textDrip', 'guilloche', 'ribbonLoom', 'signalOrchard', 'gradBlend'],
    ['Mercury seal', 'Offset press', 'Ink tide', 'Afterimage', 'Spore atlas', 'Blend panels']],
  ['2026-12-17', ['kineticStamps', 'registration', 'fxMarks', 'fxContour'],
    ['Butterfly switch', 'Carbon carousel', 'Parts manifest', 'Arc discharge', 'Violet relay']],
  ['2026-12-20', ['patternRoom', 'fxPatternInk', 'stormGround', 'thornWings', 'boneOracle', 'watchBriar', 'forkFire', 'vigil', 'relicBearer', 'drownedKeep',
    'sunReliquary', 'charnelBank', 'underworld', 'phantomAir', 'fxPigment'],
    ['Armchair, blinds', 'Night watcher', 'Window cat', 'Big coat', 'Witch and ghost', 'Your picture in pattern ink', 'Choir of ashes', 'Pitch familiar',
    'The watchers', 'Under a dead moon', 'Ossuary', 'Thorn reliquary', 'Vesper host', 'King of rust', 'Marsh lights', 'Enamel garden', 'Silver current',
    'The iron oath', 'Carrion moon', 'Censer rite', 'The forked tide', 'Astral key', 'Moth cathedral', 'The drowned bell', 'Snow carrion',
    'Pilgrims at dusk', 'Reliquary of salt', 'Mouth of the pit', 'Basalt crossing', 'The last ember', 'Marrow herald', 'Iron vesper', 'Coil keeper',
    'The chain warden', 'Keeper of embers', 'Moth invocation', 'Cinder lake', 'The hollow nave', 'Violet conduit', 'The unspoken', 'Red confessor',
    'Wormwood', 'The hollow sun', 'Winter heretic', 'Mother of teeth', 'The last confession', 'Green hunger', 'Eclipse of the seer', 'The bone flock',
    'The drowned grimoire', 'Hands of the hollow', 'The ivory scourge', 'The sunken emperor', 'The ash herald', 'The silk butcher',
    'Saint of the last flight', 'The winter hart', 'Signal pilgrim', 'Phase loom', 'Soft circuit', 'Tidal observatory', 'Liquid type', 'Night vessel',
    'Echo press', 'Double bill', 'Subcarrier', 'Vesper tide']],
  ['2026-12-21', ['seashell', 'mecha', 'mechkit'],
    ['Relay bloom', 'Mirror press', 'Counterform', 'Sun dial', 'Pressure type', 'Night shift', 'Glass harbour', 'Dust convoy', 'Red sun duel',
    'Turnaround sheet', 'Kit box art', 'Squad cards', 'Neon patrol']],
  ['2026-12-22', ['guardian', 'gridWreck', 'splinters', 'taffy', 'fxPull'],
    ['Specimen plate', 'Night tide pool', 'Cutaway spiral', 'Lamp warden', 'Mirror temple', 'Signal loss', 'Idol poster', 'Three wardens',
    'Changing of the guard', 'Inner sanctum', 'Glitch totem', 'Shard gate', 'Liquid on wire', 'Dragged portrait', 'Wreck sheet', 'Square burst']],
  ['2026-12-23', [],
    ['Rubbed out', 'Punched rings', 'Letter ribbon', 'Rolling word', 'Drawn flower', 'Loose scrawl']],
  ['2026-12-26', ['fxFold'],
    ['Engraved guardian', 'Pressed rings', 'Hyperbolic rings', 'Ribbon under the spiral', 'Two suns of checks', 'Late petals']],
  ['2026-12-27', ['songform', 'totem'],
    ['Hall of wonders', 'The fortune wheel', 'Knock on the beat', 'Moon procession', 'Totem dance', 'Window shopping', 'Canopy caller', 'Dawn chorus',
    'Call and answer', 'Trill weave', 'Honey totem', 'Totem duet', 'Songbird specimen']],
  ['2026-12-28', ['pigment', 'bloom', 'fever', 'staticSaint', 'drowned', 'signalMoth', 'gullet', 'mascots', 'fxMosh', 'fxCarry', 'fxBloom', 'fxSmear', 'crossing', 'hoarding', 'fxInk', 'ribs', 'burst', 'liquidType'],
    ['Powder keg', 'Gilded garden', 'Banknote orchid', 'Rose window', 'Black sun orchid', 'Eclipse caller', 'Chrome drain', 'Reef on the radar',
    'Pearl tide', 'Anchor in the storm', 'Wired heart', 'Static idol', 'Totem hall', 'Wire star mercury', 'Flame window', 'Disco crypt', 'Lattice moon',
    'Woven planet', 'Ice mandala', 'Coral without end', 'Orchard under rain', 'Contour ghost', 'Pill weather', 'Lens at the end of the tunnel',
    'Echo ring', 'Heads in the petals', 'Loom flower', 'Fever ward', 'Altar of static', 'Idol close up', 'Idol in the wreck', 'Guardian, file damaged',
    'Petals still loading', 'Congregation', 'Eight hundred fingers', 'Tank failure', 'Night swim', 'Moth in the machine', 'Porch light', 'Open wide',
    'Swallowed signal', 'Mascot parade', 'Perfectly normal mouse', 'Santa left in the sun', 'Old adverts', 'Bake sale', 'Bootleg shelf', 'Lost episode',
    'Visitor in the fever room', 'Six-ink city', 'Saucer over the crossing', 'No stopping', 'Under the column', 'Looking back', 'Escaped from the poster', 'Top of the bill',
    'Envoy off the press', 'Flower in six inks', 'Guardian, second printing', 'Everything must go', 'Monster quarter', 'The city sells teeth', 'Television walks home', 'Fur over the adverts',
    'Cold drink for a cyborg', 'Lunch bites back', 'Demon in the shop window', 'Give me back my face', 'Sold separately', 'Bone carnival', 'Rib cage over the sun',
    'Claws round the engraving', 'Tendrils on the tide', 'Winged title', 'Spine in the snow', 'Slime reliquary', 'Marrow mandala',
    'Chrome over bones', 'Coral reef sign', 'Balloon shop', 'Oil on the dance floor', 'Gold drip marquee', 'Now you see it']],
  ['2026-12-29', ['video', 'fireworks', 'lightTrails', 'diagrams', 'decode'],
    ['Your video, datamoshed', 'Your video in pattern ink', 'Your video in a kaleidoscope', 'Your video in six inks', 'Your video on the city’s screens',
    'Midnight over the bones', 'Countdown', 'Sparklers round the reliquary', 'Comb the dark', 'Round the world at midnight', 'Long exposure title',
    'Line-up over the reef', 'Lab notebook', 'Mission control', 'Night train', 'Constellation of dials', 'Answer in chrome']],
  ['2026-12-30', [],
    ['Every form in town', 'Op art district', 'The posters watch back', 'Avenue of tunnels', 'Wall of moving light', 'Botany, badly pasted', 'Your layers on the posters']],
  ['2026-12-31', ['fxGrowth'],
    ['Striped guardian', 'Rings round the eclipse', 'Coral reef at night', 'Overgrown title', 'Cell mandala', 'Fingerprint of a flower']],
];
const ADDED_ON = new Map();   // form id, or 'scene ' + starter name → {day, n: its place in the list}
for(const [day, forms, scenes] of ADDED) for(const k of [...forms, ...scenes.map(s => 'scene ' + s)]) ADDED_ON.set(k, {day, n: ADDED_ON.size});
const NOT_LISTED = {day: '9999', n: Infinity};
const formAdded = id => ADDED_ON.get(id) || NOT_LISTED;
const dayOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// a scene from sceneList(). Yours count after the starters of the same day; one saved before times were kept has no day
function sceneAdded(e){
  if(!e.user) return ADDED_ON.get('scene ' + e.name) || NOT_LISTED;
  const t = typeof e.added === 'string' ? Date.parse(e.added) : NaN;
  return t > 0 ? {day: dayOf(new Date(t)), n: ADDED_ON.size + t} : {day: '', n: 0};
}
const BROWSE_SORTS = ['new', 'old'];   // SETTINGS.browseSort; anything else lists by set and by group
const byDate = () => BROWSE_SORTS.includes(SETTINGS.browseSort);
function dayName(day){
  if(!day) return 'Date not known';
  if(day === NOT_LISTED.day) return 'Just added';
  const [y, m, d] = day.split('-');
  return new Date(+y, m - 1, +d).toLocaleDateString(undefined, {year: 'numeric', month: 'long', day: 'numeric'});
}
// items in groups by the day they were added, newest or oldest first: [{name, items}]. Those without a day come last either way. Pure
function groupByDay(items, when, sort){
  const dir = sort === 'old' ? 1 : -1, out = [];
  const list = items.map((it, i) => Object.assign({it, i}, when(it)));
  list.sort((a, b) => !a.day - !b.day || dir*(a.day < b.day ? -1 : a.day > b.day ? 1 : a.n === b.n ? a.i - b.i : a.n - b.n));
  for(const x of list){
    if(!out.length || out[out.length - 1].day !== x.day) out.push({day: x.day, name: dayName(x.day), items: []});
    out[out.length - 1].items.push(x.it);
  }
  return out;
}
