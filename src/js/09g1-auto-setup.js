/* ============================================================================
   Auto setup (the rules; 12e1-auto-setup.js draws the test pictures and the
   buttons). A form's sliders are swept over a few small pictures, and the ones
   that visibly change it are offered to the mouse. For a stack, a setup writes
   pointer routes (09k-layer-modulation.js) onto the layers, so the look's own
   sliders stay as they are.
   ========================================================================== */
const AUTO_STOPS = [0, .25, .5, .75, 1], AUTO_PHASES = [.2, .55];   // where each slider is tried, and when in the loop
const AUTO_STRONG = .2;    // a slider is offered when it changes the picture at least this much, as a share of the strongest
const AUTO_BLANK = .15;    // a picture with less contrast than this share of the look's own counts as blank
const AUTO_LAYER_SETUPS = [['parallax', 'Parallax', 'Near layers move more than far ones'], ['fan', 'Fan', 'Layers turn and grow apart'],
  ['scatter', 'Scatter', 'Layers fly out in different directions and regroup at the centre'], ['follow', 'Follow', 'Each layer trails the pointer a little later than the last'],
  ['strongest', 'All strongest', 'Every form plays its own strongest sliders. Press again for others']];

// the sliders worth testing: a whole-number one jumps, and a simulation starts over when most of its own move
const autoCandidates = scene => SCENES[scene].params.filter(d => mouseSlider(d) && d[6] !== I);
const autoUntested = scene => !!(SCENES[scene].sim || SCENES[scene].feedback);   // these build up over time, so one still can't judge them
/* one slider's result. diffs: how far each stop's picture is from the one before; spreads: each stop's contrast; base: the
   look's own contrast; at: the slider's value now. The range kept is the run of stops with a picture in it around that value */
function autoScore(d, diffs, spreads, base, at){
  const blank = spreads.map(s => s < base*AUTO_BLANK), near = Math.round((at - d[2])/(d[3] - d[2])*(blank.length - 1));
  let best = null;
  for(let i = 0; i < blank.length; i++){
    if(blank[i]) continue;
    let j = i; while(j + 1 < blank.length && !blank[j + 1]) j++;
    const run = {i, j, has: near >= i && near <= j};
    if(!best || (run.has && !best.has) || (run.has === best.has && j - i > best.j - best.i)) best = run;
    i = j;
  }
  if(!best || best.i === best.j) return {id: d[0], v: 0, lim: [d[2], d[3]]};
  const used = diffs.slice(best.i, best.j);
  return {id: d[0], v: used.reduce((a, b) => a + b, 0)/used.length, lim: [mouseValue(d, AUTO_STOPS[best.i]), mouseValue(d, AUTO_STOPS[best.j])]};
}
/* X, Y and the wheel from the results: X the strongest shape slider, Y the strongest colour one (or the next shape), the
   wheel the next. keep: {x, y, w} ids to hold on to. was: the picks to move on from, for Shuffle, which draws at random from the strong ones */
function autoPick(scene, scores, {keep = {}, was = null, rnd = Math.random} = {}){
  const list = scores.filter(s => s.v > 0).sort((a, b) => b.v - a.v), top = list.length ? list[0].v : 0;
  const strong = list.filter((s, i) => i < 3 || s.v >= top*AUTO_STRONG).map(s => s.id);
  for(const id of mouseRanked(scene)) if(strong.length < 3 && !strong.includes(id)) strong.push(id);   // too few made a difference: the old order fills in
  const colour = id => paramGroup(scene, mouseParamDef(scene, id)) === 'Colour & shading';
  const draw = ()=>{
    const out = {...keep}, free = () => strong.filter(id => !Object.values(out).includes(id));
    const take = (k, want) => {
      if(out[k]) return;
      const all = free(), pool = all.filter(want), from = pool.length ? pool : all;
      if(from.length) out[k] = was ? from[Math.floor(rnd()*from.length)] : from[0];
    };
    take('x', id => !colour(id)); take('y', was && rnd() < .5 ? id => !colour(id) : colour); take('w', id => !colour(id));
    return out;
  };
  let out = draw();
  for(let i = 0; was && i < 12 && ['x', 'y', 'w'].every(k => out[k] === was[k]); i++) out = draw();
  return out;
}

