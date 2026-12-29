/* Shiny lettering: starter scenes built round Liquid lettering (05h-liquid-type.js) */
const liquidScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:10, grain:0, ...o.g}}), clear = {bg:{mode:2}};
  return [
    {name:'Chrome over bones', aspect:.8, layers:[
      top('ribs', 0, 'Wings', {p:{up:.1, scale:.95}}),
      top('burst', 0, 'Beads', {...clear, p:{scale:.75, melt:0}}),
      top('liquidType', 0, 'Title', {...clear, y:-.05})]},
    {name:'Coral reef sign', aspect:1, layers:[
      top('gradField', 0, 'Water', {p:{shape:0, angle:1.57, flow:0, warp:.3, mirror:1}, pal:['#0a6a86', '#063a5a', '#04202c']}),
      top('liquidType', 1, 'Coral', {...clear, txt:{str:'REEF', font:'Creepster', track:.14}, pal:['#ff5f7a', '#c22a5a'], p:{grow:.8, sway:.5}})]},
    {name:'Balloon shop', aspect:1, layers:[
      top('gradField', 0, 'Wall', {p:{flow:0}, pal:['#fff0f8', '#ffc8e6', '#c8e8ff']}),
      top('liquidType', 2, 'Balloons', {...clear, txt:{str:'OPEN\nLATE', font:'Luckiest Guy', track:0, lineH:.85}})]},
    {name:'Oil on the dance floor', aspect:1.7778, layers:[
      top('opArt', 0, 'Floor', {pal:['#08080c', '#1c1a2a']}),
      top('liquidType', 3, 'Title', clear)]},
    {name:'Gold drip marquee', aspect:1, layers:[
      top('textMarquee', 0, 'Rows', {pal:['#3a1a08', '#5a2a0c'], bg:{mode:0, c0:'#120604', c1:'#2a1008'}, txt:{str:'ALL NIGHT', font:'Bebas Neue'}}),
      top('liquidType', 4, 'Gold', clear)]},
    {name:'Now you see it', aspect:.8, layers:[
      top('particles', 5, 'Motes', {g:{loop:8}}),
      top('liquidType', 5, 'Title', {...clear, g:{loop:8}})]},
  ];
};
