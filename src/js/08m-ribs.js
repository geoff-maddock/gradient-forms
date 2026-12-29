/* Bones and bursts: starter scenes built round Rib fan and Clot burst (02v-ribs.js). In Bone carnival one form does the spine,
   both pairs of wings and the limbs, which shows how to stack it with itself. */
const ribScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:10, grain:0, ...o.g}}), clear = {bg:{mode:2}};
  const wings = ['#5c0d52', '#3d13a8', '#2a1080', '#f2c4d8', '#e58fd0', '#a01a6a'];
  return [
    {name:'Bone carnival', aspect:.5625, layers:[
      top('gradField', 0, 'Sea air', {g:{grain:.012}, p:{shape:0, angle:1.57, flow:0, scale:.25, cy:-1, warp:.22, warpScale:1.1, mirror:1}, pal:['#0c6f94', '#0a5f86', '#06505f', '#04404a', '#02262e', '#011a21']}),
      top('fireworks', 0, 'Fireworks', {...clear, p:{size:.34, midY:.68, spreadY:.22, w:.0032, rate:5}}),
      top('ribs', 1, 'Wiry spine', {...clear, p:{scale:.8, up:-.45}}),
      top('ribs', 0, 'Wings behind', {...clear, pal:wings, p:{up:-.1, ribs:12, lift:-.35, aim:-1.5, twist:.7, curl:-.9, reach:.62, len:.5, depth:-.3, colSpan:.6, tips:.8, wave:.7, delay:.5, scale:.75, change:.8}}),
      top('ribs', 0, 'Limbs', {...clear, pal:['#6a0d3e', '#7a1048', '#3a17a6', '#8a1552'], p:{up:-.05, ribs:3, lift:.05, aim:-.1, twist:-1.6, curl:-1.4, reach:.1, len:.62, grow:.2, thick:.075, lumps:1, knob:1.1, wave:.6, scale:.72, colSpan:.6, gloss:.3, tips:0}}),
      top('ribs', 0, 'Ribs', {...clear, pal:wings, p:{up:0, ribs:14, lift:.12, aim:1.35, reach:.66, len:.62, wave:.9, delay:.6, scale:.75, depth:.4, colSpan:.6, rim:1.2, tips:.9, change:1.3}}),
      top('burst', 0, 'Clots', {...clear, p:{scale:.6}}),
      top('lightTrails', 0, 'Light trails', {...clear, blend:2, p:{reach:1, root:.12, rate:6, sheets:12, bright:2.4}}),
      top('diagrams', 0, 'Diagrams', {...clear, p:{size:.2, high:.62, wide:.5}}),
      top('decode', 0, 'Names', {...clear, p:{tsize:.045, high:.62, wide:.5, above:.26}}),
      top('liquidType', 0, 'Chrome title', {...clear, y:.12, scale:.95}),
      top('liquidType', 1, 'Coral title', {...clear, y:-.42, p:{tsize:.46}, txt:{str:'2AM', font:'Creepster', track:.15}})]},
    {name:'Rib cage over the sun', aspect:.8, layers:[
      top('eclipse', 1, 'Corona'),
      top('ribs', 2, 'Cage', {...clear, p:{scale:.9}})]},
    {name:'Claws round the engraving', aspect:1, layers:[
      top('gradField', 0, 'Ground', {p:{flow:0}, pal:['#22080c', '#080204']}),
      top('guilloche', 0, 'Engraving', {...clear, scale:.95, pal:['#7a1626', '#ffb060', '#d8404a']}),
      top('ribs', 3, 'Claws', {...clear, p:{scale:.9}})]},
    {name:'Tendrils on the tide', aspect:.8, layers:[
      top('bubbles', 1, 'Ripples'),
      top('ribs', 4, 'Tendrils', clear)]},
    {name:'Winged title', aspect:1, layers:[
      top('gradField', 0, 'Night', {p:{flow:0}, pal:['#1a0d3a', '#05030d']}),
      top('ribs', 5, 'Wings', {...clear, p:{scale:.95, up:-.1}}),
      top('burst', 0, 'Beads', {...clear, opacity:.9, p:{scale:.8, grains:20, melt:0, flat:.8}}),
      top('textDrip', 5, 'Title', {...clear, txt:{str:'MARROW', font:'Pirata One'}, p:{tsize:.7}})]},
    {name:'Spine in the snow', aspect:.8, layers:[
      top('particles', 2, 'Far snow', {pal:['#8fb7c8', '#d8f0ff']}),
      top('ribs', 1, 'Spine', {...clear, p:{scale:.95}}),
      top('particles', 5, 'Near motes', {...clear, blend:2, opacity:.7})]},
    {name:'Slime reliquary', aspect:1, layers:[
      top('sunReliquary', 1, 'Reliquary', {scale:1.1}),
      top('burst', 1, 'Slime', {...clear, p:{scale:.5, reach:.8}})]},
    {name:'Marrow mandala', aspect:1, layers:[
      top('ribs', 4, 'Tendrils', {p:{up:0, rows:1, ribs:24, reach:.06, lift:0, curve:0, aim:-1.5, twist:3, grow:0, len:.95, thick:.024, waves:1, delay:2, depth:0, scale:.85, tilt:0, sway:0}, pal:['#2a0d4a', '#7a1f8a', '#ff6fb5', '#ffd0a0', '#3a17a6'], bg:{mode:0, c0:'#05030d', c1:'#1c0d30'}}),
      top('ribs', 0, 'Bones', {...clear, p:{up:0, ribs:13, reach:.05, lift:0, curve:0, aim:-1.5, twist:3, grow:0, len:.62, thick:.04, waves:1, delay:1, depth:0, scale:.8, tilt:0, sway:0}}),
      top('burst', 3, 'Strings', {...clear, p:{scale:.3}})]},
  ];
};
