/* Mascots: starter scenes built round the characters (02s-mascots.js) */
const mascotScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  return [
    {name:'Mascot parade', aspect:1.7778, layers:[top('mascots', {label:'Cast', preset:1, p:{scale:.9, gap:.85}})]},
    {name:'Perfectly normal mouse', aspect:1, layers:[top('mascots', {label:'Mouse', preset:0, mo:0, g:{loop:10}, p:{who:0}})]},
    {name:'Santa left in the sun', aspect:1, layers:[top('mascots', {label:'Santa', preset:3, mo:3})]},
    {name:'Old adverts', aspect:1.7778, layers:[top('mascots', {label:'Products', preset:1, p:{who:12, crowd:6, gap:1.12, scale:.5, persp:.2, yaw:.12}, bg:{mode:0, c0:'#fbe7bd', c1:'#d98a5a'}})]},
    {name:'Bake sale', aspect:1.7778, layers:[top('mascots', {label:'Bakes and a clown', preset:0, mo:0, g:{loop:10}, p:{who:18, crowd:3, gap:1.2, scale:.8, yaw:.1}, bg:{mode:0, c0:'#ffd9e6', c1:'#e07aa8'}})]},
    {name:'Bootleg shelf', aspect:1.7778, layers:[top('mascots', {label:'Knock-offs', preset:4, p:{who:3, crowd:6, gap:.95, scale:.72}})]},
    {name:'Lost episode', aspect:1, layers:[top('mascots', {label:'Cat', preset:5, p:{who:2, weird:.4, toon:.6, extra:20}, bg:{mode:0, c0:'#e8e6df', c1:'#77756f'}}), top('fxMosh', {label:'Datamosh', preset:0, p:{keep:.7, cover:.4}}), top('fxTrails', {label:'Ghost', preset:0, opacity:.25})]},
    {name:'Visitor in the fever room', aspect:1.7778, layers:[top('fever', {label:'Room', preset:0, p:{aside:-1.6, pills:60, eyes:3, yaw:0, dist:3}}), top('mascots', {label:'Rabbit', preset:0, p:{who:1, weird:.3, stand:0, scale:.62}, bg:{mode:2}})]},
  ];
};
