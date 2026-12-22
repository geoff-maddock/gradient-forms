/* Mech yard: starter scenes that put several robots (Mech kit and Mecha) in one picture with other looks.
   A robot layer is transparent, so its ground shadow falls on whatever is below it. Its feet stand about
   .55 × scale under the layer's centre, which is how the robots in a scene are set on one ground. */
const mechScenes = () => {
  const bot = (vis, preset, o) => ({vis, preset, ...BOTTOM, ...o, bg:{mode:2}, g:{grain:0, zoom:1, orbit:0, ...o.g}});
  const top = (vis, o) => ({vis, ...BOTTOM, ...o});
  return [
    // three sizes of machine crossing a salt flat, each paler with distance, all worked over with a brush
    {name:'Dust convoy', aspect:1.7778, layers:[
      top('stormGround', {label:'Salt sky', preset:2, mo:0, g:{loop:8, grain:0}, p:{moon:.17, mx:-.12, my:.5, phase:1, focus:-.35, pool:1.7, curl:.25, wind:.25, load:.35}, pal:['#6b5a5e','#a8806a','#d9a066','#f0cf94','#fff2cf']}),
      bot('mechkit', 4, {label:'Far tower', scale:.78, x:-.6, y:.13, opacity:.75, g:{elev:.03}, p:{turn:.7, shadow:.2, ink:.2}, pal:['#b98d70','#a57c6c','#d8a77c','#8f6f6a','#ffe2ac','#c5a184']}),
      bot('mechkit', 0, {label:'Scout', scale:.56, x:-.16, y:-.02, opacity:.9, g:{elev:.03}, p:{turn:.75, kit:12, shadow:.3, ink:.35}, pal:['#a98a62','#cdb088','#cf6a42','#6a5550','#ffe2ac','#b39a80']}),
      top('phantomAir', {label:'Low dust', preset:2, bg:{mode:2}, opacity:.75, p:{level:-.38, spread:.35, embers:0, radius:.08, power:0}, pal:['#e8bd85','#f2d3a0','#fff0cd']}),
      bot('mechkit', 3, {label:'Crab', scale:1.12, x:.4, y:-.1, g:{elev:.05}, p:{turn:.6, legLen:1.15, shadow:.7}, pal:['#b5402a','#ecdcb8','#f0b03a','#2b2428','#fff0b8','#8d8580']}),
      top('particles', {label:'Grit', preset:5, blend:2, opacity:.35, bg:{mode:2}, p:{driftX:3, fallY:0, colourBy:0, density:18}, pal:['#ffd79a','#fff0cd']}),
      top('fxPigment', {label:'Brush', p:{size:.022, protect:.85, amount:.75}})]},
    // samurai armour against a diving-bell suit, in four printing inks
    {name:'Red sun duel', aspect:1.7778, layers:[
      top('gradField', {label:'Paper', preset:0, g:{loop:8, grain:.04}, p:{flow:0}, pal:['#f3e6cb','#f3e6cb']}),
      top('shape', {label:'Red sun', preset:0, bg:{mode:2}, g:{grain:0}, p:{shape:0, size:.66, repeat:0, spin:0, pulse:0, orbit:0, glow:0, outline:0, cy:.12, cx:0}, pal:['#d6301f','#d6301f']}),
      top('gradField', {label:'Ground', preset:0, g:{grain:.04}, mask:2, mPos:-.5, mSoft:0, p:{flow:0}, pal:['#d9b98a','#d9b98a']}),
      bot('mecha', 0, {label:'Ronin', scale:1.25, x:-.42, y:.0, g:{elev:.05}, p:{turn:-.75}, pal:['#1b1c26','#d6301f','#12121a','#34343f','#f3e6cb','#e6d2ab']}),
      bot('mechkit', 2, {label:'Diver', scale:1.25, x:.44, y:.0, g:{elev:.05}, p:{turn:.85, armR:3, armL:1, shoulder:1.4, aim:.8, shadow:.45, beats:4}, pal:['#e9dcc0','#1f4e5a','#d6301f','#1b1c26','#d6301f','#8b8577']}),
      top('particles', {label:'Falling ash', preset:2, bg:{mode:2}, p:{density:9, sizeMin:.004, sizeMax:.012, glow:0, colourBy:0, driftX:1}, pal:['#1b1c26','#d6301f']}),
      top('fxPoster', {label:'Screenprint', p:{mode:1, levels:9, mix:.5}})]},
    // one kit drawn three ways on drafting paper
    {name:'Turnaround sheet', aspect:1.7778, layers:[
      top('gradField', {label:'Cobalt', preset:0, g:{loop:8, grain:0}, p:{flow:0}, pal:['#123a9c','#0e2f86']}),
      ...[['Front', -.63, 0], ['Side', .02, 1.571], ['Back', .63, 3.1416]].map(([label, x, turn]) => bot('mechkit', 0, {label, x, y:.06, scale:1.14, g:{elev:.02, light:.5}, p:{turn, walkCycles:0, look:0, lean:0, aim:.45, armR:3, shoulder:1.3, wear:0, paint:0, shadow:0, kit:33}, pal:['#1c4ab4','#2a5cc8','#3d74dd','#123a9c','#eaf4ff','#2f63cf']})),
      top('fxEdge', {label:'Drawn lines', p:{mode:0, width:1.1, threshold:.07, softness:.1}, pal:['#eaf4ff','#eaf4ff']}),
      top('lines', {label:'Grid', preset:0, blend:2, opacity:.35, p:{mode:1, angle:0, spacing:.1, duty:.03, scroll:0, inkPos:0, paperPos:.5}, pal:['#9cc4ff','#000000'], g:{grain:0}}),
      top('registration', {label:'Sheet marks', bg:{mode:2}, g:{grain:0}, p:{rail:0, trace:0, target:.06, ticks:48, swatches:4}, pal:['#eaf4ff','#9cc4ff','#ffd23f']})]},
    // the lid of a model kit
    {name:'Kit box art', aspect:.8, layers:[
      top('shape', {label:'Burst', preset:0, bg:{mode:0, c0:'#ffd23f', c1:'#ff8a2a'}, g:{loop:8, grain:0}, p:{shape:3, sides:12, size:1.5, inner:.3, repeat:0, cy:.1, spin:0, ringSpin:0, pulse:0, orbit:0, outline:0, round:0, colStep:0}, pal:['#ff5a2a','#ff5a2a']}),
      bot('mechkit', 5, {label:'Wingman', scale:.8, x:-.52, y:.3, p:{turn:.5, shadow:0}, pal:['#d8452a','#a83420','#ffd23f','#5a1d1a','#ffe9a8','#b3543a']}),
      bot('mechkit', 1, {label:'Hero', scale:1.2, x:.14, y:-.03, g:{elev:-.02}, p:{turn:-.55, aim:.9, shadow:0, back:1}}),
      top('gradField', {label:'Title bar', preset:0, g:{grain:0}, mask:5, mPos:-.82, mX:0, mW:2, mSize:.36, mSoft:0, p:{flow:0}, pal:['#16183a','#16183a']}),
      top('textReveal', {label:'Title', y:-.8, bg:{mode:2}, g:{grain:0}, txt:{str:'MECH KIT', font:'Anton', track:.03}, p:{tsize:.95, mode:6, hold:.7, stagger:.3, glow:0, colorStep:0}, pal:['#ffffff','#ffffff']}),
      top('texture', {label:'Print dots', preset:4, blend:4, opacity:.55})]},
    // four pilots, four cards
    {name:'Squad cards', aspect:1, layers:[
      top('gradField', {label:'Gutter', preset:0, g:{loop:8, grain:0}, p:{flow:0}, pal:['#14121c','#14121c']}),
      ...[['Racer', 'mechkit', 1, .61, -1, 1, {turn:-.5}, '#ff5a8a', '#ff8fae'], ['Fox', 'mecha', 1, .6, 1, 1, {turn:.45}, '#25c7b7', '#7fe6d4'],
        ['Beetle', 'mechkit', 2, .72, -1, -1, {turn:.5}, '#3b56ff', '#7f97ff'], ['Thunder', 'mecha', 2, .64, 1, -1, {turn:-.35}, '#ffb92e', '#ffdb7a']].map(([label, vis, preset, scale, sx, sy, p, c0, c1], i) =>
        ({...bot(vis, preset, {label, x:sx*.49, y:sy*.49 - .03, scale, off:i/4, p, mask:5, mX:sx*.49, mPos:sy*.49, mW:.94, mSize:.94, mSoft:0}), bg:{mode:0, c0, c1}})),
      top('texture', {label:'Print dots', preset:4, blend:4, opacity:.5})]},
    // a scrap walker and a masked one on a wet street
    {name:'Neon patrol', aspect:.8, layers:[
      top('drownedKeep', {label:'Tower blocks', preset:2, mo:0, g:{loop:8, grain:0}, p:{style:1, towers:18, rows:4, height:1.25, spire:0, shore:-.42, gate:0, windows:1, lit:.7, water:1, flock:0, mist:.6}, pal:['#090a1f','#1b1450','#5a1f8c','#ff2e88','#38f0ff']}),
      top('textNeon', {label:'Sign', preset:0, bg:{mode:2}, y:.8, scale:.62, txt:{str:'PATROL'}, p:{tsize:1, reflect:0, glow:1, flicker:.15, broken:0, plate:0, double:0, tube:.055}, pal:['#ff2e88','#ff8ac0']}),
      bot('mechkit', 5, {label:'Scrap walker', scale:.86, x:.36, y:-.1, g:{elev:.04}, p:{turn:.6, shadow:.8, walkCycles:2, limb:.9, hullW:1.2, armLen:1.2}, pal:['#4a5bd0','#ff2e88','#38f0ff','#2c2f6b','#f4ffb8','#9aa6ee']}),
      bot('mecha', 1, {label:'Masked walker', scale:1, x:-.42, y:-.12, g:{elev:.04}, p:{turn:-.4}, pal:['#e9ecff','#ff2e88','#100c24','#5a2dff','#38f0ff','#b9c4ff']}),
      top('particles', {label:'Rain', preset:3, blend:2, opacity:.3, bg:{mode:2}, p:{mode:3, fallY:-4, density:14, layers:2, fill:.4, streak:1, sizeMin:.001, sizeMax:.003, life:0, glow:.1, colourBy:2, sway:0}}),
      top('fxRgb', {label:'Fringe', preset:0, opacity:.35}),
      top('texture', {label:'Tube screen', preset:2, blend:4, opacity:.35})]},
  ];
};
