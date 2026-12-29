/* Diagrams and names: starter scenes built round the two forms in 05i-diagrams.js. A pair shares its places, items and time spent changing */
const diagramScenes = () => {
  const top = (vis, preset, label, o = {}) => ({vis, preset, label, ...BOTTOM, ...o, g:{loop:12, grain:0, ...o.g}}), clear = {bg:{mode:2}}, white = ['#ffffff', '#e8fbff'];
  return [
    {name:'Line-up over the reef', aspect:.5625, layers:[
      top('gradField', 0, 'Sea air', {g:{grain:.012}, p:{shape:0, angle:1.57, flow:0, scale:.25, cy:-1, warp:.22, warpScale:1.1, mirror:1}, pal:['#0c6f94', '#0a5f86', '#06505f', '#04404a', '#02262e', '#011a21']}),
      top('ribs', 1, 'Spine', {...clear, p:{scale:.7}}),
      top('burst', 0, 'Clots', {...clear, p:{scale:.5}}),
      top('diagrams', 0, 'Diagrams', clear),
      top('decode', 0, 'Names', clear)]},
    {name:'Lab notebook', aspect:.8, layers:[
      top('diagrams', 2, 'Molecules', {p:{size:.42, high:.42, wide:.35}}),
      top('decode', 0, 'Labels', {...clear, pal:['#1f3a6a', '#d8482e'], p:{tsize:.045, high:.42, wide:.35, above:.46}, txt:{str:'Sample 11-B\nResin, unknown\nSalt of tin\nDo not heat\nSample 12-A\nHoney, wild\nBlue residue\nSee page 40', font:'IBM Plex Mono'}})]},
    {name:'Mission control', aspect:1.7778, layers:[
      top('retroGrid', 0, 'Planet', {p:{}, scale:1}),
      top('diagrams', 1, 'Readouts', {...clear, p:{size:.3, high:.45, wide:.7, together:4}}),
      top('decode', 0, 'Stations', {...clear, pal:['#ffe2a0', '#ffb52e'], p:{tsize:.04, high:.45, wide:.7, above:.41, together:4}, txt:{str:'Station One\nLong Wave\nOuter Ring\nNo Reply\nRelay Nine\nSlow Orbit\nDust Count\nHome'}})]},
    {name:'Night train', aspect:1.7778, layers:[
      top('lightTrails', 4, 'Tail lights', {opacity:.75}),
      top('decode', 1, 'Departures', clear)]},
    {name:'Constellation of dials', aspect:1, layers:[
      top('particles', 2, 'Stars', {pal:['#8fb7c8', '#d8f0ff'], opacity:.3}),
      top('diagrams', 1, 'Dials', {...clear, pal:['#7af0e0', '#ffffff'], p:{kind:4, size:.36, line:1.2, own:1, wide:.46, high:.46}})]},
    {name:'Answer in chrome', aspect:1, layers:[
      top('gradField', 0, 'Ground', {p:{flow:0}, pal:['#1a1030', '#05030d']}),
      top('diagrams', 5, 'Diagrams', {...clear, p:{size:.34}, opacity:.8}),
      top('liquidType', 0, 'Title', {...clear, txt:{str:'ANSWER'}, scale:.9})]},
  ];
};
