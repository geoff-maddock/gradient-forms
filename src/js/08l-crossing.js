/* Poster city: starter scenes round Neon crossing and Hoarding (02u-crossing.js), and Poster ink (05g-block-ink.js) over forms that have
   nothing to do with either, since it redraws whatever is below it. */
// the advertising and gonzo banks, alone, side by side and crossed
const bankScenes = top => [
  {name:'Everything must go', aspect:.8, layers:[top('crossing', 6, 'Street')]},
  {name:'Monster quarter', aspect:.8, layers:[top('crossing', 7, 'Street')]},
  {name:'The city sells teeth', aspect:1.7778, layers:[top('crossing', 8, 'Street', {drive:6, middle:0, watcher:0, wide:1.5, look:.3, crew:3, beast:1.8, swaps:0})]},
  {name:'Television walks home', aspect:.8, layers:[top('crossing', 1, 'Street', {crew:3, cross:.4, gonzo:.25, cast:9, guest:4, watcher:1.1, rider:0})]},
  {name:'Fur over the adverts', aspect:.8, layers:[top('hoarding', 6, 'Adverts', {mess:.5}), top('hoarding', 10, 'Fur', {size:.8, sway:1})]},
  {name:'Cold drink for a cyborg', aspect:.8, layers:[top('hoarding', 1, 'Wall', {cast:14, turn:-.3, across:4}), top('hoarding', 10, 'Can', {who:46, cast:6, size:.86, tilt:.1})]},
  {name:'Lunch bites back', aspect:1, layers:[top('rays', 0, 'Rays'), top('fxInk', 0, 'Ink', {light:.1}), top('hoarding', 9, 'Poster', {size:.7}, {bg:{mode:2}})]},
  {name:'Demon in the shop window', aspect:.8, layers:[top('hoarding', 7, 'Wall', {across:6, cast:22}), top('hoarding', 10, 'Demon', {who:74, cast:2, size:.72, blinks:3})]},
  {name:'Give me back my face', aspect:.8, layers:[top('hoarding', 7, 'Wall', {across:2, only:1, cast:6, slideY:2, swaps:3})]},
  {name:'Sold separately', aspect:1.7778, layers:[top('hoarding', 8, 'Wall', {across:7, cast:31, slideY:0, slideX:8, turn:.45})]},
];
// posters that play the app's other forms (02u1-live-posters.js); the last one plays its own switched-off layers
const liveScenes = top => [
  {name:'Every form in town', aspect:.8, layers:[top('crossing', 9, 'Street')]},
  {name:'Op art district', aspect:.8, layers:[top('crossing', 10, 'Street')]},
  {name:'The posters watch back', aspect:.8, layers:[top('crossing', 3, 'Street', {live:.9, reel:3, boards:1.7, demon:.8, watcher:.7})]},
  {name:'Avenue of tunnels', aspect:1.7778, layers:[top('crossing', 2, 'Street', {live:.9, reel:2, wide:1.5, look:.4, boards:1.8, beast:1.2, liveRate:2})]},
  {name:'Wall of moving light', aspect:.8, layers:[top('hoarding', 11, 'Wall', {live:.85})]},
  {name:'Botany, badly pasted', aspect:.8, layers:[top('hoarding', 1, 'Wall', {live:.7, reel:5, liveInk:2, across:4, cast:22, wear:.15}), top('hoarding', 3, 'Halo', {size:.78, sway:1})]},
  {name:'Your layers on the posters', aspect:.8, layers:[
    top('ribbonLoom', 0, 'On a poster: loom', {}, {on:false, g:{loop:12}}), top('kineticStamps', 0, 'On a poster: stamps', {}, {on:false}), top('signalOrchard', 0, 'On a poster: orchard', {}, {on:false}),
    top('textMarquee', 0, 'On a poster: words', {}, {on:false, txt:{str:'OPEN LATE'}}), top('petalVortex', 0, 'On a poster: petals', {}, {on:false}),
    top('crossing', 0, 'Street', {live:1, reel:6, plan:13, boards:1.7, watcher:.8, bolt:0, swaps:4})]},
];
const crossingScenes = () => {
  const top = (vis, preset, label, p = {}, o = {}) => ({vis, preset, label, ...BOTTOM, p, ...o});
  return [
    {name:'Six-ink city', aspect:.8, layers:[top('crossing', 0, 'City')]},
    {name:'Saucer over the crossing', aspect:.8, layers:[top('crossing', 1, 'City')]},
    {name:'No stopping', aspect:1.7778, layers:[top('crossing', 2, 'Street', {wide:1.45, look:.24, boards:1.15})]},
    {name:'Under the column', aspect:.8, layers:[top('crossing', 0, 'City', {walk:5.4, yaw:-.5, look:.86, watcher:0, wide:1.9})]},
    {name:'Looking back', aspect:1.7778, layers:[top('crossing', 5, 'Street', {yaw:3.05, walk:12, look:.3, wide:1.5, guest:4, watchX:.8, watcher:1.05})]},
    // a cut-out in front of a wall of posters
    {name:'Escaped from the poster', aspect:.8, layers:[top('hoarding', 1, 'Wall', {only:1}), top('hoarding', 3, 'Halo', {size:.8, sway:1})]},
    {name:'Top of the bill', aspect:1, layers:[top('rays', 0, 'Rays'), top('fxInk', 0, 'Ink', {light:.1}), top('hoarding', 0, 'Poster', {size:.7}, {bg:{mode:2}})]},
    {name:'Envoy off the press', aspect:.8, layers:[top('marbling', 0, 'Smoke'), top('fxInk', 3, 'Ink', {simple:.7}), top('hoarding', 2, 'Envoy')]},
    {name:'Flower in six inks', aspect:1, layers:[top('flower', 0, 'Flower'), top('fxInk', 0, 'Ink')]},
    {name:'Guardian, second printing', aspect:.8, layers:[top('guardian', 0, 'Guardian'), top('fxInk', 3, 'Ink', {spray:.6, dark:.45})]},
    ...bankScenes(top), ...liveScenes(top),
  ];
};
const crossingGroups = () => {
  const names = list => list(() => ({})).map(s => s.name), banks = names(bankScenes), live = names(liveScenes);
  return [['Poster city', crossingScenes().map(s => s.name).filter(n => !banks.includes(n) && !live.includes(n))], ['Adverts and monsters', banks], ['Forms on the posters', live]];
};
