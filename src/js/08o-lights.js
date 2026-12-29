/* Fireworks and light trails: starter scenes built round the two forms in 02w-fireworks.js */
const lightScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:10, grain:0, ...o.g}}), clear = {bg:{mode:2}}, light = {...clear, blend:2};
  return [
    {name:'Midnight over the bones', aspect:.8, layers:[
      top('fireworks', 0, 'Fireworks'),
      top('ribs', 0, 'Wings', {...clear, y:-.1, p:{up:-.1, scale:.8}}),
      top('lightTrails', 0, 'Light trails', {...light, y:-.12}),
      top('burst', 0, 'Clots', {...clear, y:-.12, p:{scale:.5}})]},
    {name:'Countdown', aspect:.8, layers:[
      top('fireworks', 2, 'Gold willows', {p:{midY:.35}}),
      top('fireworks', 4, 'Rings', {...clear, p:{shells:3, midY:.45, w:.006, glow:.5}, pal:['#ff8a3a','#ffcf6b','#fff3cf','#c98a2a']}),
      top('liquidType', 4, 'Number', {...clear, y:-.35, txt:{str:'2027'}})]},
    {name:'Sparklers round the reliquary', aspect:.8, layers:[
      top('lightTrails', 2, 'Sheets behind'),
      top('sunReliquary', 1, 'Reliquary', {...clear, scale:.8}),
      top('fireworks', 5, 'Sparklers', {...clear, p:{midY:0, spreadY:.8}})]},
    {name:'Comb the dark', aspect:1, layers:[
      top('lightTrails', 3, 'Threads'),
      top('lightTrails', 1, 'Silk', {...light, opacity:.8})]},
    {name:'Round the world at midnight', aspect:.5625, layers:[
      top('fireworks', 3, 'Rockets', {p:{midY:.55}}),
      top('retroGrid', 0, 'Globe', {...clear, y:-.35})]},
    {name:'Long exposure title', aspect:1.7778, layers:[
      top('lightTrails', 4, 'Light trails', {p:{sheets:12, stay:1}}),
      top('textNeon', 0, 'Title', {...clear, txt:{str:'AFTERGLOW'}})]},
  ];
};
