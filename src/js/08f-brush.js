/* Brush studies: starter scenes for what the Gradient brush can do beyond painting plain strokes. */
const brushScenes = () => {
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
  ];
};
