/* Fever rooms: starter scenes built round Fever room (02q-fever.js) and Datamosh (05f-mosh.js). The last two put Datamosh over
   forms that have nothing to do with the room, since it works on whatever moves. */
const feverScenes = () => {
  const top = (vis, o) => ({vis, ...BOTTOM, ...o}), mosh = (preset, p = {}, o = {}) => top('fxMosh', {label:'Datamosh', preset, p, ...o});
  return [
    // the crowded room, with patches of it stuck a moment behind
    {name:'Fever ward', aspect:1.7778, layers:[top('fever', {label:'Room', preset:0}), mosh(0, {keep:.8})]},
    // the face on the end wall, folded into a gate
    {name:'Altar of static', aspect:1.7778, layers:[
      top('fever', {label:'Room', preset:2, p:{pills:90, yaw:.12, eyes:0}}),
      mosh(5, {cover:.35}),
      top('fxRgb', {label:'Fringe', preset:0, opacity:.35})]},
    // the idol close up and upright, coming apart
    {name:'Idol close up', aspect:.8, layers:[top('fever', {label:'Idol', preset:0, p:{dist:2.1, wide:1.15, height:-.1, yaw:.1, pills:50, eyes:5, spin:1, stand:.3, head:1.5}}), mosh(1, {cover:.45, cuts:6, keep:1, block:48})]},
    // no room at all: the idol wading through torn paint
    {name:'Idol in the wreck', aspect:1, layers:[
      top('gridWreck', {label:'Paint', preset:1, g:{loop:12, grain:0}, p:{gridOn:.2, roam:.6}}),
      top('fever', {label:'Idol', preset:5, bg:{mode:2}, p:{pills:40, dist:2.7}}),
      mosh(2, {cover:.5, keep:.9})]},
    // a mask dragged through its own last frames
    {name:'Guardian, file damaged', aspect:.8, layers:[top('guardian', {label:'Guardian', preset:0, g:{loop:12, grain:0}, pal:['#e9e6df','#2b2b33','#ff3a2a','#0f0f14','#29d0ff','#fffaf0']}), mosh(1, {cover:.55, cuts:6, swap:.1, keep:.7, block:48})]},
    // a flower that only half loads
    {name:'Petals still loading', aspect:1, layers:[top('petalVortex', {label:'Vortex', preset:0}), mosh(2, {cover:.62, cuts:6, slide:.5})]},
    // the other four rooms, each clean once and each coming apart once
    {name:'Congregation', aspect:1.7778, layers:[top('staticSaint', {label:'Saint', preset:0}), mosh(0, {keep:.9, cover:.35})]},
    {name:'Eight hundred fingers', aspect:.8, layers:[top('staticSaint', {label:'Saint', preset:3, p:{arms:48, halo:26, tiers:3, dist:3.1, height:.5}}), top('fxRgb', {label:'Fringe', preset:0, opacity:.3})]},
    {name:'Tank failure', aspect:1.7778, layers:[top('drowned', {label:'Jellyfish', preset:0}), mosh(0, {keep:.95, cover:.32, slide:.4})]},
    {name:'Night swim', aspect:.8, layers:[top('drowned', {label:'Jellyfish', preset:1, p:{dist:3.2, trail:2.6}})]},
    {name:'Moth in the machine', aspect:1.7778, layers:[top('signalMoth', {label:'Moth', preset:0}), mosh(0, {keep:.8, cover:.4})]},
    {name:'Porch light', aspect:1, layers:[top('signalMoth', {label:'Moth', preset:3, p:{wing:1, head:.95, dist:2.8}})]},
    {name:'Open wide', aspect:1.7778, layers:[top('gullet', {label:'Worm', preset:0}), mosh(0, {keep:.9, cover:.35})]},
    {name:'Swallowed signal', aspect:.8, layers:[top('gullet', {label:'Worm', preset:2, p:{lick:.9, dist:3.1}}), mosh(0, {keep:.95, cover:.32})]},
  ];
};