/* Setups for a stack. units: [{layers, places, turns, grows}] from back to front, each a layer or several that belong
   together; places: the {x, y, scale} each stands at; turns, grows: whether it can rotate or resize as one.
   Returns [{layer, routes}] with only the routes it adds */
function autoLayerRoutes(kind, units){
  const n = units.length, route = (source, from, to, smooth = 0) => ({source, from, to, cycles: 1, smooth, bypass: false}), out = [];
  units.forEach((u, k)=>{
    const f = (k + 1)/n, side = n > 1 ? k/(n - 1)*2 - 1 : 1, angle = 2.4*k + .6;
    u.layers.forEach((layer, i)=>{
      const p = u.places[i], routes = {};
      const move = (dx, dy, smooth) => { routes.x = route('pointerX', p.x - dx, p.x + dx, smooth); routes.y = route('pointerY', p.y - dy, p.y + dy, smooth); };
      if(kind === 'parallax') move(.35*f, .35*f);
      else if(kind === 'scatter') move(.7*Math.cos(angle), .7*Math.sin(angle));
      else if(kind === 'follow') move(.6, .6, n > 1 ? .5*k/(n - 1) : .15);
      else if(kind === 'fan'){
        if(u.turns && side) routes.turn = route('pointerX', (+layer.turn || 0) - side*40, (+layer.turn || 0) + side*40);
        if(u.grows) routes.scale = route('pointerY', p.scale*(1 - .3*f), p.scale*(1 + .4*f));
      }
      if(Object.keys(routes).length) out.push({layer, routes});
    });
  });
  return out;
}
// in a stack a slider plays either side of where the look has it: the whole range on every layer at once buries the picture
const AUTO_REACH = .25;
function autoReach(d, lim, at){
  const r = AUTO_REACH*(d[3] - d[2]), mid = mouseClamp(at, lim[0], lim[1]);
  return [mouseValue(d, (Math.max(lim[0], mid - r) - d[2])/(d[3] - d[2])), mouseValue(d, (Math.min(lim[1], mid + r) - d[2])/(d[3] - d[2]))];
}
// the pointer routes on a layer are replaced; its oscillator and audio routes stay, and keep their targets
function autoWriteRoutes(layer, add){
  const routes = Object.fromEntries(Object.entries(layer.routes || {}).filter(([, r]) => !r.source.startsWith('pointer')));
  for(const [k, r] of Object.entries(add || {})) if(!Object.hasOwn(routes, k)) routes[k] = r;
  const clean = cleanRoutes(routes, layer.st.scene);
  if(clean) layer.routes = clean; else delete layer.routes;
}
const hasPointerRoutes = l => Object.values(l.routes || {}).some(r => r.source.startsWith('pointer'));
/* the units a setup may move, from the layers of a stack. still(l): a background, which must stay. Text, frame marks,
   effects, fixed overlays, masked, locked and hidden layers stay too, along with anything tied to them */
function autoUnits(stack, still){
  const id = new Map(stack.map((l, i) => [l, i])), join = (a, b) => { const from = id.get(a), to = id.get(b); for(const [l, v] of id) if(v === from) id.set(l, to); };
  const bodies = stack.filter(l => l.st.scene === 'boneOracle');
  if(bodies.length === 1) for(const l of stack) if(['relicBearer', 'thornWings'].includes(l.st.scene)) join(l, bodies[0]);
  for(const l of stack) for(const key of ['matte', 'displace']){ const src = matteSource(l, stack, key); if(src) join(l, src); }
  const fixed = l => l.lock || isFx(l.st.scene) || l.st.scene === 'registration' || textShown(l.st) || l.cameraFixed || Math.round(+l.mask || 0) > 0 || still(l);
  const out = [];
  for(const v of new Set(stack.map(l => id.get(l)))){
    const all = stack.filter(l => id.get(l) === v);
    if(!all.some(l => layerOn(l)) || all.some(fixed)) continue;
    const layers = all.filter(l => !shoulderParent(l, stack)), owner = trackOwner(all[0], stack);   // linked arms go where the body goes
    const whole = all.every(l => trackOwner(l, stack) === owner), one = all.length === 1;
    out.push({layers, places: layers.map(l => { const p = placeOf(l); return {x: +p.x || 0, y: +p.y || 0, scale: +p.scale || 1}; }), turns: one || (whole && layers.length === 1), grows: layers.length === 1});
  }
  return out;
}
