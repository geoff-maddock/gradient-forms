/* Audio life forms: starter scenes built round Sound creature (02n-songform.js). Each plays a made-up song until a
   microphone or an audio file is on (Motion → Audio), and then grows out of that instead. */
const songScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  const beast = (preset, o) => top('songform', {preset, bg:{mode:2}, ...o, g:{grain:0, ...o.g}});
  const air = (stops, o = {}) => top('gradField', {label:'Air', preset:0, g:{loop:o.loop || 10, grain:.012}, p:{flow:0}, pal:stops});
  return [
    // one large caller, with floating spores lit by its colours
    {name:'Canopy caller', aspect:1, layers:[
      air(['#0b1a1c', '#020506']),
      top('particles', {label:'Spores', preset:5, blend:2, opacity:.4, bg:{mode:2}, p:{mode:2, fallY:1, driftX:1, density:9, twinkle:.6, colourBy:0}, pal:['#ff9a3c', '#fff0c9', '#5fd0c0']}),
      beast(0, {label:'Caller', p:{call:1, calls:4, tune:5, scale:1, reach:1.75, dust:110, throw:1.6, haze:.5}})]},
    // the last seconds of sound as a ring, with a smaller creature singing in the middle of it
    {name:'Dawn chorus', aspect:1, layers:[
      air(['#1a1626', '#050409']),
      beast(2, {label:'Everything heard', p:{scale:1.02, reach:1.2, tilt:.3, throw:.9}}),
      beast(5, {label:'Singer', scale:.42, p:{call:5, calls:9, tune:12, dust:30, bulb:1, haze:0}, pal:['#5a2a10', '#ffb03a', '#fff3d0', '#1fb6c9']})]},
    // two callers taking turns across a dark river
    {name:'Call and answer', aspect:1.7778, layers:[
      air(['#0a1024', '#03040a']),
      beast(4, {label:'Call', x:-.46, y:.02, scale:1.15, p:{call:0, calls:3, tune:21, yaw:.5}}),
      beast(1, {label:'Answer', x:.46, y:.02, scale:1.05, off:.17, p:{call:2, calls:3, tune:21, yaw:-.5}, pal:['#06283d', '#1363df', '#47b5ff', '#dff6ff', '#ff7a59']})]},
    // trills running along two ropes that cross
    {name:'Trill weave', aspect:1.7778, layers:[
      air(['#0c1512', '#020403']),
      beast(3, {label:'Far rope', opacity:.75, turn:-24, p:{tune:14, scale:1.1, yaw:-.4, haze:0, flow:1}, pal:['#1b1457', '#5a3fc0', '#ff6fb0', '#ffd7e6']}),
      beast(3, {label:'Near rope', turn:14, p:{scale:1.15}})]},
    // a stack of discs, combs and beads, one for every hit
    {name:'Honey totem', aspect:.8, layers:[
      air(['#14100a', '#000000']),
      top('totem', {label:'Totem', preset:0, bg:{mode:2}, p:{scale:.8, yaw:.2, dust:26}})]},
    // two totems taking turns, one of paper and one of glassy blades
    {name:'Totem duet', aspect:1.7778, layers:[
      air(['#1b1526', '#050408']),
      top('totem', {label:'Left', preset:4, bg:{mode:2}, x:-.46, p:{tune:6, turns:0, scale:.72, haze:0}}),
      top('totem', {label:'Right', preset:1, bg:{mode:2}, x:.46, p:{tune:31, scale:.76, haze:0}})]},
    // a heap of powder under coloured air, lit by its own wires
    {name:'Powder keg', aspect:.8, layers:[
      air(['#2b1c14', '#0b0708']),
      top('pigment', {label:'Tower', preset:0, bg:{mode:2}, p:{scale:.84, ground:.6, light:1.6, tune:17}})]},
    // gold and petals over slow dust
    {name:'Gilded garden', aspect:.8, layers:[
      air(['#4a4d1c', '#11130a']),
      top('bloom', {label:'Bloom', preset:0, bg:{mode:2}, p:{petals:1, splash:.35, tune:41, dust:60, scale:.88, life:5, reach:1, wide:.12, tall:1.45, swell:.7, web:1, broken:.45, smoke:.5}})]},
    // a pressed and mirrored specimen: the same animal folded down the middle
    {name:'Songbird specimen', aspect:.8, layers:[
      air(['#e9e4d8', '#cfc8b8']),
      beast(4, {label:'Plumage', y:.1, p:{yaw:.7, shade:.35, bright:0, haze:0, dust:0, gloss:.4, heat:.4}}),
      top('fxKaleido', {label:'Mirror', preset:0, p:{mode:1, angle:0, spin:0, cx:0, cy:0, scale:1, twist:0, srcX:0, srcY:0, drift:0}}),
      top('registration', {label:'Plate marks', bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:0, ticks:40, swatches:0}, pal:['#3a3226', '#6b5f49', '#a8482f']})]},
  ];
};
