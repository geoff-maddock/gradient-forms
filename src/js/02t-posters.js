/* Poster art: the pictures and lettering on the hoardings of Neon crossing and Hoarding (02u-crossing.js), after the crowded city
   collages of Zabiwa: flat science-fiction anime people, visitors and machines, and signs in Japanese, Korean and Chinese about
   cities, machines and the politics of the galaxy. None of it copies his characters. The pictures themselves are paths in
   02t1-poster-art.js; here they get a ground, colours and words from a number, the "cast", so a new number is a new set.

   One picture holds a colour in each corner of the red, green and blue cube: black, white and six inks,
     r red · g lime · b violet · m (red + blue) magenta · y (red + green) amber · l (green + blue) lavender
   and the shader puts the palette's own colours there (POSTER_LIB). That way posters follow the palette without being drawn again.
   Outside a cut-out the picture is clear black, which leaves no fringe round its black outline.

   Every poster has a second state (eyes shut) the shader can flick to. A poster is drawn on a 100 x 125 sheet, y down. */
const POSTER_KINDS = 24, POSTER_PX = 4096, POSTER_TALL = 4800;
// where each picture is on the sheet, on a grid of 4096 x 4800: [x, y, width, height]. A second state is a smaller copy: it is only seen for a blink
const POSTER_AT = {
  poster: (k, shut) => !shut ? [k % 8*512, (k >> 3)*640, 512, 640] : k < 16 ? [k*256, 4480, 256, 320] : [3072 + k % 4*256, 3840 + (k - 16 >> 2)*320, 256, 320],
  cut: (k, shut) => shut ? [512 + k*512, 3840, 512, 640] : k ? [(k - 1)*1024, 1920, 1024, 1280] : [0, 3840, 512, 640],
  sign: k => [k*512, 3200, 512, 640]
};
// [picture, name, the ink there is most of, grounds that suit it, where words can go]. Eight people, eight visitors and machines, eight more people
const POSTER_LIST = [
  ['visor', 'Visor', 'r', 'sun split bars', 'side'], ['close', 'One eye', 'b', 'plain dots', 'foot'], ['full', 'Standing', 'g', 'frames rays bars', 'side'], ['mask', 'Breathing mask', 'b', 'sun dots rings', 'side'],
  ['halo', 'Halo', 'r', 'rays rings split', 'foot'], ['android', 'Android', 'l', 'dots split sun', 'foot'], ['echo', 'Echo', 'g', 'plain split dots', 'foot'], ['back', 'From behind', 'k', 'sun dots rings', 'foot'],
  ['envoy', 'Envoy', 'g', 'sun rings dots', 'side'], ['elder', 'Elder', 'm', 'rays split rings', 'foot'], ['shell', 'Shell', 'l', 'split bars dots', 'side'], ['doll', 'Doll', 'w', 'sun dots frames', 'side'],
  ['drone', 'Watching machine', 'b', 'rays rings dots', 'foot'], ['saucer', 'Saucer', 'g', 'plain dots grid', 'side'], ['twins', 'Two delegates', 'y', 'split sun rings', 'foot'], ['idol', 'Idol', 'y', 'rays frames rings', 'foot'],
  ['scan', 'Profile', 'w', 'sun bars split', 'side'], ['eyes', 'Both eyes', 'b', 'plain', 'both'], ['fall', 'Falling', 'm', 'frames grid rays', 'side'], ['helm', 'Bubble helmet', 'b', 'grid sun rings', 'foot'],
  ['pair', 'Pair', 'r', 'split dots sun', 'foot'], ['crown', 'Spiked crown', 'b', 'rays dots rings', 'foot'], ['gun', 'Pointing', 'l', 'frames split bars', 'foot'], ['reach', 'Reaching', 'g', 'rings rays grid', 'foot']
];
const POSTER_NAMES = POSTER_LIST.map(a => a[1]), POSTER_CUTS = ['Envoy', 'Idol', 'From behind', 'Halo', 'Standing figure'];
// what the signs say: names for signs, then slogans for posters. The comments are the same in English
const POSTER_WORDS = {
  ja: [['星間連邦', '銀河議会', '電脳都市', '軌道選挙', '異星大使館', '宇宙難民', '記憶売買', '人造人間', '義体改造', '深宇宙通信'],      // interstellar federation, galactic parliament, cyber city, orbital election, alien embassy, space refugees, memory trade, android, body refits, deep space signals
    ['宇宙人に投票権を', '地球は誰のものか', '人類は独りではない', '記憶を売るな', '機械にも魂を', '空を見ろ']],                              // votes for aliens, whose Earth is it, humanity is not alone, don't sell your memories, souls for machines too, look at the sky
  ko: [['은하연방', '궤도의회', '사이버시티', '외계대사관', '우주난민', '기억거래소', '인조인간', '은하대선', '전자두뇌', '심우주통신'],      // galactic federation, orbital parliament, cyber city, alien embassy, space refugees, memory exchange, android, galactic election, electronic brain, deep space signals
    ['외계인에게 투표권을', '지구는 누구의 것인가', '우리는 혼자가 아니다', '기억을 팔지 마라', '기계에게 자유를', '신호를 믿어라']],          // votes for aliens, whose Earth is it, we are not alone, don't sell your memories, freedom for machines, trust the signal
  zh: [['星际联邦', '轨道议会', '赛博都市', '外星使馆', '银河大选', '记忆交易', '仿生人', '义体改造', '深空信号', '星际难民'],              // interstellar federation, orbital parliament, cyber city, alien embassy, galactic election, memory trade, android, body refits, deep space signal, interstellar refugees
    ['外星人也要投票', '地球属于谁', '人类并不孤单', '别出卖记忆', '机器也有灵魂', '他们已经来了']]                                        // aliens want to vote too, whose Earth is it, humanity is not alone, don't sell your memories, machines have souls too, they are already here
};
const posterInk = (k, t = 0) => {   // an ink by letter, t of the way to white (or, under 0, to black)
  const c = {k:[0,0,0], w:[1,1,1], r:[1,0,0], g:[0,1,0], b:[0,0,1], m:[1,0,1], y:[1,1,0], l:[0,1,1]}[k];
  return 'rgb(' + c.map(v => Math.round(255*(t < 0 ? v*(1 + t) : v + (1 - v)*t))).join() + ')';
};
function posterPen(c, seed){
  let n = seed*7919 + 17; const rnd = () => { n = (n*1103515245 + 12345) % 2147483648; return (n >> 8)/8388608; };   // the same poster for the same number
  for(let i = 0; i < 4; i++) rnd();
  const P = {c, rnd, pick: a => a[Math.floor(rnd()*a.length)], span: (a, b) => a + rnd()*(b - a),
    fill(d, ink){ c.fillStyle = posterInk(ink); c.fill(d instanceof Path2D ? d : new Path2D(d)); }, box(x, y, w, h, ink){ c.fillStyle = posterInk(ink); c.fillRect(x, y, w, h); },
    disc(x, y, r, ink, hole = 0){ const d = new Path2D(); d.arc(x, y, r, 0, 7); if(hole){ d.moveTo(x + hole, y); d.arc(x, y, hole, 0, 7, true); } P.fill(d, ink); },
    at(x, y, turn, sx, f, sy = Math.abs(sx)){ c.save(); c.translate(x, y); c.rotate(turn); c.scale(sx, sy); f(); c.restore(); }};
  return P;
}
// behind the pictures: flat, cut with a ruler or a compass. a: the sheet, b: what is printed on it
const POSTER_GROUNDS = {
  plain(P, a){ P.box(0, 0, 100, 125, a); },
  sun(P, a, b){ P.box(0, 0, 100, 125, a); const x = P.span(42, 60), y = P.span(42, 54), r = P.span(32, 42); P.disc(x, y, r, b); for(let i = 0; i < 9; i++) P.box(0, y + 5 + i*4, 100, .5 + i*.42, a); },
  rays(P, a, b){ P.box(0, 0, 100, 125, a); const x = 50, y = P.span(45, 60), n = P.pick([18, 24, 30]); for(let i = 0; i < n; i++){ const t = i/n*6.2832, u = t + 3.1416/n; P.fill(`M${x} ${y}L${x + 160*Math.cos(t)} ${y + 160*Math.sin(t)} ${x + 160*Math.cos(u)} ${y + 160*Math.sin(u)}Z`, b); } },
  rings(P, a, b){ P.box(0, 0, 100, 125, a); const x = P.span(40, 60), y = P.span(42, 56); for(let i = 7; i > 0; i--) P.disc(x, y, i*11, b, i*11 - (i % 3 ? 1.2 : 5.5)); },
  frames(P, a, b){ P.box(0, 0, 100, 125, a); P.at(50, 66, P.span(-.2, .2), 1, () => { for(let i = 0; i < 7; i++){ const s = 118 - i*17; P.box(-s/2, -s*.62, s, s*1.24, i % 2 ? a : b); } }); },
  dots(P, a, b){ P.box(0, 0, 100, 125, a); const s = 2.6, up = P.rnd() < .5; P.c.fillStyle = posterInk(b); P.c.beginPath(); for(let j = 0; j < 56; j++) for(let i = 0; i < 40; i++){ const x = (i + j % 2/2)*s, y = j*s*.87, v = (up ? 1 - y/125 : y/125)*1.25 - .25; if(v > .02){ const r = s*.62*Math.sqrt(Math.min(1, v)); P.c.moveTo(x + r, y); P.c.arc(x, y, r, 0, 7); } } P.c.fill(); },
  split(P, a, b){ P.box(0, 0, 100, 125, a); const x = P.span(30, 62), k = P.span(-34, 34); P.fill(`M${x + k} 0H100V125H${x - k}Z`, b); },
  bars(P, a, b){ P.box(0, 0, 100, 125, a); const x = P.pick([0, 70]); P.box(x, 0, 30, 125, b); for(let i = 0; i < 5; i++) P.box(x ? x - 4 - i*4.6 : 32 + i*4.6, 0, 2.4 - i*.45, 125, b); },
  grid(P, a, b){ P.box(0, 0, 100, 125, a); for(let i = -14; i < 15; i++) P.fill(`M${50 + i*4 - .2} 78h.4L${50 + i*26 + .9} 126h-1.8Z`, b); for(let i = 0; i < 9; i++) P.box(0, 78 + i*i*.8, 100, .25 + i*.09, b); P.disc(50, 40, 26, b, 24.6); }
};
// a picture, with its coloured inks swapped for others by turn (0 to 3). Paths are kept: they are long
const posterPaths = new Map(), POSTER_TURN = ['r', 'y', 'g', 'm'];
const posterSwap = (ink, turn) => { const i = POSTER_TURN.indexOf(ink); return i < 0 ? ink : POSTER_TURN[(i + turn) % 4]; };
function posterPicture(c, name, shut, turn = 0){
  c.save(); c.scale(100/1024, 100/1024); const art = POSTER_ART[name];
  for(const part of shut && art.s ? ['d', 's'] : ['d']) for(const [ink, d] of Object.entries(art[part])){ const key = name + part + ink; if(!posterPaths.has(key)) posterPaths.set(key, new Path2D(d)); c.fillStyle = posterInk(posterSwap(ink, turn)); c.fill(posterPaths.get(key), 'evenodd'); }
  c.restore();
}
// words from x, y (the middle of the first character's place), down or across, inside a length. s: how big a character may be
function posterWords(P, text, x, y, s, length, ink, down){
  const glyphs = Object.values(POSTER_GLYPHS), set = glyphs.find(g => [...text].every(ch => ch === ' ' || g[ch])) || {}, chars = [...text], units = chars.reduce((n, ch) => n + (ch === ' ' ? .4 : 1), 0), step = Math.min(s*1.04, length/units); let at = 0;
  for(const ch of chars){ if(ch === ' '){ at += step*.4; continue; } const a = at + step/2; at += step; P.at(down ? x : x + a, down ? y + a : y, 0, Math.min(s, step)/200, () => P.fill(set[ch], ink)); }
  return at;
}
const posterLines = kind => Object.values(POSTER_WORDS).flatMap(a => a[kind]);
// one poster, 0 to POSTER_KINDS - 1, on a 100 x 125 sheet
function drawPoster(c, kind, cast, shut){
  const P = posterPen(c, cast*131 + kind*17 + 3), [name, , main, grounds, place] = POSTER_LIST[kind], turn = Math.floor(P.rnd()*4), own = posterSwap(main, turn), ground = P.pick(grounds.split(' ')), inks = ['r', 'g', 'y', 'm', 'l', 'w', 'b'].filter(k => k !== own && !(k === 'w' && (own === 'l' || ground === 'rays' || ground === 'sun'))), a = P.pick(inks), b = P.pick(inks.filter(k => k !== a).concat('k'));
  POSTER_GROUNDS[ground](P, a, b);   // rays and suns are never on white: with red they would be the rising sun flag
  posterPicture(c, name, shut, turn);
  // the words: a strip down one side, or a line along the foot
  const text = P.pick(posterLines(1)), right = P.rnd() < .5, hot = P.pick(['r', 'g', 'y', 'm', 'w'].filter(k => k !== a)), small = P.pick(posterLines(0));
  if(place === 'side'){ const x = right ? 83 : 0; P.box(x, 0, 17, 125, 'k'); posterWords(P, text, x + 8.5, 6, 12.6, 100, hot, true); P.box(x + 3, 110, 11, .8, hot); bars(x + 3, 113, 11, 7); }
  else if(place === 'foot'){ P.box(0, 104, 100, 21, 'k'); posterWords(P, text, 5, 113, 14, 74, hot, false); P.box(5, 121.4, 72, .6, hot); bars(83, 107, 12, 14); }
  else { posterWords(P, text, 5, 15, 17, 90, 'w', false); posterWords(P, small, 5, 109, 21, 90, 'w', false); }
  function bars(x, y, w, h){ const Q = posterPen(c, cast*31 + kind*7); let at = 0; while(at < w - .5){ const k = Math.min(w - at, Q.pick([.4, .7, 1.2])); P.box(x + at, y, k, h, hot); at += k + Q.pick([.5, .8]); } }
}
function drawPosterCut(c, kind, cast, shut){ posterPicture(c, 'cut' + kind, shut, Math.floor(posterPen(c, cast*77 + kind*13 + 5).rnd()*4)); }
// signs: four tall ones in each of the first cells and five wide ones in each of the rest. Every other tall one is bare letters on black, for walls
function drawPosterSigns(c, cell, cast){
  const P = posterPen(c, cast*57 + cell*29 + 11), words = posterLines(0), inks = ['r', 'g', 'y', 'm', 'w', 'l'], from = Math.floor(posterPen(c, cast).rnd()*words.length), word = i => words[(from + i*11) % words.length];   // 11 steps through all 30 before one comes round again
  const board = (x, y, w, h, i, bare) => {
    const down = h > w, a = P.pick(inks), way = bare ? 0 : P.pick([0, 1, 1, 2]), sheet = way === 1 ? a : way === 2 ? 'w' : 'k', ink = way === 1 ? 'k' : way === 2 ? P.pick(['k', 'r', 'b', 'm']) : a, text = word(i), long = down ? h : w, n = [...text].length, s = Math.min((down ? w : h)*.8, (long*.92)/n), len = n*Math.min(s*1.04, long*.92/n) ;
    P.box(x, y, w, h, sheet); if(!bare){ P.box(x + 1, y + 1, w - 2, .7, ink); P.box(x + 1, y + h - 1.7, w - 2, .7, ink); }
    const step = long*.92/n, gap = Math.min(step, s*1.3); c.save(); down ? c.translate(x + w/2, y + long/2 - gap*n/2) : c.translate(x + long/2 - gap*n/2, y + h/2); let at = gap/2; for(const ch of text){ const g = Object.values(POSTER_GLYPHS).find(o => [...text].every(q => o[q])); P.at(down ? 0 : at, down ? at : 0, 0, s/200, () => P.fill(g[ch], ink)); at += gap; } c.restore();
  };
  if(cell < 4) for(let i = 0; i < 4; i++) board(i*25, 0, 25, 125, cell*4 + i, i % 2 === 0); else for(let i = 0; i < 5; i++) board(0, i*25, 100, 25, 16 + (cell - 4)*5 + i, false);
}
function posterSheet(cast, size = POSTER_PX){
  const cv = document.createElement('canvas'); cv.width = size; cv.height = Math.round(size*POSTER_TALL/POSTER_PX); const c = cv.getContext('2d'), k = size/POSTER_PX;
  const put = ([x, y, w, h], f) => { c.save(); c.beginPath(); c.rect(x*k, y*k, w*k, h*k); c.clip(); c.translate(x*k, y*k); c.scale(w*k/100, h*k/125); f(); c.restore(); };
  for(const shut of [false, true]){ for(let i = 0; i < POSTER_KINDS; i++) put(POSTER_AT.poster(i, shut), () => drawPoster(c, i, cast, shut)); for(let i = 0; i < POSTER_CUTS.length; i++) put(POSTER_AT.cut(i, shut), () => drawPosterCut(c, i, cast, shut)); }
  for(let i = 0; i < 8; i++) put(POSTER_AT.sign(i), () => drawPosterSigns(c, i, cast)); return cv;
}
