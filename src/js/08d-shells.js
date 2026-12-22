/* Shell collection: starter scenes around the Seashell form. */
const shellScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  const shell = (preset, o) => top('seashell', {preset, ...o, bg:{mode:2}, g:{grain:0, orbit:0, ...o.g}});
  return [
    // a page from a collector's cabinet: one large shell, two small ones, ruled like a printed plate
    {name:'Specimen plate', aspect:.8, layers:[
      top('gradField', {label:'Paper', preset:0, g:{loop:12, grain:.03}, p:{flow:0}, pal:['#f2e7cf','#eadbb9']}),
      top('registration', {label:'Plate marks', bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:.035, ticks:40, swatches:0}, pal:['#4a3a2c','#7a6248','#b85c43']}),
      shell(2, {label:'Conch', scale:.86, x:0, y:.24, p:{spinCycles:0, rock:.16, rockCycles:1}, pal:['#8f3f2c','#c9774f','#eec39a','#fbe9cd','#b85c43']}),
      shell(3, {label:'Turret', scale:.38, x:-.5, y:-.5, p:{spinCycles:1}, pal:['#3f5a5c','#7f9d90','#d9d2a8','#f7edcf']}),
      shell(1, {label:'Ammonite', scale:.42, x:.48, y:-.54, p:{spinCycles:0, rock:.2, rockCycles:1}, pal:['#5a4632','#94714a','#cfae7c','#f3e2bd']}),
      top('textReveal', {label:'Caption', y:-.76, scale:.42, bg:{mode:2}, g:{grain:0}, txt:{str:'PLATE IV', font:'Cinzel', track:.12}, p:{tsize:.7, mode:0, hold:.85, stagger:.3, dist:.3, bounce:0, glow:0, colorStep:0}, pal:['#4a3a2c','#4a3a2c']}),
      top('fxPigment', {label:'Watercolour', p:{size:.014, protect:.9, amount:.6, wet:.5, relief:.15}})]},
    // glowing shells under moving water, after dark
    {name:'Night tide pool', aspect:1.7778, layers:[
      top('marbling', {label:'Dark water', preset:0, g:{loop:12, grain:0}, p:{base:1, band:.3, drip:1, ringX:-.5, ringY:-.9, rake:0, wave:0, comb:0, swirl:2.2, swirlR:.9}, pal:['#03101f','#062a3f','#0a4a58','#041a30']}),
      shell(4, {label:'Murex', scale:.9, x:-.72, y:-.12, off:.3, p:{spinCycles:1, spineKick:.4, beats:2}, pal:['#1b2a6b','#5a3fc0','#ff6fb0','#ffd7e6']}),
      shell(2, {label:'Conch', scale:1.05, x:.55, y:-.05, p:{spinCycles:0, rock:.25, rockCycles:1}, pal:['#05484f','#0fa3a0','#8cf5d2','#fff3c4']}),
      shell(3, {label:'Turret', scale:.5, x:.02, y:.35, off:.6, p:{spinCycles:1}, pal:['#2a2f86','#4f7bff','#a6e3ff','#f1fbff']}),
      top('particles', {label:'Plankton', preset:5, blend:2, opacity:.8, bg:{mode:2}, p:{mode:2, fallY:1, driftX:1, density:16, twinkle:.8, colourBy:0}, pal:['#6bffe0','#9ad8ff','#e6fff5']}),
      top('fxDisplace', {label:'Water', p:{source:1, amount:.018, scale:3.2, cycles:2}})]},
    // the inside of a shell, chamber by chamber, with its name running round it
    {name:'Cutaway spiral', aspect:1, layers:[
      top('gradField', {label:'Deep blue', preset:0, g:{loop:10, grain:0}, p:{flow:0}, pal:['#0c1240','#1a1f66']}),
      ...[['Upper line', 'GROWN IN CHAMBERS', 1, .62], ['Lower line', 'ONE TURN AT A TIME', -1, -.62]].map(([label, str, up, y]) =>
        top('textReveal', {label, y, bg:{mode:2}, g:{grain:0}, txt:{str, font:'Syncopate', track:.08}, p:{tsize:.72, mode:6, bend:up*1.2, hold:.8, stagger:.5, glow:0, colorStep:0}, pal:['#ffcf8a','#ff9a6b']})),
      shell(5, {label:'Chambers', scale:.86, p:{septa:18, rock:.12, rockCycles:1}, pal:['#ff7a59','#ffc27a','#fff0cf','#ff9ec4','#7a5cff']})]},
  ];
};
