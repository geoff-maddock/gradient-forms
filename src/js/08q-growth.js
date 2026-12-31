/* Grown pictures: starter scenes made with the Growth effect (05f2-growth.js). Each has a plain, bright shape below, as the
   pattern needs something to hold on to. */
const growthScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:10, grain:0, ...o.g}});
  return [
    {name:'Striped guardian', aspect:.8, layers:[
      top('guardian', 0, 'Guardian'),
      top('fxGrowth', 0, 'Growth', {p:{size:30, follow:-.7, hold:.45, gaps:.05, relief:.6}})]},
    {name:'Rings round the eclipse', aspect:1, layers:[
      top('eclipse', 0, 'Eclipse'),
      top('fxGrowth', 4, 'Growth', {p:{size:26, colours:0, gaps:0, relief:.5}})]},
    {name:'Coral reef at night', aspect:1.7778, layers:[
      top('metaballs', 0, 'Drops'),
      top('fxGrowth', 2, 'Growth')]},
    {name:'Overgrown title', aspect:1, layers:[
      top('textReveal', 0, 'Title', {txt:{str:'GROW', font:'Anton'}, p:{tsize:1}}),
      top('fxGrowth', 1, 'Growth', {p:{size:26, hold:.3, follow:1, relief:.4}, pal:['#12302b','#f6c453','#ff5d3b']})]},
    {name:'Cell mandala', aspect:1, layers:[
      top('marbling', 0, 'Paint'),
      top('fxGrowth', 0, 'Growth', {p:{size:44, follow:.8, zoom:.2}}),
      top('fxKaleido', 0, 'Mirrors')]},
    {name:'Fingerprint of a flower', aspect:.8, layers:[
      top('petalVortex', 0, 'Petals'),
      top('fxGrowth', 4, 'Growth', {pal:['#f4efe6','#b3202a']})]},
  ];
};
