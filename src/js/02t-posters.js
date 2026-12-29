/* Poster art: the pictures and lettering on the hoardings of Neon crossing and Hoarding (02u-crossing.js), after the crowded city
   collages of Zabiwa: flat science-fiction anime people, visitors and machines, and signs in Japanese, Korean and Chinese about
   cities, machines and the politics of the galaxy; and two more banks, advertisements and gonzo monsters, that can be mixed with them or crossed. None of it copies his characters. The pictures themselves are paths in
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
// the other two banks fill the same places: people first, then things or creatures, then the people again, closer. Last: [size, right, down, mirrored], in parts of the sheet
const POSTER_ADS = [
  ['drink', 'Cold drink', 'g', 'burst stripes check', 'top', [1.38, .0, .1]], ['noodle', 'Noodles', 'r', 'burst dots stripes', 'top', [1, 0, .1]], ['shades', 'Shades', 'm', 'split check sun', 'foot'], ['sing', 'Singer', 'm', 'burst sun bulbs', 'foot'],
  ['phones', 'Headphones', 'l', 'rings stripes dots', 'foot'], ['gum', 'Bubblegum', 'l', 'split check sun', 'column'], ['lolly', 'Lollipop', 'y', 'dots sun stripes', 'column'], ['hold', 'Try this', 'm', 'stripes burst check', 'top', [1, 0, .08]],
  ['can', 'Can', 'r', 'burst stripes splash', 'foot', [.86, 0, -.07]], ['cup', 'Cup', 'm', 'sun burst check', 'foot', [.84, 0, -.07]], ['burger', 'Burger', 'y', 'burst bulbs dots', 'top', [.92, 0, .06]], ['cone', 'Ice cream', 'm', 'splash dots stripes', 'column', [.9, -.08, 0]],
  ['scent', 'Perfume', 'l', 'sun rings split', 'foot', [.88, 0, -.07]], ['cat', 'Lucky cat', 'l', 'burst bulbs check', 'foot', [.88, 0, -.07]], ['pills', 'Capsules', 'r', 'check stripes splash', 'foot', [.9, 0, -.07]], ['lipstick', 'Lipstick', 'r', 'splash split sun', 'column', [.88, -.08, 0]],
  ['gum', 'Bubblegum, closer', 'l', 'burst splash', 'foot', [1.5, -.12, .2, 1]], ['shades', 'Shades, closer', 'm', 'stripes splash', 'top', [1.35, .06, .12, 1]], ['noodle', 'Noodles, closer', 'r', 'sun check', 'foot', [1.45, 0, .12, 1]], ['sing', 'Singer, closer', 'm', 'splash dots', 'column', [1.4, -.04, .12, 1]],
  ['star', 'On stage', 'm', 'bulbs sun rings', 'column', [1.7, -.05, .3]], ['hold', 'Try this, closer', 'm', 'check dots', 'foot', [1.45, 0, .02, 1]], ['capback', 'Walking off', 'g', 'stripes burst', 'top', [1.15, 0, .02]], ['lolly', 'Lollipop, closer', 'y', 'split burst', 'top', [1.35, -.1, .16, 1]]
];
const POSTER_GONZO = [
  ['swallow', 'Swallowed', 'r', 'swirl warp eyes', 'foot'], ['oni', 'Horned', 'g', 'smoke ooze swirl', 'side', [1.5, .04, .08]], ['stare', 'Eye for a head', 'w', 'warp swirl jaws', 'foot'], ['third', 'Six eyes', 'r', 'warp plain smoke', 'side'],
  ['tentacle', 'Tentacles', 'm', 'swirl ooze eyes', 'foot'], ['fish', 'Fish in a coat', 'r', 'smoke warp dots', 'foot'], ['bloom', 'Flower with teeth', 'y', 'ooze swirl plain', 'foot'], ['screen', 'Watched by television', 'y', 'warp smoke eyes', 'foot'],
  ['fuzz', 'Fur', 'g', 'jaws swirl ooze', 'foot', [.98, 0, -.06]], ['lion', 'Demon lion', 'r', 'smoke warp rays', 'foot', [1, 0, -.05]], ['lens', 'Camera eyes', 'm', 'ooze eyes warp', 'side', [.94, 0, 0]], ['grin', 'Grin', 'k', 'swirl eyes smoke', 'foot', [1, 0, -.05]],
  ['bones', 'Bones', 'r', 'ooze smoke swirl', 'side'], ['grab', 'Hands', 'w', 'swirl plain warp', 'none'], ['biter', 'Lunch bites back', 'y', 'jaws ooze swirl', 'side', [.94, 0, 0]], ['tvman', 'Television, standing', 'y', 'warp swirl smoke', 'side', [1.05, 0, -.02]],
  ['bloom', 'Flower, closer', 'y', 'jaws eyes', 'none', [1.7, -.03, .28, 1]], ['swallow', 'Swallowed, closer', 'r', 'ooze smoke', 'side', [1.35, 0, .12, 1]], ['stare', 'Eye, closer', 'w', 'eyes smoke', 'none', [1.7, -.05, .28]], ['tentacle', 'Tentacles, closer', 'm', 'warp smoke', 'side', [1.7, 0, .1, 1]],
  ['fuzz', 'Fur, closer', 'g', 'plain', 'none', [1.75, 0, .02]], ['oni', 'Horned, closer', 'g', 'eyes swirl', 'foot', [2, .06, .22, 1]], ['screen', 'Television, closer', 'y', 'ooze swirl', 'side', [1.45, 0, .14, 1]], ['lion', 'Demon lion, closer', 'r', 'plain ooze', 'none', [1.65, .05, -.02, 1]]
];
const POSTER_BANKS = [['Cyberpunk', POSTER_LIST, ['cut0', 'cut1', 'cut2', 'cut3', 'cut4']], ['Advertising', POSTER_ADS, ['cat', 'can', 'capback', 'drink', 'star']], ['Gonzo bizarro', POSTER_GONZO, ['lion', 'fuzz', 'tentback', 'oni', 'tvman']]];   // name, posters, cut-outs
const POSTER_THINGS = [['visor', 'drone', 'shell'], ['can', 'cup', 'burger', 'cone', 'cat', 'pills', 'lipstick'], ['fuzz', 'lens', 'biter', 'bones', 'lion']];   // what a cross pastes over the picture
// which bank a place gets. w: how much of each. Places are taken in a scattered order, so a half is a half in every row
const posterBank = (k, cast, w) => { const all = w[0] + w[1] + w[2]; if(!(all > 0)) return 0; const t = ((k*7 + cast*5) % 24 + .5)/24*all; return t < w[0] ? 0 : t < w[0] + w[1] ? 1 : 2; };
const POSTER_PLAIN = {w:[1, 0, 0], cross:0, crew:0};
const POSTER_NAMES = POSTER_LIST.map(a => a[1]), POSTER_CUTS = ['Envoy', 'Idol', 'From behind', 'Halo', 'Standing figure'];
// what the signs say, for each language: names for signs, then slogans for posters; the same for the advertising bank and for the gonzo bank; last, badges for advertisements. The comments are the same in English
const POSTER_WORDS = {
  ja: [['星間連邦', '銀河議会', '電脳都市', '軌道選挙', '異星大使館', '宇宙難民', '記憶売買', '人造人間', '義体改造', '深宇宙通信'],      // interstellar federation, galactic parliament, cyber city, orbital election, alien embassy, space refugees, memory trade, android, body refits, deep space signals
    ['宇宙人に投票権を', '地球は誰のものか', '人類は独りではない', '記憶を売るな', '機械にも魂を', '空を見ろ'],
    ['無重力牛乳', '電気ラーメン', '夢の缶詰', '一秒睡眠', '永久口紅', '月面喫茶', '自動笑顔', '大安売り', '炭酸宇宙', '新製品'],              // zero-gravity milk, electric ramen, canned dreams, one-second sleep, everlasting lipstick, moon cafe, automatic smile, big sale, fizzy space, new product
    ['飲めば未来が見える', '眠りはもう古い', '笑顔を買おう', '今すぐ買え', '月まで三分', '幸せは別売り'],                                    // drink it and see the future, sleep is out of date, buy a smile, buy now, three minutes to the moon, happiness sold separately
    ['目玉商店', '歯の博物館', '逆さ銀行', '影の修理', '猫の裁判所', '舌の学校', '怪獣保険', '耳の郵便局', '幽霊歯科', '毛玉帝国'],          // eyeball shop, museum of teeth, upside-down bank, shadow repairs, court of cats, school for tongues, monster insurance, post office for ears, ghost dentist, furball empire
    ['顔を返してくれ', '月は食べられる', '歯が多すぎる', '壁が見ている', '私は魚ではない', '電話に出るな'],                                  // give me back my face, the moon is edible, too many teeth, the wall is watching, I am not a fish, don't answer the phone
    ['新発売', '半額', '限定', '¥480']],                                                                                                    // new, half price, limited; then the slogans of the first bank:                             // votes for aliens, whose Earth is it, humanity is not alone, don't sell your memories, souls for machines too, look at the sky
  ko: [['은하연방', '궤도의회', '사이버시티', '외계대사관', '우주난민', '기억거래소', '인조인간', '은하대선', '전자두뇌', '심우주통신'],      // galactic federation, orbital parliament, cyber city, alien embassy, space refugees, memory exchange, android, galactic election, electronic brain, deep space signals
    ['외계인에게 투표권을', '지구는 누구의 것인가', '우리는 혼자가 아니다', '기억을 팔지 마라', '기계에게 자유를', '신호를 믿어라'],
    ['무중력우유', '전기라면', '꿈통조림', '일초수면', '달카페', '자동미소', '우주탄산', '특가세일', '인공행복', '신상품'],                  // zero-gravity milk, electric ramen, canned dreams, one-second sleep, moon cafe, automatic smile, space soda, special-price sale, artificial happiness, new product
    ['마시면 미래가 보인다', '잠은 이제 그만', '행복은 별도 판매', '지금 당장 사라', '달까지 삼 분', '맛있는 전기'],                          // drink it and see the future, enough of sleep, happiness sold separately, buy right now, three minutes to the moon, delicious electricity
    ['눈알가게', '이빨박물관', '그림자수리', '고양이법원', '괴물보험', '거꾸로은행', '유령치과', '혓바닥학교', '문어미용실', '털뭉치제국'],  // eyeball shop, museum of teeth, shadow repairs, court of cats, monster insurance, upside-down bank, ghost dentist, school for tongues, octopus hair salon, furball empire
    ['내 얼굴을 돌려줘', '달은 먹을 수 있다', '이빨이 너무 많다', '벽이 보고 있다', '나는 물고기가 아니다', '전화를 받지 마라'],              // give me back my face, the moon is edible, too many teeth, the wall is watching, I am not a fish, don't answer the phone
    ['신제품', '반값', '한정판', '₩4800']],                                                                                                 // new, half price, limited edition; then the slogans of the first bank:         // votes for aliens, whose Earth is it, we are not alone, don't sell your memories, freedom for machines, trust the signal
  zh: [['星际联邦', '轨道议会', '赛博都市', '外星使馆', '银河大选', '记忆交易', '仿生人', '义体改造', '深空信号', '星际难民'],              // interstellar federation, orbital parliament, cyber city, alien embassy, galactic election, memory trade, android, body refits, deep space signal, interstellar refugees
    ['外星人也要投票', '地球属于谁', '人类并不孤单', '别出卖记忆', '机器也有灵魂', '他们已经来了'],
    ['零重力牛奶', '电子拉面', '罐装美梦', '睡眠胶囊', '永恒口红', '月球咖啡', '自动微笑', '宇宙汽水', '人造快乐', '新品上市'],              // zero-gravity milk, electronic ramen, canned dreams, sleep capsules, everlasting lipstick, moon coffee, automatic smile, space soda, artificial joy, new on the market
    ['喝了就能看见未来', '睡觉已经过时', '快乐另售', '马上就买', '三分钟到月球', '好喝的电'],                                                // drink it and see the future, sleep is out of date, happiness sold separately, buy right away, three minutes to the moon, tasty electricity
    ['眼球商店', '牙齿博物馆', '影子修理', '猫咪法院', '怪兽保险', '倒立银行', '幽灵牙医', '舌头学校', '章鱼理发店', '毛球帝国'],            // eyeball shop, museum of teeth, shadow repairs, court of cats, monster insurance, upside-down bank, ghost dentist, school for tongues, octopus barber, furball empire
    ['把脸还给我', '月亮可以吃', '牙齿太多了', '墙在看着你', '我不是鱼', '别接电话'],                                                        // give me back my face, the moon is edible, too many teeth, the wall is watching you, I am not a fish, don't answer the phone
    ['新品', '半价', '限量', '¥88']]                                                                                                        // new, half price, limited; then the slogans of the first bank:                                       // aliens want to vote too, whose Earth is it, humanity is not alone, don't sell your memories, machines have souls too, they are already here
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
  grid(P, a, b){ P.box(0, 0, 100, 125, a); for(let i = -14; i < 15; i++) P.fill(`M${50 + i*4 - .2} 78h.4L${50 + i*26 + .9} 126h-1.8Z`, b); for(let i = 0; i < 9; i++) P.box(0, 78 + i*i*.8, 100, .25 + i*.09, b); P.disc(50, 40, 26, b, 24.6); },
  // for advertisements
  burst(P, a, b){ P.box(0, 0, 100, 125, a); const x = 50, y = P.span(50, 62), n = P.pick([14, 18, 22]), star = (R, r, ink) => { let d = ''; for(let i = 0; i < n*2; i++){ const t = i/n*Math.PI + .1, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (x + q*Math.cos(t)) + ' ' + (y + q*Math.sin(t)); } P.fill(d + 'Z', ink); }; star(76, 50, b); star(64, 42, 'k'); star(61, 40, a); star(46, 31, b); },
  stripes(P, a, b){ P.box(0, 0, 100, 125, a); const w = P.pick([7, 10, 14]), k = P.pick([-60, 60]); for(let x = -140; x < 260; x += w*2) P.fill(`M${x} 0h${w}l${k} 125h${-w}Z`, b); },
  check(P, a, b){ P.box(0, 0, 100, 125, a); const s = P.pick([10, 12.5]); for(let j = 0; j*s < 125; j++) for(let i = j % 2; i*s < 100; i += 2) P.box(i*s, j*s, s, s, b); P.disc(50, 58, 43, 'k'); P.disc(50, 58, 41.5, a); },
  bulbs(P, a, b){ P.box(0, 0, 100, 125, 'k'); P.box(6, 6, 88, 113, a); P.box(10, 10, 80, 105, b); P.box(11.5, 11.5, 77, 102, a); for(let i = 0; i < 17; i++) for(const y of [3, 122]) P.disc(3 + i*5.875, y, 1.7, i % 3 ? 'y' : 'w'); for(let i = 1; i < 21; i++) for(const x of [3, 97]) P.disc(x, 3 + i*5.95, 1.7, i % 3 ? 'y' : 'w'); },
  splash(P, a, b){ P.box(0, 0, 100, 125, a); const x = 50, y = 58, n = 13; let d = ''; const at = []; for(let i = 0; i < n*2; i++){ const t = i/n*Math.PI, q = i % 2 ? P.span(28, 34) : P.span(46, 66); at.push([x + q*Math.cos(t), y + q*Math.sin(t)]); } at.forEach(([u, v], i) => { const [m, o] = at[(i + 1) % at.length]; d += (i ? 'Q' : `M${(u + at[at.length - 1][0])/2} ${(v + at[at.length - 1][1])/2}Q`) + `${u} ${v} ${(u + m)/2} ${(v + o)/2}`; }); P.fill(d + 'Z', b); for(let i = 0; i < 16; i++){ const t = P.span(0, 6.28), q = P.span(48, 74); P.disc(x + q*Math.cos(t), y + q*Math.sin(t), P.span(.8, 3.6), b); } },
  // for the gonzo bank
  swirl(P, a, b){ P.box(0, 0, 100, 125, a); const x = 50, y = P.span(46, 60), arms = P.pick([5, 7, 9]), way = P.pick([-1, 1]), turn = P.span(2.2, 3.4); for(let i = 0; i < arms; i++){ let d = ''; const line = (off, back) => { for(let j = 0; j <= 26; j++){ const q = (back ? 26 - j : j)/26, R = 100*q*q + .1, t = (i + off)/arms*6.2832 + way*turn*Math.sqrt(q)*1.6; d += (d ? 'L' : 'M') + (x + R*Math.cos(t)).toFixed(2) + ' ' + (y + R*Math.sin(t)).toFixed(2); } }; line(0, false); line(.5, true); P.fill(d + 'Z', b); } },
  ooze(P, a, b){ P.box(0, 0, 100, 125, a); const run = (ink, up, long) => { let x = -4; P.box(0, 0, 100, up, ink); while(x < 104){ const w = P.span(5, 13), h = up + P.span(4, long); P.box(x, 0, w, h, ink); P.at(x + w/2, h, 0, 1, () => P.fill(`M${-w/2} 0A${w/2} ${w/2} 0 0 0 ${w/2} 0Z`, ink)); if(P.rnd() < .3) P.disc(x + w/2, h + w*1.2, w*.32, ink); x += w + P.span(1.5, 7); } }; run('k', 24, 62); run(b, 21, 56); },
  jaws(P, a, b){ P.box(0, 0, 100, 125, a); const n = 7, w = 100/n; for(const top of [true, false]) for(let i = -1; i <= n; i++){ const x = (i + (top ? 0 : .5))*w, h = P.span(20, 34), y0 = top ? 0 : 125, k = top ? 1 : -1; P.fill(`M${x - 1} ${y0}h${w + 2}Q${x + w*.8} ${y0 + k*h*.6} ${x + w/2} ${y0 + k*(h + 3)}Q${x + w*.2} ${y0 + k*h*.6} ${x - 1} ${y0}Z`, 'k'); P.fill(`M${x + .6} ${y0}h${w - 1.2}Q${x + w*.76} ${y0 + k*h*.55} ${x + w/2} ${y0 + k*h}Q${x + w*.24} ${y0 + k*h*.55} ${x + .6} ${y0}Z`, 'w'); } P.box(0, 0, 100, 5, b); P.box(0, 120, 100, 5, b); },
  eyes(P, a, b){ P.box(0, 0, 100, 125, a); for(let j = 0; j < 9; j++) for(let i = 0; i < 6; i++){ const x = i*20 + j % 2*10, y = j*15 + 2, r = P.span(4.4, 7.4), u = P.span(-.35, .35)*r, v = P.span(-.35, .35)*r; P.disc(x, y, r + .9, 'k'); P.disc(x, y, r, 'w'); P.disc(x + u, y + v, r*.52, b); P.disc(x + u, y + v, r*.26, 'k'); } },
  warp(P, a, b){ P.box(0, 0, 100, 125, a); const x0 = P.span(40, 60), y0 = P.span(44, 64), n = 14, at = (i, j) => { let x = i/n*150 - 25, y = j/n*165 - 20; const u = x - x0, v = y - y0, q = Math.hypot(u, v), k = 1 + 1.1*Math.exp(-q*q/900), t = .5*Math.exp(-q*q/1600); return [x0 + k*(u*Math.cos(t) - v*Math.sin(t)), y0 + k*(u*Math.sin(t) + v*Math.cos(t))]; }; for(let j = 0; j < n; j++) for(let i = j % 2; i < n; i += 2){ const p = [], m = 5; for(let e = 0; e < m; e++) p.push(at(i + e/m, j)); for(let e = 0; e < m; e++) p.push(at(i + 1, j + e/m)); for(let e = 0; e < m; e++) p.push(at(i + 1 - e/m, j + 1)); for(let e = 0; e < m; e++) p.push(at(i, j + 1 - e/m)); P.fill('M' + p.map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('L') + 'Z', b); } },
  smoke(P, a, b){ P.box(0, 0, 100, 125, 'k'); const f = P.span(0, 6), wave = (x, y) => x + 7*Math.sin(y*.07 + f + x*.05) + 3.4*Math.sin(y*.17 + x*.21 + f*2) + 1.2*Math.sin(y*.41 + x); for(let i = -1; i < 11; i++){ let l = '', r = ''; for(let y = -2; y <= 127; y += 2.5){ const x = wave(i*11, y), w = 2.6 + 2.4*Math.sin(y*.11 + i*1.7 + f); l += (l ? 'L' : 'M') + (x - w).toFixed(2) + ' ' + y; r = `L${(x + w).toFixed(2)} ${y}` + r; } P.fill(l + r + 'Z', i % 3 === 1 ? b : a); } }
};
// a picture, with its coloured inks swapped for others by turn (0 to 3). Paths are kept: they are long
const posterPaths = new Map(), POSTER_TURN = ['r', 'y', 'g', 'm'];
const posterSwap = (ink, turn) => { const i = POSTER_TURN.indexOf(ink); return i < 0 ? ink : POSTER_TURN[(i + turn) % 4]; };
function posterPicture(c, name, shut, turn = 0, [size, x, y, mirror] = [1, 0, 0]){   // size about the middle, then right and down
  c.save(); c.translate(50 + x*100, 62.5 + y*125); c.scale(mirror ? -size : size, size); c.translate(-50, -62.5); c.scale(100/1024, 100/1024); const art = POSTER_ART[name];
  for(const part of shut && art.s ? ['d', 's'] : ['d']) for(const [ink, d] of Object.entries(art[part])){ const key = name + part + ink; if(!posterPaths.has(key)) posterPaths.set(key, new Path2D(d)); c.fillStyle = posterInk(posterSwap(ink, turn)); c.fill(posterPaths.get(key), 'evenodd'); }
  c.restore();
}
// words from x, y (the middle of the first character's place), down or across, inside a length. s: how big a character may be
// look.edge: an outline in an ink; look.drop: a black copy behind, this far off; look.wild: every letter its own size and angle
function posterWords(P, text, x, y, s, length, ink, down, look = {}){
  const glyphs = Object.values(POSTER_GLYPHS), set = glyphs.find(g => [...text].every(ch => ch === ' ' || g[ch])) || {}, chars = [...text], units = chars.reduce((n, ch) => n + (ch === ' ' ? .4 : 1), 0), step = Math.min(s*1.04, length/units); let at = 0;
  const put = [], wild = look.wild || 0;
  for(const ch of chars){ if(ch === ' '){ at += step*.4; continue; } const a = at + step/2, side = wild*P.span(-.1, .1)*s; at += step; put.push([set[ch], down ? x + side : x + a, down ? y + a : y + side, wild*P.span(-.3, .3), Math.min(s, step)/200*(1 + wild*P.span(-.14, .3))]); }
  const draw = (o, f) => { for(const [d, u, v, t, k] of put) P.at(u + o, v + o, t, k, () => f(new Path2D(d))); };
  if(look.edge){ P.c.lineJoin = 'round'; for(const o of look.drop ? [look.drop, 0] : [0]) draw(o, d => { P.c.lineWidth = 34; P.c.strokeStyle = posterInk(o ? 'k' : look.edge); P.c.stroke(d); if(o) P.fill(d, 'k'); }); } else if(look.drop) draw(look.drop, d => P.fill(d, 'k'));
  draw(0, d => P.fill(d, ink));
  return at;
}
const POSTER_NO_WHITE = ['rays', 'sun', 'burst', 'swirl'];   // anything that spreads from a middle is never white: with red it would be the rising sun flag
const posterLines = kind => Object.values(POSTER_WORDS).flatMap(a => a[kind]);
// one poster, 0 to POSTER_KINDS - 1, on a 100 x 125 sheet. bank: whose picture. dress: whose ground, layout and words, with a thing of theirs pasted on where it isn't the picture's own
function drawPoster(c, kind, cast, shut, bank = 0, dress = bank){
  const P = posterPen(c, cast*131 + kind*17 + 3 + bank*1009 + dress*313*(dress !== bank)), [name, , main, own_, place_, crop] = POSTER_BANKS[bank][1][kind], [, , , theirs, spot] = POSTER_BANKS[dress][1][kind], mixed = dress !== bank, grounds = mixed ? theirs : own_, place = mixed && spot !== 'none' && spot !== 'both' ? spot : place_, turn = Math.floor(P.rnd()*4), own = posterSwap(main, turn), ground = P.pick(grounds.split(' ')), inks = ['r', 'g', 'y', 'm', 'l', 'w', 'b'].filter(k => k !== own && !(k === 'w' && (own === 'l' || POSTER_NO_WHITE.includes(ground)))), a = P.pick(inks), b = P.pick(inks.filter(k => k !== a).concat(dress === 1 ? [] : 'k'));
  POSTER_GROUNDS[ground](P, a, b);
  posterPicture(c, name, shut, turn, crop);
  if(mixed && P.rnd() < .7 && place !== 'side' && place !== 'column'){ const right = P.rnd() < .5; posterPicture(c, P.pick(POSTER_THINGS[dress]), false, Math.floor(P.rnd()*4), [.46, right ? .27 : -.27, place === 'top' ? .27 : .13, right]); }
  // the words: a strip down one side, or a line along the foot
  const lines = posterLines(dress*2 + 1), text = lines[(cast*5 + kind*7) % lines.length], right = P.rnd() < .5, hot = P.pick(['r', 'g', 'y', 'm', 'w'].filter(k => k !== a)), small = P.pick(posterLines(dress*2)), wild = dress === 2 ? {wild:1} : {};
  if(place === 'side'){ const x = right ? 83 : 0; P.box(x, 0, 17, 125, 'k'); posterWords(P, text, x + 8.5, 6, 12.6, 100, hot, true, wild); P.box(x + 3, 110, 11, .8, hot); bars(x + 3, 113, 11, 7); }
  else if(place === 'foot' && dress === 1){                                                // a slab of colour with a slanted top, big letters on it, and a star
    const ink = P.pick(['r', 'y', 'm', 'g'].filter(k => k !== a)); P.fill('M0 101L100 91V125H0Z', 'k'); P.fill('M0 103L100 93V125H0Z', ink); posterWords(P, text, 5, 114, 17, 90, 'w', false, {edge:'k', drop:.9}); badge(right ? 85 : 15, 17);
  }
  else if(place === 'foot'){ P.box(0, 104, 100, 21, 'k'); posterWords(P, text, 5, 113, 14, 74, hot, false, wild); P.box(5, 121.4, 72, .6, hot); bars(83, 107, 12, 14); }
  else if(place === 'top'){ const ink = P.pick(['r', 'y', 'm', 'g', 'b'].filter(k => k !== a)); P.fill('M0 0H100V20L0 28Z', 'k'); P.fill('M0 0H100V18L0 26Z', ink); P.at(50, 11.5, -.05, 1, () => posterWords(P, small, -46, 0, 20, 92, 'w', false, {edge:'k', drop:1})); badge(right ? 84 : 16, 106); }
  else if(place === 'column'){ const x = right || crop && crop[1] < 0 ? 87 : 13; posterWords(P, text, x, 5, 17, 96, hot === 'w' ? 'y' : hot, true, {edge:'k', drop:.9}); badge(x < 50 ? 84 : 16, 108); }
  else if(place === 'both'){ posterWords(P, text, 5, 15, 17, 90, 'w', false); posterWords(P, small, 5, 109, 21, 90, 'w', false); }
  else posterWords(P, text, 6, P.pick([13, 112]), 17, 88, hot, false, {edge:'k', wild:1});
  if(dress === 1){ P.box(0, 0, 100, 1.2, 'k'); P.box(0, 123.8, 100, 1.2, 'k'); P.box(0, 0, 1.2, 125, 'k'); P.box(98.8, 0, 1.2, 125, 'k'); }
  function bars(x, y, w, h){ const Q = posterPen(c, cast*31 + kind*7); let at = 0; while(at < w - .5){ const k = Math.min(w - at, Q.pick([.4, .7, 1.2])); P.box(x + at, y, k, h, hot); at += k + Q.pick([.5, .8]); } }
  function badge(x, y){                                                                    // a price or an offer in a star
    const ink = P.pick(['y', 'g', 'm', 'r'].filter(k => k !== a)), star = (R, k) => { let d = ''; for(let i = 0; i < 28; i++){ const t = i/14*Math.PI, q = i % 2 ? R*.82 : R; d += (i ? 'L' : 'M') + q*Math.cos(t) + ' ' + q*Math.sin(t); } P.fill(d + 'Z', k); };
    P.at(x, y, P.span(-.25, .05), 1, () => { star(15, 'k'); star(13.8, ink); posterWords(P, P.pick(posterLines(6)), -11, 0, 9.5, 22, 'k', false); });
  }
}
function drawPosterCut(c, kind, cast, shut, bank = 0){ posterPicture(c, POSTER_BANKS[bank][2][kind], shut, Math.floor(posterPen(c, cast*77 + kind*13 + 5).rnd()*4), bank && kind < 2 ? [1.03, 0, .035] : undefined); }
// signs: four tall ones in each of the first cells and five wide ones in each of the rest. Every other tall one is bare letters on black, for walls
function drawPosterSigns(c, cell, cast, share = POSTER_PLAIN.w){
  const P = posterPen(c, cast*57 + cell*29 + 11), lists = [0, 2, 4].map(posterLines), inks = ['r', 'g', 'y', 'm', 'w', 'l'], from = Math.floor(posterPen(c, cast).rnd()*30), word = i => lists[posterBank(i, cast, share)][(from + i*11) % 30];   // 11 steps through all 30 before one comes round again
  const board = (x, y, w, h, i, bare) => {
    const down = h > w, bank = posterBank(i, cast, share), a = P.pick(inks), way = bare ? 0 : P.pick([0, 1, 1, 2]), sheet = way === 1 ? a : way === 2 ? 'w' : 'k', ink = way === 1 ? 'k' : way === 2 ? P.pick(['k', 'r', 'b', 'm']) : a, text = word(i), long = down ? h : w, n = [...text].length, s = Math.min((down ? w : h)*.8, (long*.92)/n), len = n*Math.min(s*1.04, long*.92/n) ;
    P.box(x, y, w, h, sheet); if(!bare){ P.box(x + 1, y + 1, w - 2, .7, ink); P.box(x + 1, y + h - 1.7, w - 2, .7, ink); }
    const step = long*.92/n, gap = Math.min(step, s*1.3); c.save(); down ? c.translate(x + w/2, y + long/2 - gap*n/2) : c.translate(x + long/2 - gap*n/2, y + h/2); let at = gap/2; for(const ch of text){ const g = Object.values(POSTER_GLYPHS).find(o => [...text].every(q => o[q])); const wild = bank === 2 ? 1 : 0, t = wild*P.span(-.32, .32), k = s/200*(1 + wild*P.span(-.2, .12)), x1 = down ? 0 : at, y1 = down ? at : 0; if(bank === 1 && !bare) P.at(x1 + s*.055, y1 + s*.055, 0, k, () => P.fill(g[ch], ink === 'k' ? 'w' : 'k')); P.at(x1, y1, t, k, () => P.fill(g[ch], ink)); at += gap; } c.restore();
  };
  if(cell < 4) for(let i = 0; i < 4; i++) board(i*25, 0, 25, 125, cell*4 + i, i % 2 === 0); else for(let i = 0; i < 5; i++) board(0, i*25, 100, 25, 16 + (cell - 4)*5 + i, false);
}
// whose picture and whose layout a place on the sheet gets. A cross takes its layout from another bank in the mix, or from any if there is one bank only
function posterPair(k, cast, mix){
  const bank = posterBank(k, cast, mix.w), P = posterPen(null, cast*37 + k*101 + 7); if(P.rnd() >= mix.cross) return [bank, bank];
  const others = [0, 1, 2].filter(b => b !== bank), used = others.filter(b => mix.w[b] > 0); return [bank, P.pick(used.length ? used : others)];
}
// mix: how much of each bank, how many posters are crossed with another bank, and whose cut-outs (0: as the posters)
function posterSheet(cast, size = POSTER_PX, mix = POSTER_PLAIN){
  const cv = document.createElement('canvas'); cv.width = size; cv.height = Math.round(size*POSTER_TALL/POSTER_PX); const c = cv.getContext('2d'), k = size/POSTER_PX;
  const put = ([x, y, w, h], f) => { c.save(); c.beginPath(); c.rect(x*k, y*k, w*k, h*k); c.clip(); c.translate(x*k, y*k); c.scale(w*k/100, h*k/125); f(); c.restore(); };
  for(const shut of [false, true]){ for(let i = 0; i < POSTER_KINDS; i++){ const [bank, dress] = posterPair(i, cast, mix); put(POSTER_AT.poster(i, shut), () => drawPoster(c, i, cast, shut, bank, dress)); } for(let i = 0; i < POSTER_CUTS.length; i++) put(POSTER_AT.cut(i, shut), () => drawPosterCut(c, i, cast, shut, mix.crew ? mix.crew - 1 : posterBank(i, cast, mix.w))); }
  for(let i = 0; i < 8; i++) put(POSTER_AT.sign(i), () => drawPosterSigns(c, i, cast, mix.w)); return cv;
}

/* The pictures (02t1-poster-art.js) are 2.3 MB and only these forms need them, so the page fetches them the first time one is drawn. Until then
   the form counts as still compiling (12-render.js): the last picture stays up, and exports wait. A copy of the app in one file has them inside. */
const ART_URL = '@@ART@@', ART_WAIT = 60000, ART_AGAIN = 10000;
let artAsked = false;
const artHere = id => !SCENES[progScene(id)].posters || typeof POSTER_ART !== 'undefined';
function askArt(){
  if(artAsked || !ART_URL) return; artAsked = true;
  const el = document.createElement('script'); let over = false;
  const done = ok => {
    if(over) return; over = true; clearTimeout(timer); if(ok && typeof POSTER_ART !== 'undefined'){ requestDraw(); return; }
    el.remove(); dropArtPrograms('The poster art did not download. Check the connection: it tries again every few seconds.'); requestDraw();
    setTimeout(() => { artAsked = false; dropArtPrograms(''); requestDraw(); }, ART_AGAIN);
  };
  const timer = setTimeout(done, ART_WAIT, false); el.onload = () => done(true); el.onerror = () => done(false); el.src = ART_URL; document.head.append(el);
}
