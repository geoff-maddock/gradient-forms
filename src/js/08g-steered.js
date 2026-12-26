/* Steered figures: starter scenes in which one hidden form turns the sliders of a plain pattern (09o-steer.js), some of
   them folded afterwards (05e-fold.js). None of them shows the form itself: only what it does to the lines. */
const steeredScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o, g:{grain:0, ...o.g}});
  const hid = (vis, o) => top(vis, {on:false, matteId:1, ...o});
  return [
    {name:'Engraved guardian', aspect:.8, layers:[
      hid('guardian', {label:'Guardian (hidden)', g:{loop:12, zoom:1.05}}),
      top('lines', {label:'Engraving', preset:0, p:{mode:0, angle:1.571, spacing:.026, duty:.12, scroll:1}, steer:1, steerTo:['p.duty', 'y'], steer1:.8, steer2:.08, steerFlip:1, steerSoft:.006})]},
    {name:'Pressed rings', aspect:1, layers:[
      hid('metaballs', {label:'Drops (hidden)', g:{loop:12}}),
      top('jaggedRings', {label:'Rings', preset:4, p:{beats:0, flowCycles:3}, steer:1, steerTo:['zoom'], steer1:.8, steerSoft:.03})]},
    {name:'Hyperbolic rings', aspect:1, layers:[
      hid('metaballs', {label:'Drops (hidden)', g:{loop:12}}),
      top('jaggedRings', {label:'Rings', preset:4, p:{beats:0, flowCycles:3}, steer:1, steerTo:['zoom'], steer1:.8, steerSoft:.03}),
      top('fxFold', {label:'Fold', preset:0, p:{sides:6, corner:4, spin:0, size:.97, shade:.35}})]},
    {name:'Ribbon under the spiral', aspect:1, layers:[
      hid('ribbonTorus', {label:'Ribbon (hidden)', preset:3, g:{loop:12}}),
      top('droste', {label:'Spiral', preset:1, steer:1, steerBy:1, steerTo:['zoom'], steer1:.35, steerSoft:.03})]},
    {name:'Two suns of checks', aspect:1.7778, layers:[
      hid('metaballs', {label:'Drops (hidden)', g:{loop:12}}),
      top('opArt', {label:'Checks', preset:1, steer:1, steerTo:['zoom'], steer1:.35, steerSoft:.05}),
      top('fxFold', {label:'Spiral', preset:2, p:{gap:1.5, arms:1, folds:1}})]},
    {name:'Late petals', aspect:1, layers:[
      hid('eclipse', {label:'Eclipse (hidden)', g:{loop:12}}),
      top('petalVortex', {label:'Petals', preset:0, steer:1, steerTo:['time'], steer1:.25, steerSoft:.012})]},
  ];
};
