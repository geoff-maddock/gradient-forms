/* Unlikely pairs and Folded worlds: starter scenes that put forms together which no other scene does. The first group sets
   one form against another; the second looks at one through a fold, a mirror, a spiral or a row of contours. */
const pairingScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:10, grain:0, ...o.g}}), clear = {bg:{mode:2}};
  const air = stops => top('gradField', 0, 'Air', {g:{grain:.012}, p:{flow:0}, pal:stops});
  return [
    // an orchid of sound in the middle of a banknote's engraving
    {name:'Banknote orchid', aspect:1, layers:[
      air(['#0c1a18', '#030706']),
      top('guilloche', 0, 'Engraving', {...clear, scale:1.45, pal:['#1f6f5c', '#d9b45a', '#7fe3c0']}),
      top('songform', 1, 'Orchid', {...clear, p:{scale:.62, haze:0, dust:30}})]},
    // powder heaped in front of a hyperbolic window
    {name:'Rose window', aspect:.8, layers:[
      air(['#0d0a24', '#05040c']),
      top('hyperbolic', 0, 'Window', {...clear, y:.18, opacity:.75, pal:['#1b1457', '#00a3b8', '#ff2f92', '#ffb21a']}),
      top('pigment', 2, 'Tower', {...clear, y:-.12, p:{scale:.72, haze:0}})]},
    {name:'Black sun orchid', aspect:.8, layers:[
      top('stormGround', 3, 'Coals'),
      top('sunReliquary', 1, 'Black sun', {...clear, scale:1.5, y:.08}),
      top('bloom', 5, 'Orchid', {...clear, p:{scale:.7, haze:0}})]},
    {name:'Eclipse caller', aspect:1, layers:[
      top('eclipse', 1, 'Corona'),
      top('songform', 5, 'Urchin', {...clear, p:{scale:.75, haze:0}})]},
    // liquid chrome thrown out of a whirlpool of marker strokes
    {name:'Chrome drain', aspect:1, layers:[
      top('markerVortex', 0, 'Whirlpool', {p:{cx:0, cy:0, hole:.3}}),
      top('bloom', 1, 'Splash', {...clear, p:{scale:.95, trails:0, smoke:0, dust:10, haze:0, splash:1, wide:.12}})]},
    {name:'Reef on the radar', aspect:1, layers:[
      top('signalOrchard', 4, 'Rings', {pal:['#0b2030', '#12495a', '#1fa89a', '#ffd08a', '#ff7a66', '#0b2030']}),
      top('totem', 5, 'Reef', {...clear, p:{scale:.85, haze:0, off:0}})]},
    {name:'Pearl tide', aspect:1, layers:[
      top('bubbles', 1, 'Ripples'),
      top('shell', 3, 'Vortex', {...clear})]},
    {name:'Anchor in the storm', aspect:.8, layers:[
      top('stormGround', 1, 'Storm'),
      top('chains', 2, 'Far chains', {...clear, opacity:.5, blend:5}),
      top('chains', 1, 'Anchor chain', {...clear, turn:18, pal:['#0a1c22', '#2f6d6a', '#b9fff0', '#0a2c33']})]},
    // plasma beating inside a gold lattice
    {name:'Wired heart', aspect:1, layers:[
      air(['#1c0d2e', '#040308']),
      top('minimalLattice', 5, 'Gold cage', {...clear, scale:1.1}),
      top('electricCube', 5, 'Heart', {...clear, blend:2, scale:.8})]},
    {name:'Static idol', aspect:1, layers:[
      top('tiles', 0, 'Static'),
      top('guardian', 2, 'Idol', {...clear, p:{headW:.8, headH:.8, bladeLen:.5}}),
      top('fxSlit', 5, 'Interlace', {opacity:.6})]},
    {name:'Totem hall', aspect:1, layers:[
      top('lines', 1, 'Chequered hall'),
      top('stack', 1, 'Heads', {...clear, scale:.9})]},
    {name:'Wire star mercury', aspect:1, layers:[
      top('guilloche', 3, 'Wire star', {scale:1.3}),
      top('liquidChrome', 3, 'Gold', {...clear})]},
    {name:'Flame window', aspect:.8, layers:[
      top('flowField', 4, 'Combed paint'),
      top('carvedRelief', 1, 'Frame', {...clear, scale:1.5})]},
    {name:'Disco crypt', aspect:.8, layers:[
      top('disco', 2, 'Mirror balls', {pal:['#120816', '#ff3d6e', '#ffb35a', '#3a1040']}),
      top('underworld', 1, 'Nave', {...clear}),
      top('phantomAir', 2, 'Fog', {...clear, opacity:.6})]},
    {name:'Lattice moon', aspect:1.7778, layers:[
      top('drownedKeep', 0, 'Keep'),
      top('minimalLattice', 0, 'Moon', {...clear, y:.3, scale:.7, pal:['#ffd9a0', '#ff8f6a', '#6a2a4a', '#2a1638']})]},

    // a basket weave wrapped round a hyperbolic ball
    {name:'Woven planet', aspect:1, layers:[
      top('ribbonLoom', 0, 'Weave'),
      top('fxFold', 0, 'Planet')]},
    {name:'Ice mandala', aspect:1, layers:[
      top('bloom', 3, 'Aurora', {p:{scale:.95, yaw:.6}}),
      top('fxKaleido', 1, 'Mandala', {p:{segments:12, spin:0, drift:.08}})]},
    {name:'Coral without end', aspect:1, layers:[
      top('pigment', 4, 'Coral', {p:{scale:.95, ground:0, fans:.4}}),
      top('fxDroste', 0, 'Endless spiral')]},
    {name:'Orchard under rain', aspect:1, layers:[
      top('signalOrchard', 0, 'Fruit'),
      top('fxPull', 1, 'Drips')]},
    {name:'Contour ghost', aspect:1, layers:[
      top('songform', 0, 'Caller', {p:{scale:1}}),
      top('fxContour', 5, 'Contours')]},
    {name:'Pill weather', aspect:1, layers:[
      top('pills', 2, 'Capsules'),
      top('fxFold', 2, 'Two-ended spiral')]},
    {name:'Lens at the end of the tunnel', aspect:1, layers:[
      top('markerVortex', 3, 'Tunnel', {mask:4, mSize:.5, mSoft:.05, p:{cx:0, cy:0}}),
      top('hug', 1, 'Lens', {...clear, scale:1.15}),
      top('fxRgb', 1, 'Fringe')]},
    {name:'Echo ring', aspect:1, layers:[
      top('gradLens', 3, 'Lenses'),
      top('textEcho', 5, 'Echo', {...clear, txt:{str:'ECHO'}})]},
    {name:'Heads in the petals', aspect:.8, layers:[
      top('petalVortex', 1, 'Petals', {opacity:.55}),
      top('stack', 1, 'Heads', {...clear, scale:.95}),
      top('fxMarks', 3, 'Stamped', {opacity:.35})]},
    {name:'Loom flower', aspect:1, layers:[
      top('ribbonLoom', 3, 'Knit'),
      top('attractors', 1, 'Dust', {...clear, blend:2}),
      top('fxFold', 4, 'Petal lens')]},
  ];
};
const pairingGroups = () => [['Unlikely pairs', 0, 15], ['Folded worlds', 15, 25]].map(([g, a, b]) => [g, pairingScenes().slice(a, b).map(d => d.name)]);
