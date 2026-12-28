/* Poster city: starter scenes round Neon crossing and Hoarding (02u-crossing.js), and Poster ink (05g-block-ink.js) over forms that have
   nothing to do with either, since it redraws whatever is below it. */
const crossingScenes = () => {
  const top = (vis, preset, label, p = {}, o = {}) => ({vis, preset, label, ...BOTTOM, p, ...o});
  return [
    {name:'Six-ink city', aspect:.8, layers:[top('crossing', 0, 'City')]},
    {name:'Saucer over the crossing', aspect:.8, layers:[top('crossing', 1, 'City')]},
    {name:'No stopping', aspect:1.7778, layers:[top('crossing', 2, 'Street', {wide:1.45, look:.24, boards:1.15})]},
    // a cut-out creature in front of a wall of posters
    {name:'Escaped from the poster', aspect:.8, layers:[top('hoarding', 1, 'Wall', {only:1}), top('hoarding', 3, 'Beast', {size:.8, sway:1})]},
    {name:'Top of the bill', aspect:1, layers:[top('rays', 0, 'Rays'), top('fxInk', 0, 'Ink', {light:.1}), top('hoarding', 0, 'Poster', {size:.7}, {bg:{mode:2}})]},
    {name:'Demon off the press', aspect:.8, layers:[top('marbling', 0, 'Smoke'), top('fxInk', 3, 'Ink', {simple:.7}), top('hoarding', 2, 'Demon')]},
    {name:'Flower in six inks', aspect:1, layers:[top('flower', 0, 'Flower'), top('fxInk', 0, 'Ink')]},
    {name:'Guardian, second printing', aspect:.8, layers:[top('guardian', 0, 'Guardian'), top('fxInk', 3, 'Ink', {spray:.6, dark:.45})]},
  ];
};
const crossingGroups = () => [['Poster city', crossingScenes().map(s => s.name)]];
