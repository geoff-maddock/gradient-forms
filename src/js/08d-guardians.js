/* Guardians: starter scenes that build a finished piece round the Guardian face (02l-guardian.js), with one idea in
   each: machine portrait, mirrored tunnel, broken signal, printed poster, a wall of panels, a chain of faces and an opening head. */
const guardianScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  const face = (preset, o) => top('guardian', {label:'Guardian', preset, ...o, g:{loop:12, grain:0, ...o.g}});
  return [
    // one great lamp of an eye behind drafting marks, sparks drifting past
    {name:'Lamp warden', aspect:.8, layers:[
      face(2, {g:{zoom:1.12}, p:{changes:0, rimLight:1.4, eyeGlow:.7, breath:.6}}),
      top('particles', {label:'Sparks', preset:5, blend:2, opacity:.55, bg:{mode:2}, p:{density:8, colourBy:0}, pal:['#2fb7c9','#ffd79a']}),
      top('registration', {label:'Marks', preset:0, bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:0, ticks:36, swatches:4}, pal:['#f4ead2','#2fb7c9','#d8344f']}),
      top('texture', {label:'Film grain', preset:1, blend:5, opacity:.5})]},
    // a face at the end of a hall of its own reflections: the picture streams outwards and folds into spokes round it
    {name:'Mirror temple', aspect:1.7778, layers:[
      face(3, {g:{zoom:.82}, p:{open:0, rimLight:1.8, bite:.3, mane:3, bladeLen:1.4}}),
      top('fxTrails', {label:'Streaming outwards', preset:0, mask:4, mPos:0, mX:0, mSize:.72, mSoft:.4, mInv:1, p:{mode:0, length:1.2, zoom:.9, spin:0, driftX:0, driftY:0, cx:0, cy:0, hue:.05, mix:1}}),
      top('fxKaleido', {label:'Folded round the face', preset:0, mask:4, mPos:0, mX:0, mSize:.84, mSoft:.25, mInv:1, p:{mode:0, segments:12, angle:1.571, spin:0, cx:0, cy:0, scale:1.25, twist:.25, srcX:.35, srcY:.3, drift:.15, driftCycles:1}})]},
    // the same face through a failing screen: torn slits, heat colours, LED dots
    {name:'Signal loss', aspect:.5625, layers:[
      face(5, {g:{zoom:.92}}),
      top('fxPoster', {label:'Heat colours', p:{mode:0, levels:7, soft:.05, span:.86, offset:0, flow:0, contrast:1.35, bright:.02, mix:.92}, pal:['#07031a','#2a0bd6','#0fa3e8','#19e08a','#f3ef3a','#ff6a13','#ff1f3d']}),
      top('fxSlit', {label:'Torn lines', preset:0, p:{count:90, open:1, soft:0, angle:1.571, widthVar:0, mode:0, amount:.05, axis:1, steps:24, lens:0, ridge:0, gap:0, mask:3, maskSize:.5, maskSoft:.6, maskX:0, maskY:-.2}}),
      top('fxBoil', {label:'Smears', p:{mode:0, amount:0, steps:16, mosaic:.25, mosaicSize:.03, stale:.8, smear:.35, smearEdge:2, smearLen:.3, smearRow:.01}}),
      top('texture', {label:'LED wall', preset:2, blend:4, opacity:.7})]},
    // cut out on flat colour and set like a gig poster
    {name:'Idol poster', aspect:.8, layers:[
      top('gradField', {label:'Paper', preset:0, g:{loop:12, grain:.04}, p:{flow:0}, pal:['#ffe14d','#ffd21f']}),
      top('shape', {label:'Halo', preset:0, bg:{mode:2}, g:{grain:0}, p:{shape:0, size:.72, repeat:0, spin:0, pulse:0, orbit:0, glow:0, outline:0, cy:.12, cx:0}, pal:['#ff4fa0','#ff4fa0']}),
      face(4, {bg:{mode:2}, y:.13, g:{zoom:.72}, p:{twist:0, mane:2, bladeLen:.9}}),
      top('gradField', {label:'Title bar', preset:0, g:{grain:0}, mask:5, mPos:-.82, mX:0, mW:2, mSize:.36, mSoft:0, p:{flow:0}, pal:['#3a1030','#3a1030']}),
      top('textReveal', {label:'Title', y:-.8, bg:{mode:2}, g:{grain:0}, txt:{str:'BIG IDOL', font:'Anton', track:.03}, p:{tsize:.95, mode:6, hold:.7, stagger:.3, glow:0, colorStep:0}, pal:['#ffe14d','#ffe14d']}),
      top('texture', {label:'Print dots', preset:4, blend:4, opacity:.4})]},
    // three wardens side by side, out of step
    {name:'Three wardens', aspect:1.7778, layers:[
      top('gradField', {label:'Gaps', preset:0, g:{loop:12, grain:0}, p:{flow:0}, pal:['#07060c','#07060c']}),
      ...[['Frog', 1, '#1d0b38'], ['Sentinel', 0, '#0a1030'], ['Tusker', 3, '#2a0716']].map(([label, preset, c], i) =>
        face(preset, {label, p:{open:0}, x:(i - 1)*2/3, scale:.98, off:i/3, mask:5, mX:(i - 1)*2/3, mPos:0, mW:.645, mSize:1.96, mSoft:0, bg:{mode:0, c0:c, c1:'#050409'}})),
      top('fxRgb', {label:'Fringe', preset:0, opacity:.3})]},
    // four faces a loop, each swept in from the middle behind a ring of light
    {name:'Changing of the guard', aspect:.8, layers:[
      face(5, {g:{zoom:.96, loop:16}, p:{muzzle:4, crown:2, face:18, eyes:2, faces:4, changes:1, change:1, hold:.35, eyesB:1, muzzleB:2, crownB:1, faceB:40, hard:.7, join:.3, mane:3, blades:22, bladeLen:.9, vary:.8,
        pattern:0, seams:.8, vents:.7, bolts:1, sway:.2, rimLight:1.3}, pal:['#1fa88a','#f1e3c0','#e8502f','#141a22','#ffcf3f','#fbf3df'], bg:{mode:0, c0:'#0c1420', c1:'#05070c'}}),
      top('particles', {label:'Embers', preset:5, blend:2, opacity:.6, bg:{mode:2}, p:{density:10, colourBy:0}, pal:['#ffcf3f','#e8502f']}),
      top('fxRgb', {label:'Fringe', preset:0, opacity:.45})]},
    // the head opens on the giant eye inside it, watched through a viewfinder
    {name:'Inner sanctum', aspect:1, layers:[
      face(3, {g:{zoom:.88}, p:{muzzle:0, face:62, open:.85, opens:1, bite:0, hard:.25, join:.8, lids:.3, mood:.45, brow:1, bladeLen:1.1, patternAmt:.45, seams:.3, sub:.6, rimLight:1.3, eyeGlow:.4, blinks:3, crownSize:1},
        pal:['#7a2bd0','#ff5fa2','#ff9d3c','#190a2c','#3fe0c5','#fff0e0'], bg:{mode:0, c0:'#160824', c1:'#07030c'}}),
      top('particles', {label:'Dust', preset:5, blend:2, opacity:.45, bg:{mode:2}, p:{density:9, colourBy:0}, pal:['#3fe0c5','#ff9d3c']}),
      top('registration', {label:'Viewfinder', preset:0, bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:0, ticks:48, swatches:0}, pal:['#fff0e0','#3fe0c5']}),
      top('texture', {label:'Film grain', preset:1, blend:5, opacity:.45})]},
  ];
};
