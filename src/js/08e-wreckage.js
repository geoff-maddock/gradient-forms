/* Wreckage: starter scenes that mix Grid wreck, Splinters, Taffy pull and Pixel pull (02m-wreckage.js, 05d-pull.js)
   with a mirror, a face or a printed sheet, the way a glitch collage gets built up from passes over one picture. */
const wreckScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  const mirror = (o = {}) => top('fxKaleido', {label:'Mirror', preset:0, ...o, p:{mode:1, angle:0, spin:0, cx:0, cy:0, scale:1, twist:0, srcX:0, srcY:0, drift:0, ...o.p}});
  return [
    // torn paint folded down the middle, so a creature seems to look back
    {name:'Glitch totem', aspect:.8, layers:[
      top('gridWreck', {label:'Paint', preset:3, g:{loop:8, grain:0}, p:{slabs:6, cover:.6, scale:1.7, rake:.95, stretch:2.2, tear:.7, shift:.5, chips:.9, grid:34, gridOn:.4, roam:.6, steps:32, flood:0, relief:.35, streak:.4}, pal:['#ff3b2e','#122a66','#17b4e6','#f7c9b8','#ff9a1a','#6a4fd0'], bg:{mode:0, c0:'#0c1c4a', c1:'#081434'}}),
      top('fxPull', {label:'Streaks', preset:3, p:{mode:0, angle:.95, strips:150, cover:.4, clump:.9, start:-.1, rough:1.2, length:.8, steps:16}}),
      mirror({p:{srcX:.1}}),
      top('fxRgb', {label:'Fringe', preset:0, opacity:.35})]},
    // shards flying out of a mirrored gate
    {name:'Shard gate', aspect:1.7778, layers:[
      top('splinters', {label:'Shards', preset:0, g:{loop:8, grain:0}, p:{cx:-.55, cy:-.25, fly:3, kick:.6, beats:4, count:54, layers:6, length:.9, width:1.1, crop:.6, sheet:1.2, span:1.3, gloss:.9, mesh:.2, depth:.6}, pal:['#ff3a2a','#123a8a','#17b0e0','#ffb03a','#e9d0ff','#0a1e54']}),
      mirror({p:{srcX:.35, drift:.12, driftCycles:1}}),
      top('fxPull', {label:'Rising streaks', preset:0, opacity:.55, p:{mode:0, angle:1.571, strips:120, cover:.35, clump:.9, start:-.2, rough:1, length:1.2, fringe:.6}})]},
    // one pull of taffy hanging over a bare bent grid
    {name:'Liquid on wire', aspect:1, layers:[
      top('gridWreck', {label:'Wire', preset:2, g:{loop:10, grain:0}, bg:{mode:0, c0:'#07060d', c1:'#020205'}, p:{slabs:1, cover:0, chips:.25, dots:.2, gridTilt:1, gridBend:.8, grid:26, gridW:.05, steps:0, roam:.5, fringe:.2}, pal:['#ff3fa0','#ff4fa8','#2ac8f0','#f0e6ff','#ffc93c','#7a2bd0']}),
      top('fxPull', {label:'Sparks of pixel', preset:2, opacity:.8, p:{mode:2, strips:220, cover:.3, clump:.9, start:-.6, rough:.8, length:.9, fringe:.6, grow:.7, beats:4}}),
      top('taffy', {label:'Taffy', preset:4, bg:{mode:2}, g:{grain:0}, p:{snap:.35, beats:4, breathe:.7}, pal:['#ffc93c','#ff7ac0','#fff0b8','#4a2a5a','#ff3fa0','#ffffff']})]},
    // the guardian caught in a bad scan
    {name:'Dragged portrait', aspect:.8, layers:[
      top('guardian', {label:'Guardian', preset:0, g:{loop:12, grain:0, zoom:1.05}, p:{pattern:2, patternAmt:.35}, pal:['#e9e6df','#2b2b33','#ff3a2a','#0f0f14','#29d0ff','#fffaf0']}),
      top('fxPull', {label:'Sideways', preset:0, p:{mode:0, angle:0, strips:90, cover:.32, clump:.95, start:.1, rough:.5, length:1.2, lengthVar:.8, fringe:.8, steps:24}}),
      top('fxPull', {label:'Down', preset:0, p:{mode:1, angle:-1.571, strips:34, cover:.4, clump:.7, start:-.25, rough:.8, length:.9, wave:.4, taper:.8, fringe:.6}}),
      top('texture', {label:'Print dots', preset:4, blend:4, opacity:.4})]},
    // paint on white, set as a printed sheet
    {name:'Wreck sheet', aspect:.8, layers:[
      top('gridWreck', {label:'Paint', preset:1, g:{loop:10, grain:.03}, y:.12, p:{cover:.55}}),
      top('gradField', {label:'Title bar', preset:0, g:{grain:0}, mask:5, mPos:-.8, mX:0, mW:2, mSize:.4, mSoft:0, p:{flow:0}, pal:['#f4f4f0','#f4f4f0']}),
      top('textReveal', {label:'Title', y:-.78, bg:{mode:2}, g:{grain:0}, txt:{str:'WRECKAGE', font:'Anton', track:.02}, p:{tsize:.95, mode:6, hold:.7, stagger:.3, glow:0, colorStep:0}, pal:['#16203a','#16203a']}),
      top('registration', {label:'Marks', preset:0, bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:.05, ticks:40, swatches:0}, pal:['#16203a','#ff9a1a','#3f86e8']})]},
    // a black-and-white square of shards, each kick throwing more of them past its edge
    {name:'Square burst', aspect:1, layers:[
      top('splinters', {label:'Square', preset:1, g:{loop:8, grain:0}, p:{kick:.8, beats:4, ragged:.8, fly:4}}),
      top('taffy', {label:'Red pull', preset:3, bg:{mode:2}, g:{grain:0}, blend:3, key:0, p:{size:.3, pulls:3, reach:2, zig:.4, outline:0, gloss:0, fringe:0, hard:1, fill:1, span:.2, y:0}, pal:['#ff2a1a','#ff2a1a','#ff5a3a']})]},
  ];
};
