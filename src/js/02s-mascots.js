/* Mascots: twenty-one characters as clean vinyl toys, and one slider that ruins them.
   Each is drawn after a version old enough to be in the public domain in the United States: the 1928 mouse, the 1927 rabbit,
   the 1919 cat, the 1929 sailor, the 1926 bear, Uncle Sam, Humpty Dumpty, Tenniel's Cheshire Cat, the 1883 Pinocchio, Nast's
   Santa Claus, the 1900 Tin Woodman and the Count Orlok of 1922. Six sold things: the 1898 tire man, the 1916 peanut, the dog of
   the 1898 gramophone painting, a 1904 soup kid, the 1907 Dutch boy and the 1914 salt girl. The gingerbread man, the dough baker
   and the circus clown are types, designed here. Company mascots as they look today are protected, so none are here.
   A character is a list of parts, each one strip of solid geometry (09f1-solids.js): a ball that can be squared off, tapered
   and turned, a tube from here to there with a bow in it, or a ring. Parts keep the same order from one character to the next
   as far as they go, so two of them can be crossed. Everything weird happens to finished points, or to a part's size and place. */
const MASCOT_NAMES = ['1928 mouse', '1927 rabbit', '1919 cat', '1929 sailor', '1926 bear', 'Uncle Sam', 'Humpty Dumpty', 'Cheshire cat', 'Pinocchio', 'Santa Claus', 'Tin Woodman', 'Count Orlok', '1898 tire man', '1916 peanut', '1898 gramophone dog', '1904 soup kid', '1907 Dutch boy', '1914 salt girl', 'Gingerbread man', 'Dough baker', 'Circus clown'];
const MASCOTS = (() => {
  // finishes: 0 soft vinyl, 1 shiny, 2 fuzzy, 3 stripes down it, 4 stripes round it. joints: 0 body, 1 head, 2 and 3 the arms
  const ball = (p, s, col, o = {}) => [...p, 0, ...s, o.taper || 0, ...(o.rot || [0, 0, 0]), o.sq || 1, col, o.fin || 0, o.j || 0, 0];
  const tube = (p, q, r0, r1, bow, col, o = {}) => [...p, 1, ...q, r1, ...bow, r0, col, o.fin || 0, o.j || 0, 0];
  const ring = (p, R, r, col, o = {}) => [...p, 2, R, r, o.flat || 1, 0, ...(o.rot || [0, 0, 0]), 1, col, o.fin || 0, o.j || 0, 0];
  const both = f => [-1, 1].flatMap(s => { const v = f(s); return Array.isArray(v[0]) ? v : [v]; });
  const J = s => s < 0 ? 2 : 3;
  const hand = (s, x, y, z, col, k = 1) => [ball([s*x, y, z], [.1*k, .115*k, .085*k], col, {j:J(s), fin:1}), ...[-1, 0, 1].map(i => tube([s*x + i*.05*k, y + .05*k, z], [s*(x + .02*k) + i*.078*k, y + .2*k, z + .015], .036*k, .034*k, [0, 0, .02], col, {j:J(s), fin:1})), tube([s*(x - .05*k), y - .02*k, z + .02], [s*(x - .16*k), y + .07*k, z + .05], .036*k, .033*k, [0, -.02, 0], col, {j:J(s), fin:1})];
  // rubber-hose limbs: legs to shoes, one hand up and one on the hip
  const legs = (y, x, r, col, shoe, k = 1) => both(s => [tube([s*x, y, 0], [s*(x + .05), -.93, 0], r, r, [s*.05, 0, .03], col), ball([s*(x + .08), -.97, .09], [.13*k, .09*k, .21*k], shoe, {rot:[0, s*.25, 0], fin:1})]);
  const arms = (y, x, r, col, glove, k = 1) => both(s => s > 0 ? [tube([x, y, 0], [x + .36, y + .3, .08], r, r*.95, [.08, -.16, 0], col, {j:3}), ...hand(1, x + .38, y + .4, .08, glove, k)] : [tube([-x, y, 0], [-(x + .3), y - .3, .1], r, r*.95, [-.13, .06, 0], col, {j:2}), ...hand(-1, x + .3, y - .32, .13, glove, k*.95)]);
  const eyes = (x, y, z, w, h, pupil, white = 0xffffff, look = .25) => both(s => [ball([s*x, y, z], [w, h, w*.5], white, {j:1, fin:1, rot:[-.1, s*.22, 0]}), ball([s*x - s*w*.12 + .02, y - h*.12*look, z + w*.36], [w*.44, h*.5, w*.24], pupil, {j:1, fin:1, rot:[-.1, s*.22, 0]})]);
  const smile = (y, z, w, r, col, dip = .1) => tube([-w, y, z - .05], [w, y, z - .05], r, r, [0, -dip*1.6, .09], col, {j:1, fin:1});
  const INKY = 0x17171c, W = 0xf6f3ec, G = 0x8b9096;
  return [
    [ // 1928 mouse: black and white, as he was: no gloves, solid eyes, a pilot's cap
      ball([0, -.22, 0], [.27, .33, .24], INKY), ball([0, .42, 0], [.42, .4, .39], INKY, {j:1, fin:1}), ball([0, .33, .1], [.38, .3, .34], W, {j:1}), ...both(s => ball([s*.42, .84, -.04], [.27, .27, .075], INKY, {j:1, fin:1, rot:[0, s*-.15, 0]})),
      ...both(s => ball([s*.13, .5, .33], [.13, .18, .1], W, {j:1})), ...both(s => ball([s*.115, .5, .415], [.045, .1, .03], INKY, {j:1, fin:1})), ball([0, .33, .44], [.13, .1, .16], W, {j:1}), ball([0, .385, .585], [.085, .06, .065], INKY, {j:1, fin:1}), smile(.27, .43, .2, .016, INKY, .1),
      ball([0, -.4, 0], [.3, .22, .27], 0xb9bcc0, {sq:.7}), ...both(s => ball([s*.12, -.34, .26], [.045, .055, .025], W, {fin:1})), ...legs(-.5, .14, .052, INKY, 0xa9a49a, 1.2), ...arms(-.02, .2, .046, INKY, INKY), tube([0, -.42, -.22], [.1, .02, -.75], .022, .014, [.35, -.12, 0], INKY),
      ball([0, .86, .02], [.2, .11, .2], 0xd8d5cc, {j:1, sq:.6, rot:[-.05, 0, .12], taper:-.15}), ring([0, .78, .03], .2, .03, 0x6d7076, {j:1, rot:[0, 0, .12], flat:.7}), tube([.02, .96, .02], [.06, 1.08, .02], .02, .035, [0, 0, 0], 0xd8d5cc, {j:1})],
    [ // 1927 rabbit
      ball([0, -.22, 0], [.26, .32, .23], INKY), ball([0, .36, 0], [.4, .38, .37], INKY, {j:1, fin:1}), ball([0, .27, .1], [.36, .28, .32], W, {j:1}), ...both(s => ball([s*.17, .98, -.05], [.1, .36, .065], INKY, {j:1, fin:1, rot:[-.1, 0, s*-.18]})),
      ...both(s => ball([s*.12, .44, .32], [.12, .17, .1], W, {j:1})), ...both(s => ball([s*.1, .43, .405], [.045, .1, .03], INKY, {j:1, fin:1})), ball([0, .27, .4], [.14, .1, .14], W, {j:1}), ball([0, .325, .53], [.055, .04, .045], INKY, {j:1, fin:1}), smile(.21, .4, .19, .016, INKY, .1),
      ball([0, -.42, 0], [.31, .22, .27], 0x9fb4c8, {sq:.7}), ...both(s => ball([s*.12, -.3, .25], [.03, .035, .02], W, {fin:1})), ...legs(-.52, .15, .06, INKY, INKY, 1.25), ...arms(-.02, .19, .046, INKY, INKY), ball([0, -.4, -.3], [.13, .13, .13], W, {fin:2})],
    [ // 1919 cat
      ball([0, -.24, 0], [.27, .33, .24], INKY), ball([0, .42, 0], [.47, .42, .4], INKY, {j:1, fin:1}), ball([0, .27, .13], [.42, .25, .33], W, {j:1}), ...both(s => ball([s*.31, .87, 0], [.15, .24, .08], INKY, {j:1, fin:1, taper:-.85, rot:[0, 0, s*-.28]})),
      ...both(s => ball([s*.135, .53, .3], [.15, .2, .13], W, {j:1, fin:1})), ...both(s => ball([s*.07, .5, .425], [.05, .085, .03], INKY, {j:1, fin:1})), ball([0, .27, .42], [.17, .11, .09], W, {j:1}), ball([0, .35, .505], [.075, .05, .05], INKY, {j:1, fin:1}), smile(.23, .43, .27, .017, INKY, .13),
      ...both(s => [tube([s*.25, .27, .38], [s*.68, .33, .3], .008, .004, [0, .03, 0], INKY, {j:1}), tube([s*.25, .22, .38], [s*.66, .15, .3], .008, .004, [0, .02, 0], INKY, {j:1})]), ...legs(-.5, .13, .07, INKY, INKY, 1.15), ...arms(-.02, .19, .055, INKY, INKY), tube([0, -.42, -.2], [.52, .12, -.42], .045, .03, [.3, -.3, -.1], INKY)],
    [ // 1929 sailor: one eye shut, a jaw like a shovel, a corncob pipe
      ball([0, -.2, 0], [.31, .34, .25], 0x20263c, {taper:.2}), ball([0, .5, 0], [.27, .33, .28], 0xe9b48e, {j:1}), ball([0, .26, .1], [.3, .17, .27], 0xe9b48e, {j:1}), ...both(s => ball([s*.28, .5, -.02], [.05, .1, .07], 0xe0a47c, {j:1})),
      ball([.1, .57, .23], [.075, .085, .05], W, {j:1, fin:1}), ball([.09, .56, .275], [.026, .04, .016], INKY, {j:1, fin:1}), tube([-.19, .55, .25], [-.03, .56, .27], .02, .016, [0, .035, .02], 0x6b3d2c, {j:1}), ball([.02, .45, .33], [.085, .095, .12], 0xe7a27c, {j:1}), smile(.29, .38, .15, .016, 0x5a2a22, .04),
      tube([.1, .28, .34], [.33, .3, .52], .017, .02, [0, -.05, 0], 0x7a4f2c, {j:1}), ball([.35, .36, .53], [.055, .085, .055], 0xc99a52, {j:1, sq:.45, fin:4}), ball([0, .84, -.01], [.29, .07, .28], W, {j:1, sq:.5, taper:.12}), ball([0, .92, -.02], [.2, .06, .2], W, {j:1, sq:.6}), ring([0, .06, 0], .19, .045, 0xc4352c, {flat:.9}), ball([0, -.42, 0], [.27, .16, .23], 0x2f55a8, {sq:.6}),
      ...both(s => tube([s*.14, -.45, 0], [s*.17, -.92, 0], .1, .13, [0, 0, .02], 0x2f55a8)), ...both(s => ball([s*.2, -.98, .08], [.14, .08, .22], 0x6b3f24, {fin:1})),
      ...both(s => [tube([s*.3, .02, 0], [s*.52, -.14, .06], .06, .055, [s*.02, .03, 0], 0x20263c, {j:J(s)}), ball([s*(s > 0 ? .64 : .6), s > 0 ? .08 : -.3, .1], [.125, .215, .125], 0xe9b48e, {j:J(s), rot:[0, 0, s > 0 ? -.45 : -.35]}), ball([s*(s > 0 ? .74 : .55), s > 0 ? .33 : -.56, .13], [.105, .1, .09], 0xe9b48e, {j:J(s)}), ring([s*(s > 0 ? .655 : .59), s > 0 ? .1 : -.31, .115], .035, .01, 0x2f4a7a, {j:J(s), rot:[1.57, 0, 0]})])],
    [ // 1926 bear, bare as in the book, with his jar
      ball([0, -.35, 0], [.4, .42, .35], 0xd9a14c, {fin:2, taper:-.18}), ball([0, .43, 0], [.39, .36, .34], 0xe0ab58, {j:1, fin:2}), ball([0, .33, .27], [.17, .13, .16], 0xeac384, {j:1, fin:2}), ...both(s => ball([s*.3, .73, -.02], [.125, .125, .07], 0xd9a14c, {j:1, fin:2})),
      ...both(s => ball([s*.135, .49, .3], [.028, .034, .02], INKY, {j:1, fin:1})), ...both(s => tube([s*.09, .6, .3], [s*.19, .6, .27], .01, .008, [0, .03, 0], 0x5c3a1a, {j:1})), ball([0, .38, .425], [.06, .045, .035], INKY, {j:1, fin:1}), smile(.31, .4, .085, .011, INKY, .05), tube([0, .02, .33], [0, -.6, .32], .007, .007, [0, 0, .04], 0x8a5a24), ball([0, -.32, .1], [.3, .31, .28], 0xe8bd78, {fin:2}),
      ...both(s => [tube([s*.2, -.6, 0], [s*.24, -.9, .05], .15, .15, [0, 0, 0], 0xd9a14c, {fin:2}), ball([s*.25, -.95, .12], [.15, .11, .21], 0xd9a14c, {fin:2})]), ...both(s => [tube([s*.3, -.05, 0], [s*(s > 0 ? .62 : .42), s > 0 ? .22 : -.33, s > 0 ? .1 : .3], .105, .09, [s*.08, s > 0 ? -.08 : 0, 0], 0xd9a14c, {j:J(s), fin:2}), ball([s*(s > 0 ? .65 : .4), s > 0 ? .28 : -.35, s > 0 ? .12 : .34], [.11, .12, .1], 0xd9a14c, {j:J(s), fin:2})]),
      ball([-.24, -.3, .5], [.17, .18, .17], 0xb8683a, {j:2, sq:.55, fin:1}), ring([-.24, -.12, .5], .14, .03, 0xb8683a, {j:2, fin:1}), ball([-.24, -.12, .5], [.13, .05, .13], 0xffb52a, {j:2, fin:1}), tube([-.14, -.12, .62], [-.13, -.31, .67], .035, .025, [0, 0, .02], 0xffb52a, {j:2, fin:1})],
    [ // Uncle Sam
      ball([0, -.15, 0], [.27, .4, .2], 0x27408b, {sq:.75, taper:.1}), ball([0, .47, 0], [.23, .28, .23], 0xeec0a0, {j:1}), tube([0, .3, .14], [0, -.05, .24], .12, .015, [0, 0, .06], W, {j:1, fin:2}), ...both(s => ball([s*.225, .42, -.02], [.075, .17, .12], W, {j:1, fin:2})),
      ...eyes(.09, .53, .19, .05, .045, 0x3a6a9a), ...both(s => tube([s*.03, .61, .22], [s*.17, .64, .18], .02, .014, [0, .02, .01], W, {j:1, fin:2})), ball([0, .45, .25], [.045, .08, .07], 0xe8ab88, {j:1}), smile(.345, .27, .07, .012, 0x9a4038, .02),
      ball([0, .95, -.02], [.2, .25, .2], W, {j:1, sq:.28, fin:3, taper:.12}), ball([0, .74, -.02], [.33, .025, .33], W, {j:1, sq:.4}), ball([0, .8, -.02], [.2, .055, .2], 0x27408b, {j:1, sq:.3}), ...[-1, 0, 1].map(i => ball([i*.105, .8, .17 - Math.abs(i)*.03], [.027, .027, .014], W, {j:1, rot:[0, i*.5, 0]})), ...both(s => ball([s*.075, .15, .2], [.085, .06, .035], 0xc62b34, {rot:[0, 0, s*.25], fin:1})), ball([0, .15, .215], [.03, .035, .03], 0xc62b34, {fin:1}), ball([0, -.12, .13], [.13, .32, .085], W, {sq:.7}),
      ...both(s => [tube([s*.12, -.45, 0], [s*.15, -.9, 0], .095, .085, [0, 0, .01], W, {fin:3}), ball([s*.16, -.98, .08], [.1, .075, .2], INKY, {fin:1})]), ...both(s => ball([s*.16, -.62, -.12], [.1, .26, .05], 0x27408b, {sq:.7})), tube([.24, .08, 0], [.46, .02, .55], .075, .06, [.14, -.14, 0], 0x27408b, {j:3}), ball([.46, .02, .6], [.08, .08, .08], 0xeec0a0, {j:3}), tube([.45, .035, .64], [.4, .06, .84], .03, .024, [0, 0, 0], 0xeec0a0, {j:3}), tube([-.24, .08, 0], [-.48, -.36, .06], .075, .06, [-.08, .03, 0], 0x27408b, {j:2}), ...hand(-1, .49, -.45, .08, 0xeec0a0, .75)],
    [ // Humpty Dumpty
      ball([0, .2, 0], [.56, .72, .52], 0xf7ead2, {taper:-.16, fin:1, j:1}), ball([0, -.18, 0], [.575, .36, .535], 0x3f7f6a, {sq:.75, j:1}), ring([0, .1, 0], .55, .045, W, {j:1, flat:.9}), ...both(s => ball([s*.12, .1, .57], [.13, .09, .05], 0xd8442f, {rot:[0, 0, s*.25], j:1, fin:1})),
      ...eyes(.16, .5, .42, .11, .13, 0x2c4a78), ball([0, .39, .52], [.05, .045, .05], 0xf2b9a0, {j:1}), smile(.29, .53, .2, .018, 0x7a2f28, .08), ball([0, .1, .6], [.045, .05, .04], 0xd8442f, {j:1, fin:1}), ...both(s => ball([s*.31, .36, .42], [.075, .05, .03], 0xf4a693, {j:1, rot:[0, s*.6, 0]})), ...both(s => tube([s*.1, .69, .4], [s*.25, .7, .36], .014, .01, [0, .04, .01], 0x6a4a34, {j:1})),
      ...[-.16, -.32].map(y => ball([0, y, .54], [.035, .035, .02], 0xf5c542, {j:1, fin:1})), ...legs(-.45, .2, .05, 0xf2ead6, 0x6b3f24, 1.1), ...arms(.02, .5, .05, 0x3f7f6a, W, 1)],
    [ // Tenniel's Cheshire cat, more grin than cat
      ball([0, -.42, -.05], [.52, .5, .42], 0xa8937a, {fin:4}), ball([0, .4, .05], [.6, .5, .45], 0xb7a288, {j:1, fin:2}), ball([0, .2, .28], [.45, .25, .27], 0xe4d6bd, {j:1, fin:2}), ...both(s => ball([s*.42, .85, 0], [.15, .2, .09], 0x9a8369, {j:1, taper:-.8, rot:[0, 0, s*-.35], fin:2})),
      ...both(s => [ball([s*.23, .57, .42], [.13, .115, .07], 0xe8e07a, {j:1, fin:1}), ball([s*.215, .565, .485], [.028, .085, .02], INKY, {j:1, fin:1})]), ball([0, .4, .56], [.07, .045, .04], 0xc77a72, {j:1, fin:1}), tube([-.46, .3, .36], [.46, .3, .36], .085, .085, [0, -.2, .19], 0x3a1218, {j:1}),
      ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => { const t = i/9*.86 + .5, k = 4*t*(1 - t); return ball([-.46 + .92*t, .3 - .2*k, .425 + .19*k], [.046, .066, .035], W, {j:1, fin:1, sq:.5, rot:[0, i*.12, i*.09]}); }), ...both(s => [tube([s*.32, .28, .5], [s*.86, .36, .4], .008, .004, [0, .04, 0], INKY, {j:1}), tube([s*.32, .22, .5], [s*.84, .12, .4], .008, .004, [0, .02, 0], INKY, {j:1})]),
      ...both(s => ball([s*.3, -.88, .28], [.16, .11, .2], 0xb7a288, {fin:2})), tube([.38, -.7, -.2], [.72, .1, -.25], .11, .07, [.45, -.1, 0], 0xa8937a, {fin:4})],
    [ // Pinocchio, after the 1883 drawings: a paper suit, a pointed hat, and he has been lying
      ball([0, -.2, 0], [.25, .33, .21], 0xe9dfc6, {sq:.8, taper:-.2}), ball([0, .45, 0], [.28, .32, .28], 0xd9a066, {j:1, fin:1}), tube([0, .43, .24], [.03, .49, .98], .05, .032, [0, 0, 0], 0xc98a4e, {j:1, fin:1}), ...both(s => ball([s*.285, .43, 0], [.05, .08, .06], 0xd9a066, {j:1, fin:1})),
      ...eyes(.11, .53, .225, .062, .08, 0x3a5a30), smile(.32, .31, .11, .013, 0x5c2c1a, .06), ...both(s => tube([s*.06, .65, .24], [s*.17, .66, .21], .015, .01, [0, .02, 0], 0x4a2c18, {j:1})), ball([0, .97, -.03], [.27, .33, .27], 0xf0ead8, {j:1, taper:-.93, sq:.8, fin:4}), ring([0, .71, -.02], .27, .04, 0xc8372f, {j:1, flat:.8}), ...both(s => ball([s*.19, .32, .19], [.045, .03, .02], 0xd2694e, {j:1, rot:[0, s*.7, 0]})), ring([0, .1, 0], .15, .1, 0xf6f1e2, {flat:.35}), ...[-.06, -.2, -.34].map(y => ball([0, y, .2], [.03, .03, .02], 0xc8372f, {fin:1})),
      ...both(s => [tube([s*.12, -.48, 0], [s*.14, -.68, .02], .085, .085, [0, 0, 0], 0xc8372f), ball([s*.14, -.7, .02], [.058, .058, .058], 0xb87840, {fin:1}), tube([s*.14, -.7, .02], [s*.15, -.92, 0], .045, .045, [0, 0, 0], 0xd9a066, {fin:1}), ball([s*.16, -.98, .08], [.1, .075, .2], 0x7a4a24, {fin:1})]),
      ...both(s => { const up = s > 0, e = [s*(up ? .47 : .42), up ? .06 : -.12, .06], h = [s*(up ? .6 : .5), up ? .36 : -.4, .12]; return [tube([s*.22, .03, 0], e, .06, .055, [0, 0, 0], 0xe9dfc6, {j:J(s)}), ball(e, [.055, .055, .055], 0xb87840, {j:J(s), fin:1}), tube(e, h, .042, .04, [0, 0, 0], 0xd9a066, {j:J(s), fin:1}), ...hand(s, s*h[0], h[1] + .05, h[2], 0xd9a066, .8)]; })],
    [ // Santa Claus, after Nast's
      ball([0, -.3, 0], [.45, .44, .4], 0xc4242c, {fin:2}), ball([0, .42, 0], [.27, .29, .26], 0xf0bfa2, {j:1}), ball([0, .18, .17], [.29, .27, .15], W, {j:1, fin:2, taper:.35}), ...both(s => ball([s*.25, .36, .06], [.09, .19, .13], W, {j:1, fin:2})), ...eyes(.095, .49, .205, .045, .05, 0x2c5a8a), ball([0, .41, .275], [.06, .055, .055], 0xe88a72, {j:1, fin:1}),
      ...both(s => ball([s*.085, .335, .28], [.11, .045, .05], W, {j:1, fin:2, rot:[0, s*.2, s*-.25]})), ...both(s => ball([s*.165, .4, .2], [.055, .045, .03], 0xf09a86, {j:1})), ...both(s => ball([s*.1, .585, .21], [.065, .025, .03], W, {j:1, fin:2, rot:[0, 0, s*-.15]})), ball([0, .7, 0], [.29, .07, .28], W, {j:1, fin:2, sq:.6}), ball([.03, .87, -.02], [.24, .22, .23], 0xc4242c, {j:1, fin:2, taper:-.55}), tube([.08, 1, -.02], [.42, .78, 0], .11, .05, [.06, .1, 0], 0xc4242c, {j:1, fin:2}), ball([.43, .72, 0], [.085, .085, .085], W, {j:1, fin:2}),
      ring([0, -.36, 0], .415, .05, INKY, {flat:1.3, fin:1}), ring([0, -.36, .44], .06, .016, 0xf2c23a, {rot:[1.57, 0, 0], fin:1}), ring([0, -.64, 0], .37, .065, W, {fin:2}), ...both(s => [tube([s*.17, -.66, 0], [s*.19, -.86, .02], .13, .13, [0, 0, 0], 0xc4242c), ring([s*.19, -.8, .02], .12, .045, W, {fin:2}), ball([s*.2, -.95, .08], [.14, .12, .22], INKY, {fin:1})]),
      ...both(s => { const up = s > 0, h = [s*(up ? .66 : .56), up ? .2 : -.3, up ? .1 : .16]; return [tube([s*.32, -.03, 0], h, .12, .105, [s*.06, up ? -.12 : .04, 0], 0xc4242c, {j:J(s), fin:2}), ball(h, [.12, .1, .12], W, {j:J(s), fin:2}), ball([h[0] + s*.02, h[1] + (up ? .15 : -.14), h[2] + .01], [.1, .12, .1], INKY, {j:J(s), fin:1})]; }), ball([-.42, -.02, -.34], [.36, .42, .3], 0x8a5a34, {fin:2, taper:-.3}), tube([-.42, .36, -.3], [-.44, .52, -.28], .09, .13, [0, 0, 0], 0x8a5a34, {fin:2})],
    [ // the Tin Woodman of 1900, with his axe
      ball([0, -.12, 0], [.29, .36, .27], G, {sq:.3, fin:1}), ball([0, .5, 0], [.23, .24, .23], G + 0x101010, {j:1, sq:.4, fin:1}), ball([0, .26, 0], [.1, .08, .1], 0x6d7278, {j:1, sq:.4, fin:1}), ball([0, .33, .12], [.2, .06, .12], G + 0x181818, {j:1, sq:.6, fin:1}), ...both(s => ball([s*.235, .5, 0], [.04, .06, .06], 0x6d7278, {j:1, sq:.4, rot:[0, 0, 1.57], fin:1})), ...eyes(.095, .57, .2, .05, .055, 0x2a4a6a), tube([0, .53, .2], [0, .47, .42], .035, .022, [0, 0, 0], G + 0x181818, {j:1, fin:1}), smile(.4, .28, .1, .012, 0x34383e, .05),
      ball([0, .89, 0], [.25, .19, .25], G, {j:1, taper:-.88, sq:.75, fin:1}), ring([0, .73, 0], .23, .025, 0x6d7278, {j:1, fin:1}), ball([0, 1.09, 0], [.035, .05, .035], 0x6d7278, {j:1, sq:.4, fin:1}), ...[-.44, .2].map(y => ring([0, y, 0], .285, .022, 0x5d6268, {fin:1})), ...[-.3, -.1, .1].map(y => ball([0, y, .275], [.022, .022, .016], 0xd8b24a, {fin:1})), ...both(s => ball([s*.045, 0, .285], [.07, .085, .03], 0xc8303a, {rot:[0, 0, s*.62], fin:1})),
      ...both(s => [tube([s*.13, -.46, 0], [s*.14, -.68, 0], .065, .065, [0, 0, 0], G, {fin:1}), ball([s*.14, -.69, 0], [.08, .08, .08], 0x5d6268, {fin:1}), tube([s*.14, -.7, 0], [s*.15, -.92, 0], .07, .075, [0, 0, 0], G, {fin:1}), ball([s*.16, -.98, .07], [.11, .08, .2], 0x6d7278, {fin:1, sq:.7}), ball([s*.33, .14, 0], [.085, .085, .085], 0x5d6268, {fin:1})]),
      ...both(s => { const up = s > 0, e = [s*.5, up ? -.02 : -.14, .05], h = [s*(up ? .6 : .52), up ? .26 : -.4, .16]; return [tube([s*.33, .14, 0], e, .055, .055, [0, 0, 0], G, {j:J(s), fin:1}), ball(e, [.07, .07, .07], 0x5d6268, {j:J(s), fin:1}), tube(e, h, .055, .06, [0, 0, 0], G, {j:J(s), fin:1}), ball([h[0], h[1] + (up ? .06 : -.04), h[2]], [.08, .085, .08], G + 0x101010, {j:J(s), fin:1})]; }), tube([.62, -.3, .2], [.6, .95, .16], .026, .026, [0, 0, 0], 0x9a6a3a, {j:3}), ball([.71, .84, .165], [.14, .13, .022], G + 0x282828, {j:3, sq:.5, fin:1, rot:[0, 0, -1.57], taper:.35})],
    [ // Count Orlok, 1922: bald, rat-toothed, all fingers
      ball([0, -.3, 0], [.25, .62, .2], 0x1c1a20, {sq:.65, taper:-.12}), ball([0, .52, 0], [.21, .33, .24], 0xd9d8c8, {j:1}), ball([0, .74, -.03], [.2, .17, .22], 0xdfdece, {j:1}), ...both(s => ball([s*.26, .58, -.03], [.045, .2, .085], 0xcfcdba, {j:1, taper:-.6, rot:[0, 0, s*-.45]})), ...both(s => ball([s*.095, .56, .195], [.075, .06, .045], 0x4a4048, {j:1})), ...eyes(.09, .56, .215, .042, .042, INKY), ...both(s => tube([s*.03, .63, .24], [s*.2, .7, .16], .03, .012, [0, .02, .02], 0x2a2428, {j:1, fin:2})),
      ball([0, .47, .26], [.04, .1, .08], 0xc9c7b4, {j:1, rot:[-.3, 0, 0]}), tube([-.08, .32, .205], [.08, .32, .205], .014, .014, [0, .02, .03], 0x5a2026, {j:1}), ...both(s => ball([s*.018, .28, .245], [.014, .05, .012], W, {j:1, fin:1, taper:.6})), ring([0, .22, 0], .13, .06, 0x2a2830, {flat:1.2}), ...both(s => ball([s*.24, .15, 0], [.13, .08, .13], 0x1c1a20)), ...[.08, -.08, -.24, -.4].map(y => ball([0, y, .195], [.022, .022, .015], 0x8a8478, {fin:1})),
      ...both(s => [tube([s*.1, -.75, 0], [s*.11, -.93, 0], .075, .07, [0, 0, 0], 0x1c1a20), ball([s*.12, -.99, .08], [.085, .065, .2], INKY, {fin:1})]), ...both(s => { const up = s > 0, h = up ? [.58, .42, .2] : [-.42, -.16, .34]; return [tube([s*.27, .12, 0], h, .07, .055, up ? [.08, -.12, .03] : [-.09, 0, 0], 0x1c1a20, {j:J(s)}), ball(h, [.065, .07, .05], 0xd9d8c8, {j:J(s)}), ...[-1.5, -.5, .5, 1.5].map(i => tube([h[0] + i*.03, h[1] + .03*(up ? 1 : -1), h[2]], [h[0] + i*.085, h[1] + (up ? .33 : -.27) - Math.abs(i)*.03, h[2] + .1], .02, .006, [i*.02, 0, .05], 0xd9d8c8, {j:J(s)}))]; })],
    [ // the tire man of 1898: a pile of thin pale bicycle tires, pince-nez, cigar, and a glass of nails
      ball([0, -.2, 0], [.36, .42, .32], 0xcfc8b4), ball([0, .52, 0], [.25, .3, .24], 0xe2dcc8, {j:1}), ...[-.5, -.36, -.22, -.08, .06, .19].map((y, i) => ring([0, y, 0], [.33, .39, .41, .4, .35, .27][i], .078, 0xeee9da, {flat:.95})), ...[.34, .46, .6, .72].map((y, i) => ring([0, y, 0], [.19, .23, .22, .15][i], .068, 0xeee9da, {j:1})), ball([0, .8, 0], [.14, .06, .14], 0xeee9da, {j:1}),
      ...both(s => ring([s*.1, .6, .315], .075, .012, 0x2a2622, {j:1, rot:[1.57, 0, 0], fin:1})), tube([-.03, .61, .32], [.03, .61, .32], .01, .01, [0, .015, 0], 0x2a2622, {j:1, fin:1}), ...both(s => ball([s*.1, .59, .295], [.026, .032, .02], INKY, {j:1, fin:1})), tube([-.12, .43, .3], [.12, .43, .3], .02, .02, [0, -.05, .02], 0x3a2a26, {j:1}),
      tube([.07, .41, .3], [.21, .37, .54], .03, .036, [0, 0, 0], 0x6e4426, {j:1}), ball([.215, .368, .555], [.032, .032, .025], 0xe8653a, {j:1}), ...both(s => [...[0, 1, 2].map(i => ring([s*(.17 + i*.012), -.64 - i*.12, 0], .1 - i*.006, .062, 0xeee9da)), ball([s*.22, -.98, .08], [.14, .08, .21], 0xe2dcc8)]),
      ...both(s => { const up = s > 0, h = up ? [.68, .3, .14] : [-.6, -.34, .16]; return [...[0, 1, 2, 3].map(i => { const t = i/3; return ball([s*.38 + (h[0] - s*.38)*t + s*.05*Math.sin(t*3), .08 + (h[1] - .08)*t - (up ? .1*Math.sin(t*3) : 0), h[2]*t], [.115 - i*.009, .1, .115 - i*.009], i % 2 ? 0xe2dcc8 : 0xeee9da, {j:J(s)}); }), ball([h[0], h[1] + (up ? .09 : -.09), h[2] + .02], [.085, .095, .08], 0xeee9da, {j:J(s)})]; }),
      ball([.7, .56, .2], [.12, .09, .12], 0xbfd6dc, {j:3, fin:1, taper:.35}), ...both(s => tube([.7 + s*.03, .54, .2], [.7 + s*.09, .76, .22], .012, .009, [0, 0, 0], 0x5d6268, {j:3, fin:1}))],
    [ // the peanut of 1916: shell, top hat, monocle, cane and spats
      ball([0, -.24, 0], [.33, .36, .28], 0xd9a55c), ball([0, .36, 0], [.29, .37, .26], 0xdfad66, {j:1}), ball([0, .05, 0], [.245, .2, .21], 0xd29c52), ...[-2, -1, 0, 1, 2].map(i => tube([i*.105, -.53 + Math.abs(i)*.03, .16 - Math.abs(i)*.03], [i*.075, .07, .2 - Math.abs(i)*.035], .012, .012, [i*.012, 0, .12], 0xb27c38)), ...[-.42, -.28, -.14].map(y => tube([-.3, y, .06], [.3, y, .06], .01, .01, [0, 0, .235], 0xb27c38)),
      ...both(s => ball([s*.105, .43, .225], [.055, .07, .035], W, {j:1, fin:1})), ...both(s => ball([s*.1, .425, .258], [.026, .038, .015], INKY, {j:1, fin:1})), ring([.105, .43, .265], .085, .013, 0xd8b24a, {j:1, rot:[1.57, 0, 0], fin:1}), tube([.18, .4, .25], [.24, -.02, .18], .006, .006, [.07, -.03, .05], INKY, {j:1}), smile(.235, .29, .12, .014, 0x5a2f18, .06), ...both(s => tube([s*.05, .54, .235], [s*.16, .55, .21], .012, .009, [0, .025, 0], 0x5a2f18, {j:1})),
      ball([0, .91, -.01], [.22, .24, .22], INKY, {j:1, sq:.25, fin:1, taper:.08}), ball([0, .69, -.01], [.35, .026, .33], INKY, {j:1, sq:.5, fin:1}), ball([0, .755, -.01], [.222, .045, .222], 0xe8e2d0, {j:1, sq:.3}), ...both(s => [tube([s*.13, -.52, 0], [s*.16, -.9, 0], .045, .045, [s*.03, 0, .02], INKY), ball([s*.17, -.89, .02], [.075, .07, .09], W, {sq:.7}), ball([s*.18, -.98, .09], [.1, .07, .19], INKY, {fin:1})]),
      ...arms(0, .24, .038, INKY, W, .85), tube([-.6, -.98, .3], [-.55, -.3, .2], .02, .02, [0, 0, 0], 0x4a2c18, {j:2, fin:1}), tube([-.55, -.3, .2], [-.41, -.28, .2], .02, .02, [0, .07, 0], 0x4a2c18, {j:2, fin:1})],
    [ // the dog at the gramophone, after the painting of 1898
      ball([-.26, -.5, -.04], [.3, .42, .3], W, {rot:[.12, 0, -.12], taper:-.3}), ball([-.2, .22, .06], [.24, .23, .23], W, {j:1, rot:[0, 0, -.3]}), ball([-.23, -.12, .04], [.19, .3, .19], W, {rot:[0, 0, -.1]}), ball([-.14, .13, .27], [.12, .1, .2], W, {j:1, rot:[.15, .2, -.25]}), ball([-.115, .16, .455], [.055, .045, .04], INKY, {j:1, fin:1}),
      ...both(s => ball([-.2 + s*.215, .28 - s*.09, .03], [.075, .2, .1], s < 0 ? 0x3a2a22 : 0x4a352a, {j:1, rot:[0, 0, s*.35 - .3], taper:-.25})), ball([-.3, .34, .18], [.1, .1, .08], 0x4a352a, {j:1}), ...both(s => ball([-.185 + s*.095, .265 - s*.03, .25], [.034, .04, .026], INKY, {j:1, fin:1})), tube([-.2, .065, .42], [-.06, .03, .41], .01, .01, [0, -.025, .03], INKY, {j:1}), ring([-.225, .02, .04], .175, .03, 0x7a3a24, {rot:[.15, 0, -.2], fin:1}),
      ...both(s => [tube([-.25 + s*.1, -.3, .14], [-.25 + s*.11, -.92, .2], .075, .062, [0, 0, .03], W), ball([-.25 + s*.12, -.98, .26], [.085, .06, .13], W), ball([-.26 + s*.24, -.78, .03], [.14, .2, .24], W), ball([-.26 + s*.27, -.98, .17], [.08, .06, .15], W)]), ball([-.4, -.35, -.2], [.16, .2, .13], 0x4a352a), tube([-.4, -.85, -.28], [-.75, -.7, -.35], .05, .02, [-.05, -.08, 0], W),
      ball([.5, -.87, 0], [.25, .14, .24], 0x8a5226, {sq:.25, fin:1}), ball([.5, -1.0, 0], [.29, .035, .28], 0x6b3c1a, {sq:.25, fin:1}), ball([.5, -.71, 0], [.21, .018, .21], INKY, {sq:.4, fin:1}), ball([.5, -.69, 0], [.06, .012, .06], 0xc4352c, {sq:.4}), tube([.74, -.88, 0], [.86, -.8, .06], .014, .014, [0, .03, 0], 0x6d7278, {fin:1}), tube([.6, -.72, -.1], [.76, -.12, -.16], .03, .035, [.12, 0, 0], 0x4a4e54, {fin:1}),
      ball([.48, .04, .03], [.27, .27, .27], 0xd8a83e, {fin:1, taper:.92, rot:[.35, 0, 1.0], sq:.8}), ball([.262, .186, .139], [.235, .02, .235], 0x5a3c14, {rot:[.35, 0, 1.0]}), ring([.29, .165, .125], .26, .018, 0xf0c860, {rot:[.35, 0, 1.0], fin:1})],
    [ // a soup kid of 1904: round face, round cheeks, chubby legs, a cap and a spoon
      ball([0, -.32, 0], [.31, .32, .27], 0xd23a34, {taper:-.25}), ball([0, .36, 0], [.45, .39, .39], 0xf6cdb0, {j:1}), ...both(s => ball([s*.25, .24, .27], [.13, .11, .09], 0xf09a86, {j:1})), ...both(s => ball([s*.15, .4, .36], [.05, .06, .025], INKY, {j:1, fin:1})), ...both(s => ball([s*.15 + .015, .42, .383], [.014, .016, .008], W, {j:1, fin:1})), ...both(s => tube([s*.1, .52, .355], [s*.2, .52, .33], .01, .008, [0, .025, 0], 0x7a4a28, {j:1})),
      ball([0, .3, .395], [.035, .03, .03], 0xf0a890, {j:1}), smile(.2, .37, .09, .014, 0x9a2f2c, .05), ...[-2, -1, 0, 1, 2].map(i => ball([i*.14, .66 - Math.abs(i)*.04, .24 - Math.abs(i)*.05], [.1, .075, .085], 0xd8924a, {j:1})), ...both(s => ball([s*.42, .34, -.02], [.1, .17, .13], 0xd8924a, {j:1})), ball([0, .8, -.03], [.34, .16, .33], W, {j:1, sq:.8}), ball([0, .68, -.03], [.36, .055, .34], W, {j:1, sq:.6}),
      ball([0, -.35, .12], [.22, .24, .19], W, {sq:.8}), ring([0, -.04, 0], .19, .06, W, {flat:.7}), ...both(s => [tube([s*.14, -.55, 0], [s*.15, -.86, .02], .105, .085, [0, 0, 0], 0xf6cdb0), ring([s*.15, -.86, .02], .075, .035, W), ball([s*.17, -.97, .08], [.12, .085, .18], INKY, {fin:1})]),
      ...both(s => { const up = s > 0, h = up ? [.62, .14, .16] : [-.4, -.34, .24]; return [ball([s*.3, -.12, 0], [.12, .11, .12], 0xd23a34, {j:J(s)}), tube([s*.31, -.13, .02], h, .08, .07, [s*.06, up ? -.08 : 0, 0], 0xf6cdb0, {j:J(s)}), ball(h, [.085, .09, .08], 0xf6cdb0, {j:J(s)})]; }), tube([.61, .02, .2], [.67, .5, .2], .018, .018, [0, 0, 0], 0xa8adb2, {j:3, fin:1}), ball([.68, .6, .2], [.085, .12, .03], 0xb8bdc2, {j:3, fin:1})],
    [ // the Dutch boy of 1907: a blue cap, overalls, clogs and a paintbrush
      ball([0, -.24, 0], [.28, .32, .23], 0x2f5a9a, {sq:.75}), ball([0, .42, 0], [.31, .33, .29], 0xf0c0a0, {j:1}), ball([0, -.02, 0], [.27, .14, .21], W), ...both(s => ball([s*.27, .36, -.02], [.09, .27, .2], 0xe8bc58, {j:1, taper:.15})), ball([0, .6, .2], [.25, .085, .1], 0xe8bc58, {j:1}), ball([0, .38, -.14], [.3, .3, .19], 0xe8bc58, {j:1}),
      ...eyes(.11, .46, .25, .048, .055, 0x2a5a9a), ball([0, .38, .3], [.036, .034, .04], 0xe8a488, {j:1}), smile(.28, .32, .08, .013, 0xa04a3c, .04), ...both(s => ball([s*.18, .33, .22], [.06, .045, .03], 0xf0957f, {j:1})), ball([0, .77, -.03], [.36, .13, .33], 0x274a82, {j:1, sq:.8, taper:.1}), ball([0, .68, .24], [.21, .025, .13], 0x1a2f55, {j:1, fin:1, rot:[.2, 0, 0]}), ring([0, .68, -.02], .285, .03, 0x1a2f55, {j:1}),
      ...both(s => tube([s*.13, -.1, .2], [s*.14, .1, .02], .035, .035, [0, .04, .06], 0x2f5a9a)), ...both(s => ball([s*.13, -.06, .225], [.03, .03, .015], 0xe0b84a, {fin:1})), ball([0, .1, .12], [.1, .06, .1], 0xc8372f), ball([0, -.24, .215], [.12, .1, .03], 0x274a82, {sq:.5}), ...both(s => [tube([s*.14, -.42, 0], [s*.17, -.88, 0], .125, .14, [s*.02, 0, 0], 0x2f5a9a), ball([s*.18, -.97, .08], [.12, .085, .22], 0xd9a860, {fin:1}), ball([s*.18, -.93, .29], [.05, .055, .06], 0xd9a860, {fin:1})]),
      ...both(s => { const up = s > 0, h = up ? [.58, .24, .16] : [-.52, -.36, .12]; return [tube([s*.24, .02, 0], h, .085, .07, [s*.05, up ? -.12 : .02, 0], W, {j:J(s)}), ball([h[0] + s*.01, h[1] + (up ? .07 : -.07), h[2]], [.07, .08, .065], 0xf0c0a0, {j:J(s)})]; }), tube([.6, .2, .2], [.62, .5, .2], .022, .03, [0, 0, 0], 0x9a5a2a, {j:3, fin:1}), ball([.625, .55, .2], [.085, .05, .035], 0x9da2a8, {j:3, sq:.4, fin:1}), ball([.63, .67, .2], [.085, .095, .032], W, {j:3, sq:.6, fin:2}),
      ball([-.55, -.62, .14], [.13, .13, .13], 0xd8d4c8, {j:2, sq:.3, fin:1}), ring([-.55, -.49, .14], .12, .014, 0x8b9096, {j:2, fin:1})],
    [ // the salt girl of 1914: fair hair, a short pale dress, an umbrella, and a packet pouring behind her
      ball([0, -.12, 0], [.21, .27, .18], 0xf3efe2), ball([0, .4, 0], [.29, .3, .27], 0xf6cfb4, {j:1}), ball([0, -.4, 0], [.36, .22, .32], 0xf3efe2, {taper:-.55, sq:.8}), ring([0, -.53, 0], .33, .035, 0x9fc0e0, {flat:.8}), ring([0, -.24, 0], .2, .035, 0x3f6fb8), ball([0, .5, -.08], [.33, .27, .28], 0xe9c468, {j:1}), ...both(s => [ball([s*.28, .4, .02], [.09, .13, .12], 0xe9c468, {j:1}), ball([s*.29, .24, .02], [.075, .09, .09], 0xdfb652, {j:1})]), ...[-1, 0, 1].map(i => ball([i*.13, .63 - Math.abs(i)*.03, .16 - Math.abs(i)*.03], [.1, .06, .08], 0xe9c468, {j:1})),
      ...both(s => ball([s*.1, .43, .245], [.03, .042, .02], INKY, {j:1, fin:1})), ball([0, .36, .275], [.028, .026, .028], 0xeeaa92, {j:1}), smile(.27, .29, .06, .011, 0xa8443c, .035), ...both(s => ball([s*.17, .32, .2], [.05, .036, .025], 0xf4a08c, {j:1})), ...both(s => [tube([s*.1, -.55, 0], [s*.12, -.9, 0], .06, .048, [0, 0, 0], 0xf6cfb4), ball([s*.13, -.98, .07], [.085, .065, .16], 0x3f6fb8, {fin:1})]),
      tube([.2, .06, 0], [.42, .2, .2], .06, .045, [.05, -.12, 0], 0xf3efe2, {j:3}), ball([.42, .23, .21], [.055, .06, .055], 0xf6cfb4, {j:3}), tube([.42, .08, .21], [.3, 1.16, .02], .016, .014, [0, 0, 0], 0x5a3a22, {j:3, fin:1}), ball([.31, .97, .04], [.62, .17, .55], 0x3f6fb8, {j:3, taper:-.75, rot:[0, 0, .1]}), ...both(s => tube([.31 + s*.58, .9 + s*.06, .06], [.3, 1.13, .1], .014, .01, [0, .05, .06], 0x274a82, {j:3})), tube([.33, .84, .56], [.3, 1.13, .06], .014, .01, [0, .05, .06], 0x274a82, {j:3}),
      tube([-.2, .06, 0], [-.42, -.2, .06], .06, .045, [-.04, .02, 0], 0xf3efe2, {j:2}), ball([-.44, -.23, .07], [.055, .06, .055], 0xf6cfb4, {j:2}), ball([-.52, -.28, .06], [.12, .17, .12], 0x3f6fb8, {j:2, sq:.3, rot:[0, 0, 1.9], fin:1}), ball([-.52, -.28, .06], [.123, .07, .123], W, {j:2, sq:.3, rot:[0, 0, 1.9]}), tube([-.68, -.34, .06], [-.8, -1.02, .06], .018, .035, [-.03, .06, 0], W, {j:2, fin:2}), ball([-.8, -1.03, .06], [.13, .04, .11], W, {fin:2})],
    [ // a gingerbread man, off nobody's packet: flat, iced and a bit burnt at the edges
      ball([0, -.2, 0], [.3, .4, .1], 0xb06a34, {sq:.8}), ball([0, .48, 0], [.38, .38, .105], 0xb8703a, {j:1, sq:.85}), ...both(s => ball([s*.15, .56, .1], [.05, .06, .03], INKY, {j:1, fin:1})), ball([0, .46, .11], [.045, .04, .03], 0xc8372f, {j:1, fin:1}), tube([-.19, .38, .1], [.19, .38, .1], .02, .02, [0, -.09, .01], W, {j:1, fin:1}), ...both(s => ball([s*.23, .44, .095], [.05, .04, .02], 0xe58a86, {j:1})), ...[-3, -2, -1, 0, 1, 2, 3].map(i => ball([i*.085, .79 - i*i*.017 + (i % 2 ? .025 : 0), .085], [.05, .04, .025], W, {j:1, fin:1})),
      ...[[0, 0xc8372f], [-.18, 0x3f9a5a], [-.36, 0xf0b83a]].map(([y, c]) => ball([0, y, .1], [.05, .05, .035], c, {fin:1})), ...both(s => ball([s*.1, .14, .1], [.09, .055, .025], 0xc8372f, {rot:[0, 0, s*.3], fin:1})),
      ...both(s => [ball([s*.18, -.66, 0], [.155, .3, .1], 0xb06a34, {sq:.8, rot:[0, 0, s*.16]}), ball([s*.22, -.9, .02], [.165, .13, .105], 0xb06a34, {sq:.8}), ...[-1, 0, 1].map(i => ball([s*.215 + i*.075, -.8 + (i ? .025 : -.02), .115], [.045, .02, .018], W, {fin:1, rot:[0, 0, i ? i*.6 : 0]}))]),
      ...both(s => { const up = s > 0, h = [s*.62, up ? .26 : -.14, 0]; return [tube([s*.2, .04, 0], h, .125, .12, [0, up ? -.05 : 0, 0], 0xb06a34, {j:J(s)}), ball(h, [.14, .14, .1], 0xb06a34, {j:J(s)}), ...[-1, 0, 1].map(i => ball([h[0] - s*.1 + (i ? .02 : -.02), h[1] + i*.075 - (up ? .02 : 0), .12], [.02, .045, .016], W, {j:J(s), fin:1}))]; })],
    [ // a dough baker, made up here: a risen loaf of a body, raisin eyes, a checked apron, flour and a rolling pin
      ball([0, -.36, 0], [.47, .44, .4], 0xeed9ae, {taper:-.12}), ball([0, .32, .02], [.4, .33, .35], 0xf0ddb4, {j:1}), ball([.05, .64, 0], [.27, .16, .25], 0xe6c88e, {j:1, rot:[0, 0, .2]}), ball([.17, .8, 0], [.13, .1, .13], 0xdfb974, {j:1, rot:[0, 0, .5]}), ...both(s => ball([s*.15, .4, .32], [.05, .04, .035], 0x3a2030, {j:1})), ball([0, .31, .37], [.07, .055, .06], 0xe2bd80, {j:1}), smile(.2, .36, .15, .018, 0x7a4a2c, .05), ...both(s => ball([s*.27, .27, .25], [.07, .05, .03], 0xe9b088, {j:1})),
      ...both(s => tube([s*.09, .53, .32], [s*.23, .5, .28], .022, .014, [0, .03, 0], 0xb08348, {j:1})), ball([0, -.36, .14], [.35, .3, .29], 0x4f8a5c, {sq:.7}), ring([0, -.14, 0], .425, .025, 0x35663f), ball([0, -.42, .42], [.15, .1, .03], 0x6fae7c, {sq:.5}), tube([-.13, -.345, .44], [.13, -.345, .44], .012, .012, [0, 0, .01], W), ...both(s => ball([s*.09, -.11, .41], [.085, .055, .03], 0x35663f, {rot:[0, 0, s*.3]})),
      ...both(s => [tube([s*.2, -.7, 0], [s*.22, -.88, .03], .14, .13, [0, 0, 0], 0xeed9ae), ball([s*.24, -.96, .1], [.16, .1, .2], 0xe6c88e)]), ...both(s => { const up = s > 0, h = up ? [.68, .16, .16] : [-.58, -.3, .24]; return [tube([s*.36, -.08, 0], h, .12, .1, [s*.06, up ? -.1 : .02, 0], 0xeed9ae, {j:J(s)}), ball([h[0], h[1] + (up ? .05 : -.03), h[2]], [.125, .12, .11], 0xf0ddb4, {j:J(s)})]; }),
      tube([.5, .22, .28], [.9, .3, .28], .075, .075, [0, 0, 0], 0xc98a4e, {j:3, fin:1}), ...both(s => tube([.7 + s*.19, .26 + s*.038, .28], [.7 + s*.33, .26 + s*.066, .28], .028, .032, [0, 0, 0], 0x8a5226, {j:3, fin:1}))],
    [ // a circus clown, made up here: red tufts, a bald crown, a tiny hat, a ruff, and a yellow suit with blue spots
      ball([0, -.28, 0], [.39, .42, .34], 0xf6c62e, {taper:-.2}), ball([0, .46, 0], [.29, .34, .28], 0xf8ecdc, {j:1}), ...both(s => [ball([s*.33, .52, -.04], [.16, .17, .16], 0xd8401f, {j:1, fin:2}), ball([s*.39, .67, -.05], [.11, .11, .11], 0xe0521f, {j:1, fin:2}), ball([s*.38, .37, -.05], [.11, .1, .11], 0xc83a1c, {j:1, fin:2})]), ...both(s => ball([s*.11, .56, .215], [.075, .13, .035], 0x5ab0d8, {j:1})), ...both(s => ball([s*.105, .54, .25], [.034, .045, .02], INKY, {j:1, fin:1})),
      ball([0, .43, .31], [.09, .085, .085], 0xd22a2a, {j:1, fin:1}), ball([0, .28, .215], [.18, .09, .07], W, {j:1}), tube([-.14, .3, .25], [.14, .3, .25], .024, .024, [0, -.07, .04], 0xb8323a, {j:1, fin:1}), ball([.09, .86, .02], [.1, .1, .1], 0x3f9a6a, {j:1, sq:.4, rot:[0, 0, -.25]}), ball([.07, .785, .02], [.17, .02, .17], 0x3f9a6a, {j:1, rot:[0, 0, -.25]}), ring([0, .13, 0], .24, .1, W, {flat:.4}), ring([0, .1, 0], .3, .06, 0x5ab0d8, {flat:.4}),
      ...[[-.2, -.1, .24], [.17, -.16, .28], [-.05, -.35, .335], [-.27, -.42, .235], [.25, -.44, .25], [.03, -.58, .29]].map(q => ball(q, [.07, .07, .03], 0x2f5fc0, {rot:[0, q[0]*2, 0]})), ...both(s => [tube([s*.18, -.6, 0], [s*.22, -.86, 0], .16, .17, [0, 0, 0], 0xf6c62e), ring([s*.22, -.86, 0], .12, .035, 0x5ab0d8), ball([s*.27, -.97, .17], [.16, .1, .32], 0x3f9a6a, {fin:1, rot:[0, s*.25, 0]})]),
      ...both(s => { const up = s > 0, h = up ? [.64, .22, .12] : [-.56, -.32, .14]; return [tube([s*.28, 0, 0], h, .12, .12, [s*.05, up ? -.12 : .03, 0], 0xf6c62e, {j:J(s)}), ring(h, .095, .035, 0x5ab0d8, {j:J(s)}), ball([h[0] + s*.02, h[1] + (up ? .13 : -.12), h[2]], [.1, .115, .09], W, {j:J(s), fin:1})]; })],
  ];
})();
const MASCOT_PARTS = Math.max(...MASCOTS.map(m => m.length));
// where the shoulders and the neck are, which arms and heads turn about
const MASCOT_JOINTS = MASCOTS.map(m => { const arm = j => (m.find(p => p[14] === j) || [0, 0, 0]), a = arm(2), b = arm(3); return [a[0], a[1], b[0], b[1]]; });
// the parts as numbers for the shader to look up (uTable, 12-render.js), a row a character: four texels a part, then the shoulders.
// Written out in the shader instead, they made it three times slower to load
const MASCOT_TABLE = (() => {
  const w = MASCOT_PARTS*4 + 1, px = new Float32Array(w*MASCOTS.length*4);
  MASCOTS.forEach((m, c) => { for(let i = 0; i < MASCOT_PARTS; i++) px.set(m[i] || [0, 0, 0, -1], (c*w + i*4)*4); px.set(MASCOT_JOINTS[c], (c*w + w - 1)*4); });
  return {w, h: MASCOTS.length, px};
})();
SCENES.mascots = {
  name:'Mascots', kind:'2d', group:'forms', bg:true, table:MASCOT_TABLE,
  params:[
    ['who','Mascot: ' + MASCOT_NAMES.join(' · '),0,20,1,0,I], ['weird','Clean → weird',0,1.5,.01,0],
    ['crowd','How many in a row',1,21,1,1,I], ['gap','Space between them',.4,2.5,.01,1.35], ['cross','Cross with the next one',0,1,.01,0], ['other','How far on the next one is',1,20,1,1,I], ['stand','Stand under their feet',0,1,1,1,B],
    ['twist','Weird: wrung',0,2,.01,.6], ['melt','Weird: melting',0,2,.01,.7], ['lumps','Weird: lumps',0,2,.01,.5], ['grow','Weird: parts swell and shrink',0,2,.01,.8], ['roam','Weird: parts wander off',0,2,.01,.25], ['slices','Weird: cut and slid',0,2,.01,.2], ['pull','Weird: pulled into threads',0,2,.01,.25], ['extra','Weird: extra eyes',0,60,1,24,I], ['skin','Weird: colours run',0,2,.01,.7], ['seed','Weird: number',0,99,1,3,I],
    ['bounce','Bounce',0,1,.01,.5], ['bounces','Bounces / loop',1,16,1,4,I], ['wave','Wave',0,1.5,.01,.6], ['nod','Head tilts',0,1,.01,.5], ['ooze','Weirdness crawls',0,1,.01,.5], ['oozeCycles','Crawls / loop',1,6,1,1,I],
    ['scale','Size',.3,2,.01,.72], ['yaw','Turn angle',-3.142,3.142,.01,.3], ['tilt','Tilt',-1.571,1.571,.01,.08], ['persp','Perspective',0,1,.01,.45], ['turns','Turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.35], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['own','Own colours → palette',0,1,.01,0], ['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['toon','Flat cartoon shading',0,1,.01,0], ['gloss','Gloss',0,2,.01,.8], ['shadow','Shadows and dark creases',0,1,.01,.7], ['lens','Blur what is far from the front',0,1,.01,0], ['glow','Glow',0,2,.01,0],
  ],
  groups:{who:'Shape', weird:'Shape', crowd:'Layout', gap:'Layout', cross:'Shape', other:'Shape', stand:'Layout', twist:'Details', melt:'Details', lumps:'Details', grow:'Details', roam:'Details', slices:'Details', pull:'Details', extra:'Details', skin:'Details', seed:'Details',
    bounce:'Animation', bounces:'Animation', wave:'Animation', nod:'Animation', ooze:'Animation', oozeCycles:'Animation', scale:'Layout', yaw:'Layout', tilt:'Layout', persp:'Layout', turns:'Animation', sway:'Animation', swayCycles:'Animation',
    own:'Colour & shading', colSpan:'Colour & shading', offset:'Colour & shading', toon:'Colour & shading', gloss:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading', glow:'Colour & shading'},
  mesh:[
    {rows:34, cols:30, sunCols:18, count: p => Math.round(+p.crowd)*MASCOT_PARTS},
    {rows:16, cols:18, sunCols:10, count: p => Math.round(+p.crowd)*Math.round(+p.extra)},      // the extra eyes, which stay shut away until it is weird (motion can take it there)
    {rows:30, cols:56, sunCols:30, count: p => +p.stand ? Math.round(+p.crowd) : 0},
  ],
  points:{keys:['crowd', 'extra', 'stand'], cpu:[], count: () => [1, 1]},
  glsl: `
float hs(float h, float salt){ return fract(sin(h*917.3 + salt*61.7 + u_seed*3.71)*43758.5453); }
float cyc(float n){ return T*floor(n + .5); }
float meshSize(){ return (1.35 + .5*(floor(u_crowd + .5) - 1.)*u_gap + .5*u_weird)*u_scale; }
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){ q = vec2(0.); size = 1.; col = vec4(0.); return false; }
#endif
#endif
#ifdef MESH_VS
out vec3 vN, vP, vC, vQ; flat out vec4 vM; out vec2 vU;              // vC: its own colour, vQ: the place on the toy before any warp, vM: finish, character, part
uniform highp sampler2D uTable;
// part i of character c, as listed above
bool partOf(int c, int i, out vec4 A, out vec4 B, out vec4 C, out vec4 D){ A = texelFetch(uTable, ivec2(i*4, c), 0); B = texelFetch(uTable, ivec2(i*4 + 1, c), 0); C = texelFetch(uTable, ivec2(i*4 + 2, c), 0); D = texelFetch(uTable, ivec2(i*4 + 3, c), 0); return A.w > -.5; }
vec4 shoulders(int c){ return texelFetch(uTable, ivec2(${MASCOT_PARTS*4}, c), 0); }
vec3 toView(vec3 X){ X *= u_scale; X.xz = rot(u_yaw + cyc(u_turns) + u_sway*.45*sin(cyc(u_swayCycles)))*X.xz; X.yz = rot(u_tilt)*X.yz; return X; }
vec3 seen(vec3 P, vec3 N){ vP = gMeshAt = toView(P); vN = toView(N)/u_scale; float k = 1./max(.3, 1. - vP.z*u_persp*.5); return vec3(vP.xy*k, vP.z*k); }
vec3 none(){ vN = vec3(0., 0., 1.); vP = vC = vQ = vec3(0.); vM = vec4(0.); vU = vec2(0.); gMeshAt = vec3(0., 0., -9.); return vec3(9., 9., -9.); }
mat3 turn3(vec3 r){ vec3 c = cos(r), s = sin(r); return mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.)*mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y)*mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x); }
float pw(float x, float e){ return sign(x)*pow(abs(x), e); }
// a place on a part: u from one end to the other, a round it
vec3 onPart(vec4 A, vec4 B, vec4 C, float u, float a){
  if(A.w < .5){ float q = (u - .5)*PI, y = pw(sin(q), C.w), r = pow(max(cos(q), 0.), C.w)*(1. + B.w*y); return A.xyz + turn3(C.xyz)*(vec3(sin(a)*r, y, cos(a)*r)*B.xyz); }
  if(A.w < 1.5){                                                     // a tube, its ends rounded inside its own length
    float r = mix(C.w, B.w, u), e = .14, s = clamp((u - e)/(1. - 2.*e), 0., 1.), cap = u < e ? 1. - u/e : u > 1. - e ? 1. - (1. - u)/e : 0.; vec3 d = B.xyz - A.xyz, t = normalize(d + C.xyz*(4. - 8.*s)), x = normalize(cross(t, vec3(.21, .17, .96))), y = cross(t, x);
    return A.xyz + d*s + C.xyz*4.*s*(1. - s) + t*r*sin(cap*PI*.5)*(u < .5 ? -1. : 1.) + (x*cos(a) + y*sin(a))*r*cos(cap*PI*.5);
  }
  float w = u*TAU; return A.xyz + turn3(C.xyz)*vec3(sin(w)*(B.x + B.y*cos(a)), B.y*B.z*sin(a), cos(w)*(B.x + B.y*cos(a)));
}
float hop(float f){ return abs(sin(cyc(u_bounces)*.5 + f*.7)); }
// heads tilt, arms wave, the whole of it squashes as it lands
vec3 moved(vec3 P, float joint, vec4 S, float f){
  if(joint > 2.5){ vec2 o = S.zw; P.xy = rot(-u_wave*(.35 + .35*sin(cyc(u_bounces) + f)))*(P.xy - o) + o; } else if(joint > 1.5){ vec2 o = S.xy; P.xy = rot(u_wave*.2*sin(cyc(u_bounces) + f + 1.))*(P.xy - o) + o; }
  if(joint > .5 && joint < 1.5){ vec2 o = vec2(0., .1); P.xy = rot(u_nod*.16*sin(cyc(max(1., floor(u_bounces*.5))) + f*1.3))*(P.xy - o) + o; }
  float h = hop(f), sq = u_bounce*.14*(.5 - h); P.xz *= 1. + sq; P.y = -1.06 + (P.y + 1.06)*(1. - sq) + u_bounce*.16*h; return P;
}
// what the slider does to a finished figure
vec3 warped(vec3 P, float f){
  float w = u_weird, go = cyc(u_oozeCycles) + f*2.; if(w < .002) return P; vec3 o = P; float live = u_ooze;
  P += normalize(P*vec3(1., .6, 1.) + 1e-4)*w*u_lumps*.3*(vnoise3(P*2.1 + u_seed*1.7 + live*.35*vec3(sin(go), cos(go), 0.)) - .42);
  float an = w*u_twist*(1.7*(P.y - .4) + .5*live*sin(go + P.y*2.)); P.xz = rot(an)*P.xz; P.x += w*u_twist*.12*sin(P.y*3.3 + 1.2*live*sin(go) + u_seed);
  if(u_slices > .001){ float n = 9., k = floor(P.y*n), h = hs(k, 5. + f); P.x += w*w*u_slices*.7*(h - .5)*step(.45, hs(k, 6.))*(1. - live + live*cos(go + h*TAU)); }
  if(u_pull > .001){ float k = vnoise3(vec3(P.y*8., u_seed, f)); P.x += w*w*u_pull*2.2*pow(max(0., k - .55), 1.3)*sign(P.x + .02)*(1. + .5*live*sin(go + P.y*4.)); }
  if(u_melt > .001){                                                 // it runs down in tongues, and spreads where it lands
    float t = pow(vnoise3(vec3(P.x*3.6, u_seed + f*3., P.z*3.6)), 1.6), drop = w*u_melt*(.12 + 1.15*t)*(.75 + .25*live*sin(go + t*6.))*smoothstep(-1.2, .9, P.y); P.y -= drop; float under = max(0., -1.02 - P.y); P.xz *= 1. + under*1.5; P.y = max(P.y, -1.05 + .03*t); P.xz *= 1. + .22*w*u_melt*smoothstep(-.6, -1.05, P.y);
  }
  return P;
}
vec3 spot(float f){ return vec3((f - .5*(floor(u_crowd + .5) - 1.))*u_gap, 0., -.06*mod(f, 2.)); }
vec3 colourOf(float hex, float f){ vec3 c = vec3(floor(hex/65536.), mod(floor(hex/256.), 256.), mod(hex, 256.))/255.; float l = dot(c, vec3(.3, .55, .15)); return mix(c, pal(u_offset + u_colSpan*(l*.85 + .13*fract(hex*.00137) + .07*f))*smoothstep(-.05, .3, l), u_own); }
vec3 meshAt(int id, vec2 uv, float count){
  int n = int(u_crowd + .5); float f = float(gPart == 0 ? id/${MASCOT_PARTS} : id % n); int who = (int(u_who + .5) + int(f)) % ${MASCOTS.length};
  if(gPart == 2){                                                    // a round stand with a soft edge
    float u = uv.x, a = uv.y*TAU, r = u < .45 ? u/.45*.68 : u < .75 ? .68 + .04*sin((u - .45)/.3*PI*.5) : .72, y = u < .45 ? 0. : u < .75 ? -.04*(1. - cos((u - .45)/.3*PI*.5)) : -.04 - (u - .75)/.25*.1; vec3 N = u < .45 ? vec3(0., 1., 0.) : normalize(vec3(sin(a), u < .75 ? 1. - (u - .45)/.3 : 0., cos(a))); r *= min(1., u_gap*.72);
    vQ = vec3(sin(a)*r, y, cos(a)*r); vU = uv; vM = vec4(5., f, 0., 0.); vC = pal(u_offset + .37 + .19*f)*.55 + .4; return seen(vQ + vec3(0., -1.07, 0.) + spot(f), N);
  }
  if(gPart == 1){                                                    // an eye where no eye should be: somewhere on a ball round the head or the body
    float g = float(id/n), h = hs(g, 21. + f), y = hs(g, 22. + f)*2. - 1., a = h*TAU, big = (.03 + .1*pow(hs(g, 23. + f), 3.))*min(1., u_weird*1.6*smoothstep(0., .6, u_weird*1.4 - .5*hs(g, 24. + f))); if(big < .004) return none(); vec3 z = vec3(sin(a)*sqrt(1. - y*y), y, abs(cos(a))*sqrt(1. - y*y) + .15); bool top = g < .5 || hs(g, 25.) < .7; vec3 C = moved((top ? vec3(0., .42, 0.) + z*vec3(.43, .4, .4) : vec3(0., -.2, 0.) + z*vec3(.32, .38, .28)), top ? 1. : 0., vec4(0.), f); vec3 C1 = warped(C, f), out1 = normalize(warped(C + z*.03, f) - C1 + z*.01);
    float q = (uv.x - .5)*PI, b = uv.y*TAU; vec3 look = normalize(out1 + .35*vec3(sin(T + g*2.), cos(T + g), 1.)), x = normalize(cross(look, vec3(.12, .9, .31))), yy = cross(look, x), N = look*sin(q) + (x*cos(b) + yy*sin(b))*cos(q); vQ = N; vU = vec2(sin(q), b); vM = vec4(6., f, g, 0.); vC = pal(u_offset + hs(g, 26.)); return seen(C1 + N*big + spot(f), N);
  }
  int i = id % ${MASCOT_PARTS}; vec4 A, B, C, D, S = shoulders(who); bool here = false;
  // its own part, or halfway to the same part of another character
  vec4 a0, b0, c0, d0; float x = clamp(u_cross, 0., 1.); for(int k = 0; k < 2; k++){
    if(k == 1 && x < .002) break; int c = k == 0 ? who : (who + int(u_other + .5)) % ${MASCOTS.length}; vec4 q1, q2, q3, q4; bool got = partOf(c, i, q1, q2, q3, q4); if(!got) continue;
    if(k == 0){ A = q1; B = q2; C = q3; D = q4; here = true; } else if(here && abs(A.w - q1.w) < .5){ A = mix(A, q1, x); B = mix(B, q2, x); C = mix(C, q3, x); if(hs(float(i), 31.) < x) D = q4; S = mix(S, shoulders(c), x); } else if(!here || hs(float(i), 32.) < x){ A = q1; B = q2; C = q3; D = q4; if(!here) B *= x; here = true; }
  }
  if(!here) return none();
  float p = float(i) + f*51., w = u_weird, grow = i < 2 ? 1. + .35*w*u_grow*(hs(p, 1.) - .5) : max(.25, 1. + w*u_grow*(2.6*pow(hs(p, 2.), 2.5) - .55)); vec3 off = i < 1 ? vec3(0.) : w*u_roam*(vec3(hs(p, 3.), hs(p, 4.), hs(p, 5.)) - .5)*vec3(1.1, .9, .7);
  if(A.w < .5) B.xyz *= grow; else if(A.w < 1.5){ B.w *= grow; C.w *= grow; B.xyz += off; } else B.xy *= mix(1., grow, .5); A.xyz += off;
  float a = uv.y*TAU, u = A.w > 1.5 ? uv.x : clamp(uv.x, .004, .996), e = .008; vec3 Q[5]; for(int k = 0; k < 5; k++){ vec3 q = onPart(A, B, C, u + (k == 1 ? e : k == 2 ? -e : 0.), a + (k == 3 ? .02 : k == 4 ? -.02 : 0.)); if(k == 0) vQ = q; Q[k] = warped(moved(q, D.z, S, f), f); }
  vec3 N = normalize(cross(Q[3] - Q[4], Q[1] - Q[2]) + 1e-10); if(A.w > .5 && A.w < 1.5) N = -N*sign(dot(N, vec3(1e-9)) + 1.);
  vec3 mid = A.w < .5 ? A.xyz : A.w < 1.5 ? mix(A.xyz, B.xyz, clamp((u - .14)/.72, 0., 1.)) + C.xyz*4.*clamp((u - .14)/.72, 0., 1.)*(1. - clamp((u - .14)/.72, 0., 1.)) : A.xyz + turn3(C.xyz)*vec3(sin(u*TAU), 0., cos(u*TAU))*B.x; mid = warped(moved(mix(vQ, mid, .3), D.z, S, f), f); if(dot(N, Q[0] - mid) < 0.) N = -N;
  vU = vec2(uv.x, a); vM = vec4(D.y, f, p, w); vC = colourOf(D.x, f); return seen(Q[0] + spot(f), N);
}
#endif
#ifdef MESH_FS
in vec3 vN, vP, vC, vQ; flat in vec4 vM; in vec2 vU;
void meshCut(){}
vec4 meshShade(){
  vec3 V = normalize(vec3(0., 0., 2.2) - vP), N = normalize(vN); if(dot(N, V) < 0.) N = -N; vec3 c = vC; float fin = floor(vM.x + .5), shine = fin == 1. ? 1. : .4, sharp = fin == 1. ? 140. : 50.;
  if(fin == 2.){ vec3 q = vQ*vec3(95., 60., 95.); float n = vnoise3(q); N = normalize(N + .34*(vec3(vnoise3(q + 7.), n, vnoise3(q + 19.)) - .5)); c *= .92 + .16*n; c += .1*pow(1. - abs(dot(N, V)), 2.); shine = .04; }
  if(fin == 3.) c = mix(c, mix(vec3(.78, .13, .17), pal(u_offset + .1), u_own), step(.5, fract(vU.y/TAU*9. + .25)));
  if(fin == 4.) c *= mix(.72, 1.08, step(.5, fract(vU.x*6.)));
  if(fin == 5.){ float r = length(vQ.xz); c *= 1. - .12*step(abs(r - .6), .012); shine = .25; }
  if(fin == 6.){ float q = acos(clamp(vU.x, -1., 1.)); c = q < .32 ? vec3(.02) : q < .62 ? c*(.75 + .3*sin(vU.y*19.)) : q < .68 ? vec3(.12) : vec3(.96, .94, .9) - vec3(.0, .3, .3)*smoothstep(1.2, 2.2, q); shine = 1.4; sharp = 200.; }
  // the colours let go of their parts and run
  float run = fin < 4.5 ? clamp(vM.w*u_skin, 0., 1.5) : 0.; if(run > .001){ vec3 q = vQ*1.7 + u_seed; float n = vnoise3(q + 1.4*vnoise3(q*1.6 + vec3(0., u_ooze*sin(cyc(u_oozeCycles)), 0.))), b = fract(n*5. + vQ.y*.8); vec3 k = pal(u_offset + floor(n*5. + vQ.y*.8)*.19 + .1); c = mix(c, mix(k, c.brg, .35), smoothstep(1.15 - run*.75, 1.2 - run*.75, vnoise3(vQ*2.3 + 9. + u_seed) + .25*b)); c *= 1. - .5*min(1., run)*smoothstep(.06, .0, min(b, 1. - b)); }
  vec3 base = pow(max(c, .004), vec3(2.2)); float nl = dot(N, SUN), nv = clamp(dot(N, V), 0., 1.); vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow); float lit = max(nl, 0.)*sun.x; lit = mix(lit, smoothstep(.16, .22, lit)*.62 + .2*smoothstep(.6, .64, lit), u_toon);
  vec3 o = base*(vec3(2.5, 2.4, 2.25)*lit + mix(vec3(.42, .4, .46), vec3(.86, .88, .95), .5 + .5*N.y)*mix(1., .85, u_toon) + .45*max(0., dot(N, normalize(vec3(.85, .1, -.3))))*(1. - u_toon)); vec3 R = reflect(-V, N), Hh = normalize(SUN + V);
  float win = smoothstep(.5, .62, dot(R, normalize(vec3(-.42, .72, .55)))); o += u_gloss*shine*(win*(.1 + .6*pow(1. - nv, 4.)) + .5*pow(max(dot(N, Hh), 0.), sharp)*sun.x*mix(1., 2., u_toon) + .12*pow(1. - nv, 4.));
  o *= 1. - .85*u_toon*smoothstep(.34, .26, nv); o = o/(1. + o*.32); return vec4(pow(max(o, 0.)*1.12, vec3(1./2.2)), 1.);
}
#endif
#ifndef POINTS_VS
#ifndef MESH_FS
vec3 soft(vec2 st, float lod){ vec2 e = exp2(lod)/uRes; vec3 c = vec3(0.); for(int i = 0; i < 9; i++){ vec2 o = vec2(i % 3, i/3) - 1.; c += textureLod(uPts, st + o*e*.8, lod).rgb*(o.x == 0. ? 2. : 1.)*(o.y == 0. ? 2. : 1.); } return c/16.; }
vec3 image(vec2 p){
  vec2 st = ((p*uZoom - uShift)*uRes.y/uRes + 1.)*.5; vec4 a = textureLod(uPts, st, 0.); float l = log2(max(uRes.y, 64.)/1080.); vec3 x = a.rgb; if(u_glow > .001){ vec3 g = soft(st, max(l + 4., 0.))*.4 + soft(st, max(l + 6., 0.))*.6; x += u_glow*.7*g*g*(1. - x*.6); }
  vec4 c = vec4(background(gl_FragCoord.xy/uRes), 1.); return bgDone(vec4(c.rgb*(1. - a.a) + x, 1. - a.a));
}
#endif
#endif
`
};
