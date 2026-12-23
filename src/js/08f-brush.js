/* Brush studies: starter scenes for what the Gradient brush can do beyond painting plain strokes. */
const brushScenes = () => {
  const line = at => Array.from({length:32}, (_, i) => at(i/31).map(v => Math.round(v*1000)/1000));   // a stroke's handles from a curve, as if drawn
  const brush = (label, o) => ({vis:'gradBrush', label, preset:0, ...BOTTOM, ...o,
    p:{shuffle:1, pattern:0, eye:0, gloss:.1, symmetry:0, drift:1, ...o.p}});
  return [
    // two ropes of paint with a stroke rubbed out over each, the second rope passing over the first one's cut
    {name:'Rubbed out', aspect:.8, layers:[
      brush('Paint and erasers', {g:{loop:10, grain:.03, seed:3}, p:{brush:6, path:0, strokes:4, stamps:160, size:.15, taper:0, wander:.6, len:.8, curl:3, spread:.15, travel:1, speed:1, rim:.3,
        erase:2, eraseSize:.6, eraseRing:0, eraseGap:1},
        pal:['#ff4b2b','#ff9a3c','#ffe0a3','#ff6fa8','#7a2bff'], bg:{mode:0, c0:'#17122b', c1:'#0c0a18'}})]},
    // rings punched along a fat tube on a clear ground, so the layer below shows through them
    {name:'Punched rings', aspect:1, layers:[
      {vis:'gradField', label:'Behind the holes', preset:4, ...BOTTOM, g:{loop:8, grain:0}},
      brush('Punched tube', {bg:{mode:2}, g:{grain:0, seed:11}, p:{brush:6, path:4, strokes:2, stamps:160, size:.27, taper:0, wander:.68, len:1, curl:3, spread:0, sway:.06, travel:.6, speed:1, rim:.35,
        erase:1, eraseSize:.66, eraseRing:.6, eraseGap:20},
        pal:['#f7f3e8','#ffd23f','#ff5d73','#f7f3e8']})]},
    // one letter drawn along a wave until it reads as a folded ribbon
    {name:'Letter ribbon', aspect:.8, layers:[
      brush('Letter', {g:{loop:10, grain:.02}, txt:{str:'S', font:'Orbitron'}, p:{brush:7, path:4, strokes:1, stamps:90, size:.42, taper:0, wander:.42, len:1, curl:2, spread:0, sway:.12, travel:1, speed:1, rings:1.5, rim:.3,
        letters:0, face:0},
        pal:['#ff4b2b','#ff9a3c','#ffe0a3','#ff6fa8','#7a2bff'], bg:{mode:0, c0:'#120e22', c1:'#08060f'}})]},
    // a word spelled out letter by letter along a looping line
    {name:'Rolling word', aspect:1, layers:[
      brush('Word', {g:{loop:8, grain:.02}, txt:{str:'FOREVER\u2022', font:'Anton'}, p:{brush:7, path:3, strokes:1, stamps:40, size:.12, taper:0, wander:.95, len:1, curl:1, spread:0, sway:.15, travel:1, speed:1, rings:1, rim:0, gloss:0,
        letters:1, face:1},
        pal:['#0b2b6b','#2f7bff','#ff5fa2','#ff8a3d'], bg:{mode:0, c0:'#f7f1e3', c1:'#efe6d2'}})]},
    // four petals drawn by hand round a middle, each stroke starting a little after the one before
    {name:'Drawn flower', aspect:1, layers:[
      brush('Petals', {g:{loop:8, grain:.02}, drawn:[0, 1, 2, 3].map(j => line(t => { const a = (j + .5)*Math.PI/2 + (t - .5)*1.5, r = .08 + .34*Math.sin(Math.PI*t)**.7; return [r*Math.cos(a), r*Math.sin(a)]; })),
        p:{brush:6, path:7, strokes:4, stamps:120, size:.15, taper:.25, wander:1, len:1, spread:0, sway:0, travel:.8, speed:1, strokeShift:.25, rim:.3, draw:1, stagger:.08},
        pal:['#ff5d8f','#ffc2d4','#ffb03a','#ff6a3d','#7a4bff'], bg:{mode:0, c0:'#fbf3e4', c1:'#f4e6cf'}})]},
    // one looping scrawl, drawn on and wiped away
    {name:'Loose scrawl', aspect:1.7778, layers:[
      brush('Scrawl', {g:{loop:6, grain:.02}, drawn:[line(t => { const a = t*3.5*2*Math.PI; return [-.66 + 1.32*t - .16*Math.sin(a), -.03 - .26*Math.cos(a)*(1 - .35*t)]; })],
        p:{brush:1, path:7, strokes:1, stamps:160, size:.16, taper:.5, wander:1, len:1, spread:0, sway:0, rings:1.5, travel:1.5, speed:1, rim:.5, gloss:.2, draw:1},
        pal:['#0b2b6b','#2f7bff','#a8f0ff','#ffffff','#ff5fa2'], bg:{mode:0, c0:'#0d0b1c', c1:'#060510'}})]},
  ];
};
