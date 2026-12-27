/* The symbol alphabet: 80 icons in flat colour with one ink line, for any 2D scene to include (glsl: SYMBOL_LIB + `...`).
   Set syCol (the picture so far), syPx (a pixel, in symbol units) and syLw (half the ink line's width, SY_LW at its
   normal weight), then call syDraw(k, u, a, b, c, lid, look): symbol k in the square u from -1 to 1, in three colours.
   It paints straight onto syCol, so the background's share in .a stays right over a clear ground.

   The icons are drawn with curves on a 100 x 100 sheet, y down, and baked once into a texture (bindIcons) as a distance
   to the ink and flat colour masks, so they stay sharp at any size and the line can change weight. What an icon is made of,
   painted in order:
     'a: path'      a shape in colour a (b, c; p paper, k ink) with an ink outline
     'a- path'      the same with no outline
     'b> path'      a colour, or a line, kept inside the last outlined shape
     'a=9: path'    a tube 9 wide along the path; 'a=9- path' has no outline
     'l: path'      an ink line; 'h: path' a heavy one
     a '|' after the colour also draws it mirrored left to right, and '*6' draws it six times round the middle
   A path is SVG path data, plus O cx cy r [ry tilt from to] (an ellipse, or a part of one, in degrees), R x y w h [corner]
   and S points cx cy outer inner [tilt] (a star). '@20' turns the whole icon. eye: [x, y, half width, half height, iris]
   is a live eye, painted last, that blinks and looks around.
   To keep the set clean: one line weight, round corners, nothing thinner than the line, and everything within 6 to 94.

   Families are runs of the list: mystic 0-7, garden 7-11 (they share the moth), night sky 12-18, pop 19-23, then
   eights of faces, creatures, things, food and letters, and sixteen occult ones. A saved look keeps its symbols only
   while its family's run stays the same, so new symbols go on the end. */
const blockLetter = d => [`b=17: ${d.replace(/([MLCO])|(-?[\d.]+) (-?[\d.]+)/g, (m, c, x, y) => c || `${+x + 6} ${+y + 6}`)}`, `a=17: ${d}`];
const ICONS = [
  // mystic
  ['Eye', ['l: M50 25 V11 M31 29 L25 17 M69 29 L75 17 M15 39 L7 29 M85 39 L93 29'], [50, 57, 42, 23, 'a']],
  ['Hand', ['a=13f: M30 60 V30 M45 58 V16 M60 58 V18 M75 60 V32 M31 78 L14 60 M30 58 H75 V74 C75 84 66 87 53 87 C40 87 32 84 30 76Z'], [53, 68, 15, 9, 'b']],
  ['Key', ['@35', 'a=9: O50 24 15 M50 39 V92 M50 72 H65 M50 88 H69', 'b: R40 39 20 9 3']],
  ['Pyramid', ['a: M50 10 L93 86 H7Z', 'b> M50 0 L98 90 H50Z', 'l> M0 68 H100 M36 68 V90 M64 68 V90'], [50, 49, 14, 9, 'c']],
  ['Heart', ['a: M50 90 C20 68 7 52 7 34 C7 19 18 10 30 10 C39 10 46 15 50 23 C54 15 61 10 70 10 C82 10 93 19 93 34 C93 52 80 68 50 90Z', 'p=5- M18 35 C18 27 23 21 30 20'], [50, 49, 20, 11, 'b']],
  ['Hourglass', ['p: M27 16 H73 C73 36 55 43 55 50 C55 57 73 64 73 84 H27 C27 64 45 57 45 50 C45 43 27 36 27 16Z', 'a> M20 29 H80 L52 51 V66 L80 88 H20 L48 66 V51Z', 'b: R18 8 64 11 4', 'b: R18 81 64 11 4']],
  ['Flame', ['a: M54 6 C56 24 84 36 84 62 C84 81 69 94 50 94 C31 94 16 81 16 62 C16 48 26 40 30 27 C34 34 37 40 42 43 C40 29 44 15 54 6Z', 'b: M50 50 C54 60 67 63 67 76 C67 85 60 89 50 89 C40 89 33 85 33 76 C33 65 46 62 50 50Z']],
  ['Moth', ['l| M52 34 C54 22 60 15 68 13', 'b| M53 52 C70 50 85 60 81 74 C76 90 57 86 51 66Z', 'a| M52 42 C58 22 78 12 94 18 C96 38 82 56 53 56Z', 'c| O77 34 7.5', 'c=12: M50 39 V73']],
  // garden
  ['Mushroom', ['p: M38 54 H62 C60 68 62 80 69 91 H31 C38 80 40 68 38 54Z', 'a: M7 53 C7 28 25 10 50 10 C75 10 93 28 93 53 C93 60 88 61 82 61 H18 C12 61 7 60 7 53Z', 'b> O50 30 10', 'b> O22 45 7', 'b> O78 45 7']],
  ['Flower', ['a*8: O50 23 11 17', 'b: O50 50 15', 'c- O50 50 6']],
  ['Leaf', ['@35', 'a: M50 6 C80 26 82 58 50 82 C18 58 20 26 50 6Z', 'b> M50 0 H100 V100 H50Z', 'l: M50 28 V95', 'l> M50 48 L70 32 M50 64 L74 46 M50 48 L30 32 M50 64 L26 46']],
  ['Cherries', ['l: M30 60 C32 40 44 23 60 13 M71 64 C71 42 68 26 60 13', 'b: M60 13 C70 3 86 5 94 17 C82 28 67 27 60 13Z', 'a: O29 72 19', 'a: O72 75 18', 'p=5- M18 70 C18 65 21 61 25 60', 'p=5- M62 73 C62 69 64 66 68 64']],
  // night sky
  ['Moon', ['a: M60 9 A42 42 0 1 0 91 62 A35 35 0 1 1 60 9Z', 'b: S5 74 33 17 8']],
  ['Sun', ['b: S14 50 50 44 30', 'a: O50 50 27', 'k- O41 46 3.4', 'k- O59 46 3.4', 'l: M39 56 C43 64 57 64 61 56']],
  ['Star', ['b: S4 50 50 32 13 45', 'a: S4 50 50 45 13', 'p: O50 50 7']],
  ['Bolt', ['a: M60 6 L18 56 H43 L36 94 L83 39 H55Z']],
  ['Planet', ['b=8: O50 50 43 14 -20', 'a: O50 50 27', 'c> M10 58 L90 29 V40 L10 69Z', 'b=8: O50 50 43 14 -20 -4 184']],
  ['Comet', ['c=9: M26 44 L58 12 M58 76 L90 44', 'b=13: M42 60 L87 15', 'a: S5 34 67 29 13 -10']],
  ['Cloud', ['b=8: M31 74 L27 87 M52 74 L48 87 M73 74 L69 87', 'a: M25 63 C12 63 7 54 8 46 C9 37 17 32 26 33 C29 19 41 11 54 13 C65 15 72 23 73 32 C84 31 93 38 93 48 C93 58 85 63 76 63Z']],
  // pop
  ['Lips', ['a: M6 48 C20 38 31 24 40 24 C45 24 48 28 50 30 C52 28 55 24 60 24 C69 24 80 38 94 48 C82 68 66 78 50 78 C34 78 18 68 6 48Z', 'p: M19 48 C32 43 42 43 50 46 C58 43 68 43 81 48 C68 57 59 59 50 59 C41 59 32 57 19 48Z', 'l: M6 48 H19 M81 48 H94']],
  ['Rainbow', ['a=11: M12 78 A38 38 0 0 1 88 78', 'b=11: M23 78 A27 27 0 0 1 77 78', 'c=11: M34 78 A16 16 0 0 1 66 78', 'p=16f: M16 80 H34 M25 73 V74', 'p=16f: M66 80 H84 M75 73 V74']],
  ['Record', ['k- O50 50 44', 'a=3- O50 50 34 34 0 -70 -20', 'a=3- O50 50 34 34 0 110 160', 'a=3- O50 50 26 26 0 -70 -20', 'a=3- O50 50 26 26 0 110 160', 'b- O50 50 17', 'p- O50 50 5']],
  ['Dice', ['@12', 'a: R15 15 70 70 14', 'p- O34 34 7', 'p- O66 34 7', 'p- O50 50 7', 'p- O34 66 7', 'p- O66 66 7']],
  ['Crown', ['a: M15 80 L9 32 L31 51 L50 20 L69 51 L91 32 L85 80Z', 'b: R11 72 78 16 5', 'c: O9 28 6', 'c: O91 28 6', 'c: O50 15 7']],
  // faces
  ['Face', ['b: M10 72 C10 72 13 60 13 47 C13 24 28 8 50 8 C72 8 87 24 87 47 C87 60 90 72 90 72 C90 82 78 86 66 84 H34 C22 86 10 82 10 72Z', 'a: M40 72 H60 V93 H40Z', 'a: M27 46 C27 40 30 36 36 34 C46 32 56 28 62 21 C68 28 73 36 73 48 C73 68 62 82 50 82 C38 82 27 68 27 46Z', 'c> M50 0 H100 V100 H50Z', 'l: M33 50 C36 55 42 55 45 50 M55 50 C58 55 64 55 67 50', 'k- M40 67 C44 62 48 64 50 65 C52 64 56 62 60 67 C56 74 44 74 40 67Z']],
  ['Skull', ['p: M50 8 C75 8 91 24 91 46 C91 59 85 67 75 71 V84 C75 89 72 92 67 92 H33 C28 92 25 89 25 84 V71 C15 67 9 59 9 46 C9 24 25 8 50 8Z', 'a: O32 47 12', 'a: O68 47 12', 'k- M50 59 L56 69 H44Z', 'l: M41 81 V92 M50 81 V92 M59 81 V92']],
  ['Ear', ['a: M26 42 C24 20 38 7 55 7 C75 7 85 22 83 40 C81 56 70 60 66 72 C62 86 54 94 43 93 C31 92 27 82 30 70 C32 60 27 54 26 42Z', 'l: M40 42 C39 28 46 20 56 20 C67 20 72 29 70 39 C68 50 56 52 53 63 C52 68 48 70 44 68', 'b: O42 82 6']],
  ['Tooth', ['p: M28 9 C38 9 42 15 50 15 C58 15 62 9 72 9 C87 9 93 23 89 40 C85 56 83 92 70 92 C59 92 62 62 50 62 C38 62 41 92 30 92 C17 92 15 56 11 40 C7 23 13 9 28 9Z', 'a> M78 0 H100 V100 H66 C80 70 84 36 78 0Z', 'a=5- M23 33 C22 27 25 23 30 22']],
  ['Pointing hand', ['a=14f: M36 44 L49 27 M42 47 H86 M28 47 H54 V77 H28Z', 'a: R42 54 26 12 6', 'a: R42 66 23 12 6', 'a: R42 78 19 11 5.5', 'b: R7 36 18 54 5']],
  ['Shoe', ['a: M9 26 C17 22 25 25 29 33 C38 50 52 60 74 62 C87 63 94 70 94 82 H64 C48 82 36 71 26 58 L22 88 H13Z', 'b> M76 40 C70 56 72 74 78 90 H100 V40Z', 'l> M76 40 C70 56 72 74 78 90']],
  ['Glasses', ['l: M42 45 C46 38 54 38 58 45', 'a| R55 31 39 38 14', 'b| R62 38 25 24 8', 'p=4.5- M20 54 L28 46', 'p=4.5- M69 54 L77 46']],
  ['Mask', ['c: O50 22 8 15', 'b| O68 26 7 15 32', 'a: M50 40 C40 32 22 30 6 36 C6 60 16 78 32 78 C42 78 46 70 50 65 C54 70 58 78 68 78 C84 78 94 60 94 36 C78 30 60 32 50 40Z', 'p| O70 54 11 7 -12']],
  // creatures
  ['Bird', ['l: M45 82 V94 M58 82 V94', 'b: M78 20 L97 32 L80 42Z', 'a: M86 34 C86 21 78 12 67 12 C55 12 48 22 47 34 C45 47 28 48 6 46 C9 70 27 84 50 84 C74 84 86 64 86 34Z', 'c: M29 53 H60 C61 66 52 73 44 73 C35 73 30 64 29 53Z', 'k- O71 29 4']],
  ['Fish', ['a: M7 50 C22 24 52 18 71 43 L93 24 C88 42 88 58 93 76 L71 57 C52 82 22 76 7 50Z', 'b> M71 0 H100 V100 H71Z', 'c> M38 0 H48 V100 H38Z M56 0 H66 V100 H56Z', 'l> M71 30 V70', 'k- O24 46 4.4']],
  ['Beetle', ['l| M66 46 L83 36 V27 M70 60 H91 M66 74 L82 82 V91 M54 17 C56 10 61 7 67 7', 'b: O50 24 15 12', 'a: O50 60 26 32', 'l> M50 42 V100 M10 41 H90', 'c-| O62 55 5.5', 'c-| O61 74 5']],
  ['Snake', ['l: M80 25 H92 M88 25 L94 19 M88 25 L94 31', 'a=15: M16 86 H64 C83 86 83 62 64 62 H36 C17 62 17 38 36 38 H50', 'b> O29 86 4.5', 'b> O47 86 4.5', 'b> O65 85 4.5', 'b> O64 62 4.5', 'b> O46 62 4.5', 'b> O28 57 4.5', 'a: O61 29 20 14 -12', 'k- O66 25 3.6']],
  ['Cat', ['l| M74 68 L95 63 M74 74 L94 79', 'a: M16 12 L38 25 C46 23 54 23 62 25 L84 12 C88 26 90 40 90 54 C90 77 72 91 50 91 C28 91 10 77 10 54 C10 40 12 26 16 12Z', 'c| O68 52 9', 'k-| O68 52 3 8', 'b: M44 64 H56 L50 71Z', 'l: M50 71 C50 80 39 81 36 75 M50 71 C50 80 61 81 64 75']],
  ['Snail', ['l: M79 48 L75 30 M87 48 L92 31', 'k- O75 28 4', 'k- O92 29 4', 'a: M6 83 C6 77 11 75 18 75 H64 C71 75 71 61 73 53 C76 42 93 44 93 56 C93 76 84 90 66 90 H13 C9 90 6 88 6 83Z', 'b: O40 50 31', 'l: M42 51 C46 47 52 52 49 58 C44 67 29 62 28 50 C27 36 42 29 55 36']],
  ['Jellyfish', ['b=7: M31 52 C24 64 38 72 31 86', 'b=7: M69 52 C62 64 76 72 69 86', 'c=7: M50 52 C43 66 57 76 50 92', 'a: M10 50 C10 25 27 8 50 8 C73 8 90 25 90 50 C90 61 76 63 70 53 C65 63 55 63 50 53 C45 63 35 63 30 53 C24 63 10 61 10 50Z', 'p=5- M24 38 C26 29 32 23 40 21']],
  ['Shell', ['a: M40 84 L9 52 C4 30 23 11 50 11 C77 11 96 30 91 52 L60 84Z', 'c=10> O50 86 50', 'l> M50 86 V0 M46 86 L27 0 M54 86 L73 0 M42 86 L4 26 M58 86 L96 26', 'b: R34 78 32 13 5']],
  // things
  ['Scissors', ['p: M27 6 C24 26 38 48 52 66 L60 58Z', 'a=8: O70 79 11 M61 71 L50 58', 'p: M73 6 C76 26 62 48 48 66 L40 58Z', 'b=8: O30 79 11 M39 71 L50 58', 'c: O50 57 5']],
  ['Camera', ['b: M34 28 L39 15 H61 L66 28Z', 'a: R7 26 86 58 10', 'p: O50 55 22', 'c: O50 55 13', 'p- O45 50 4', 'p- O80 39 4.5']],
  ['Television', ['l: M50 28 L35 9 M50 28 L65 9', 'h: M29 84 L25 93 M71 84 L75 93', 'a: R7 26 86 58 11', 'p: R16 35 50 40 7', 'b> R16 35 17 40 0', 'c> R49 35 17 40 0', 'k- O79 45 4.8', 'k- O79 60 4.8']],
  ['Umbrella', ['h: M50 14 V7 M50 50 V82 C50 93 33 93 33 82', 'a: M7 54 C7 29 26 12 50 12 C74 12 93 29 93 54 C87 45 77 45 71 54 C66 45 56 45 50 54 C44 45 34 45 29 54 C23 45 13 45 7 54Z', 'b> M50 12 C36 22 29 38 29 54 V60 H71 V54 C71 38 64 22 50 12Z', 'l> M50 12 C36 22 29 38 29 56 M50 12 C64 22 71 38 71 56']],
  ['Light bulb', ['a: M50 7 C71 7 84 21 84 39 C84 55 71 60 67 73 H33 C29 60 16 55 16 39 C16 21 29 7 50 7Z', 'l: M43 73 V53 L35 43 M57 73 V53 L65 43 M43 53 H57', 'k- M41 84 H59 L55 94 H45Z', 'b: R33 71 34 16 5']],
  ['Teacup', ['l: M35 24 C29 18 41 14 35 7 M55 24 C49 18 61 14 55 7', 'b: O45 86 39 7', 'a=8: M72 44 C94 38 94 68 66 66', 'a: M12 35 H78 C78 62 66 84 45 84 C24 84 12 62 12 35Z', 'c> R0 47 100 11 0']],
  ['Clock', ['h: M29 82 L21 92 M71 82 L79 92 M50 20 V11', 'b| O74 22 13', 'a: O50 54 36', 'p: O50 54 25', 'l: M50 38 V54 L61 60']],
  ['Envelope', ['p: R7 21 86 60 7', 'l: M11 77 L42 48 M89 77 L58 48', 'a: M10 23 C8 20 92 20 90 23 L54 55 C51 57 49 57 46 55Z', 'b: O50 55 9']],
  // food
  ['Lemon', ['a: O50 50 43', 'p- O50 50 35', 'b-*8 M50 45 L40.5 22 C46 18.5 54 18.5 59.5 22Z']],
  ['Pear', ['l: M50 22 C50 15 52 10 56 7', 'b: M54 17 C62 6 76 7 83 15 C75 26 62 26 54 17Z', 'a: M50 21 C62 21 65 32 67 43 C69 54 83 58 83 73 C83 87 68 94 50 94 C32 94 17 87 17 73 C17 58 31 54 33 43 C35 32 38 21 50 21Z', 'p=5- M29 75 C28 68 31 64 36 61']],
  ['Ice cream', ['b: M25 48 H75 L50 94Z', 'l> M36 44 L68 76 M64 44 L32 76', 'c: O50 13 7', 'a: M19 46 C15 28 30 17 50 17 C70 17 85 28 81 46 C80 56 71 57 66 50 C62 59 54 59 50 52 C46 59 38 59 34 50 C29 57 20 56 19 46Z', 'p=5- M36 31 L41 34 M60 28 L56 33 M66 39 L70 36']],
  ['Egg', ['p: M34 11 C50 4 60 15 75 17 C93 20 97 40 89 53 C82 64 88 78 71 88 C55 97 46 84 32 86 C13 88 3 72 9 55 C14 42 14 20 34 11Z', 'a: O49 50 21', 'p=5- M37 48 C38 42 42 38 47 37']],
  ['Watermelon', ['@-14', 'b: M6 32 H94 C94 62 76 84 50 84 C24 84 6 62 6 32Z', 'p> M14 20 H86 C86 57 70 76 50 76 C30 76 14 57 14 20Z', 'a> M20 20 H80 C80 53 66 70 50 70 C34 70 20 53 20 20Z', 'k- O36 45 2.8 4.6', 'k- O50 55 2.8 4.6', 'k- O64 45 2.8 4.6']],
  ['Pineapple', ['b| M50 44 C60 38 62 24 76 16 C80 30 70 42 50 46Z', 'b: M50 44 C41 30 44 15 50 6 C56 15 59 30 50 44Z', 'a: O50 67 25 27', 'l> M18 48 L68 98 M36 36 L86 86 M82 48 L32 98 M64 36 L14 86']],
  ['Bottle', ['a: M42 10 H58 V29 C58 38 71 42 71 55 V86 C71 91 68 94 63 94 H37 C32 94 29 91 29 86 V55 C29 42 42 38 42 29Z', 'p> R20 57 60 22 0', 'l> M20 57 H80 M20 79 H80', 'c- O50 68 6', 'b: R38 6 24 12 4']],
  ['Carrot', ['@32', 'b| M50 32 C54 18 64 9 72 12 C74 22 64 32 50 36Z', 'b: M50 32 C43 20 45 11 50 5 C55 11 57 20 50 32Z', 'a: M50 95 C41 82 29 54 31 42 C33 32 43 30 50 30 C57 30 67 32 69 42 C71 54 59 82 50 95Z', 'l> M26 48 H44 M76 58 H56 M26 70 H46']],
  // letters
  ['A', blockLetter('M24 80 L47 18 L70 80 M33 60 L61 60')], ['R', blockLetter('M28 80 L28 18 L48 18 C71 18 71 49 48 49 L28 49 M48 49 L68 80')],
  ['K', blockLetter('M28 18 L28 80 M67 18 L30 53 M45 42 L68 80')], ['S', blockLetter('M67 28 C60 14 29 14 29 33 C29 52 68 45 68 65 C68 84 34 84 27 69')],
  ['E', blockLetter('M67 18 L30 18 L30 80 L67 80 M30 49 L60 49')], ['5', blockLetter('M65 18 L34 18 L31 45 C46 37 68 41 68 60 C68 82 38 86 27 72')],
  ['?', blockLetter('M29 34 C29 12 67 12 67 35 C67 48 48 46 48 59 M48 81 L48 81.1')], ['!', blockLetter('M47 17 L47 55 M47 81 L47 81.1')],
  // occult
  ['Pentagram', ['a: O50 50 44', 'b: O50 50 36', 'c: S5 50 50 36 13.8', 'l: M50 14 L71.2 79.1 L15.8 38.9 H84.2 L28.8 79.1Z']],
  ['Triple moon', ['a: O50 50 18', 'b| M94 22 A30 30 0 0 0 94 78 A44 44 0 0 1 94 22Z', 'c: S4 50 15 10 4', 'c: S4 50 85 10 4']],
  ['Ankh', ['a=13: O50 28 14 17 M50 46 V88 M20 54 H80']],
  ['Goat skull', ['a| M53 34 C57 6 92 2 94 32 C95 48 84 58 72 55 C82 48 82 30 72 29 C66 28 64 34 63 40Z', 'p: M34 36 C40 27 60 27 66 36 C71 46 63 56 61 68 C60 80 59 93 50 93 C41 93 40 80 39 68 C37 56 29 46 34 36Z', 'k-| O58.5 50 4 6 18', 'k-| O54 82 2 4']],
  ['Candle', ['c=7: O83 77 8', 'p: R34 46 32 38 4', 'a: M34 52 C34 47 36 46 40 46 H60 C64 46 66 47 66 52 V60 C66 67 58 67 58 60 C58 56 51 56 51 61 V67 C51 74 43 74 43 67 V60 C43 56 34 56 34 60Z', 'l: M50 45 V39', 'b: M50 6 C58 16 62 22 62 29 C62 36 57 40 50 40 C43 40 38 36 38 29 C38 22 42 16 50 6Z', 'c: R15 80 70 12 6']],
  ['Cauldron', ['h: M30 82 L25 93 M70 82 L75 93', 'c: O36 20 7', 'c: O58 15 9', 'a: M15 40 C7 60 18 88 50 88 C82 88 93 60 85 40Z', 'b: R8 32 84 13 6.5', 'p- M53 53 A13 13 0 1 0 61 72 A11 11 0 0 1 53 53Z']],
  ['Crystal ball', ['b: M29 78 H71 L79 93 H21Z', 'a: O50 45 38', 'c> M0 58 C18 48 34 66 52 58 C68 51 82 60 100 54 V100 H0Z', 'p- S4 34 24 9 3', 'p- S4 66 21 6 2'], [50, 47, 20, 12, 'b']],
  ['Tarot card', ['@-8', 'p: R19 6 62 88 8', 'a: R27 14 46 72 4', 'b: S8 50 36 18 11.5', 'c: M34 58 A16.5 16.5 0 1 0 66 58 A20 20 0 0 1 34 58Z']],
  ['Planchette', ['a: M50 95 C44 76 8 68 8 38 C8 14 34 6 50 17 C66 6 92 14 92 38 C92 68 56 76 50 95Z', 'b: O50 45 19', 'k-| O76 29 3.4', 'k- O50 76 3.4'], [50, 45, 14, 8.5, 'c']],
  ['Potion', ['p: M41 13 H59 V33 C77 38 87 51 87 65 C87 84 71 94 50 94 C29 94 13 84 13 65 C13 51 23 38 41 33Z', 'a> M0 60 C18 52 32 67 50 60 C68 53 82 65 100 58 V100 H0Z', 'p- O36 76 5', 'p- O61 82 6', 'p- O66 69 3.4', 'b: R37 6 26 12 4']],
  ['Dagger', ['@35', 'p: M41 40 H59 V74 L50 96 L41 74Z', 'c> R50 30 40 80 0', 'a: R43 12 14 26 3', 'b: O50 10 7', 'b: R24 33 52 10 5']],
  ['Ouroboros', ['a=15: O50 53 33 33 0 -55 252', 'b> O81.4 63.2 5', 'b> O69.4 79.7 5', 'b> O50 86 5', 'b> O30.6 79.7 5', 'b> O18.6 63.2 5', 'b> O18.6 42.8 5', 'b> O81.4 42.8 5', 'a: M80 30 C76 14 56 6 40 12 C34 15 35 24 42 26 C52 28 58 30 64 36Z', 'k- O54 18 3.6']],
  ["Philosopher's stone", ['a: O50 50 44', 'b: M50 10 L84.6 70 H15.4Z', 'p: R34 38 32 32 0', 'c: O50 54 16']],
  ['Eye of Horus', ['a=7: M10 27 C28 11 66 10 90 24', 'a=7: M40 60 L33 89', 'a=7: M58 60 C62 76 72 86 82 83 C92 79 89 65 79 69', 'a=7: M80 47 L92 49'], [46, 47, 38, 18, 'b']],
  ['Bat', ['a: M39 21 L46 33 H54 L61 21 L65 39 C73 28 84 24 95 27 C90 38 89 50 90 62 C82 54 74 57 70 67 C63 60 56 66 50 82 C44 66 37 60 30 67 C26 57 18 54 10 62 C11 50 10 38 5 27 C16 24 27 28 35 39Z', 'p-| O55.5 44 3.2', 'l: M45 53 C48 56 52 56 55 53']],
  ['Spider', ['l| M58 46 L72 32 L78 11 M60 51 L80 45 L93 29 M60 57 L80 62 L93 79 M58 62 L70 75 L77 93', 'a: O50 65 20 22', 'c- M42 55 H58 L42 75 H58Z', 'b: O50 39 13', 'p- O45.5 37 3', 'p- O54.5 37 3']],
];
const SYMBOLS = ICONS.map(i => i[0]);
const SYMBOL_FAMILIES = [['classics', 0, 24], ['mystic', 0, 8], ['night sky', 12, 7], ['garden', 7, 5], ['pop', 19, 5],
  ['faces', 24, 8], ['creatures', 32, 8], ['things', 40, 8], ['food', 48, 8], ['letters', 56, 8], ['occult', 64, 16], ['everything', 0, 80]];   // name, first, how many

/* ---- baking: icon -> one layer of an array texture. Red: distance to the ink (mid grey is its edge); green and blue: which
   colour (a neither, b green, c blue, paper both); alpha: inside the icon ---- */
const ICON_PX = 256, ICON_SS = 2, ICON_PAD = 6, ICON_LINE = 3.4, ICON_RANGE = 6;   // a layer's size, the sheet's margin, the ink line and how far its distance is kept (sheet units)
// 'b=9> path' as {fill, tube, clip, line, mirror, times, d}
function parseIconPart(s){
  const m = /^([abcpklh])(?:=([\d.]+)(f?))?(\|?)(?:\*(\d+))?([:>-]?)(\|?)(?:\*(\d+))? (.+)$/.exec(s);
  if(!m) throw new Error('icon part: ' + s);
  return {fill: m[1], tube: +m[2] || 0, solid: !!m[3], mirror: !!(m[4] || m[7]), times: +(m[5] || m[8]) || 1, clip: m[6] === '>', outline: m[6] !== '>' && m[6] !== '-', d: m[9]};
}
function iconPath(d){
  const P = new Path2D(), n = s => s.trim().split(/[\s,]+/).map(Number), deg = Math.PI/180;
  for(const [, kind, body] of d.matchAll(/([ORS])([^A-Za-z]+)|$/g)){
    if(!kind) break; const v = n(body);
    if(kind === 'O'){ const [x, y, r, ry = r, tilt = 0, from = 0, to = 360] = v, q = new Path2D(); q.ellipse(x, y, r, ry, tilt*deg, from*deg, to*deg); if(to - from >= 360) q.closePath(); P.addPath(q); }
    else if(kind === 'R'){ const [x, y, w, h, r = 0] = v; P.roundRect(x, y, w, h, r); }
    else { const [k, x, y, ro, ri, tilt = 0] = v; for(let i = 0; i < 2*k; i++){ const t = (tilt - 90 + i*180/k)*deg, r = i % 2 ? ri : ro; P[i ? 'lineTo' : 'moveTo'](x + r*Math.cos(t), y + r*Math.sin(t)); } P.closePath(); }
  }
  const svg = d.replace(/[ORS][^A-Za-z]+/g, ''); if(svg.trim()) P.addPath(new Path2D(svg));
  return P;
}
// exact distances along one row or column (Felzenszwalb and Huttenlocher)
function edt1d(f, at, step, n, v, z, g){
  v[0] = 0; z[0] = -1e20; z[1] = 1e20; g[0] = f[at];
  for(let q = 1, k = 0; q < n; q++){
    g[q] = f[at + q*step]; let s; do { const r = v[k]; s = (g[q] - g[r] + q*q - r*r)/(q - r)/2; } while(s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  for(let q = 0, k = 0; q < n; q++){ while(z[k + 1] < q) k++; const r = v[k]; f[at + q*step] = g[r] + (q - r)*(q - r); }
}
// average each pixel with its neighbours, 1 2 1 both ways, colours and all
function soften(D, N){
  for(const [step, line] of [[4, N*4], [N*4, 4]]) for(let r = 0; r < N; r++) for(let ch = 0; ch < 4; ch++){
    let at = r*line + ch, was = D[at];
    for(let i = 1; i < N - 1; i++){ at += step; const now = D[at]; D[at] = (was + 2*now + D[at + step] + 2) >> 2; was = now; }
  }
}
let iconBench = null;
function bakeIcon(k){
  // drawn ICON_SS times larger, then averaged down: at its own size a canvas flattens curves into facets that show on a big icon
  const N = ICON_PX, D = N*ICON_SS, sc = N/(100 + 2*ICON_PAD), W = ICON_LINE;
  if(!iconBench){
    const mk = n => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', {willReadFrequently: true}); x.lineJoin = x.lineCap = 'round'; return x; };
    iconBench = {col: mk(D), ink: mk(D), last: mk(D), tmp: mk(D), small: mk(N), out: new Float64Array(N*N), in: new Float64Array(N*N), v: new Uint16Array(N), z: new Float64Array(N + 1), g: new Float64Array(N)};
  }
  const {col, ink, last, tmp} = iconBench, COL = {a: '#000', b: '#0f0', c: '#00f', p: '#0ff'}, parts = ICONS[k][1], turn = parts[0][0] === '@' ? +parts[0].slice(1) : 0;
  const plain = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; };
  const place = (x, p, mirror, i) => { plain(x); x.scale(sc*ICON_SS, sc*ICON_SS); x.translate(ICON_PAD + 50, ICON_PAD + 50); x.rotate(turn*Math.PI/180); if(mirror) x.scale(-1, 1); x.rotate(i*2*Math.PI/p.times); x.translate(-50, -50); };
  for(const x of [col, ink]){ plain(x); x.clearRect(0, 0, D, D); }
  // p's area on x: its fill, or its tube, made wider by grow
  const area = (x, p, P, style, grow = 0) => { x.fillStyle = x.strokeStyle = style; x.lineCap = /O[^A-Za-z]*$/.test(p.d) && !/M/.test(p.d) ? 'butt' : 'round'; if(p.tube){ x.lineWidth = Math.max(.01, p.tube + grow); x.stroke(P); if(p.solid) x.fill(P); } else { x.fill(P); if(grow > 0){ x.lineWidth = grow; x.stroke(P); } } x.lineCap = 'round'; };
  for(const s of parts){
    if(s[0] === '@') continue;
    const p = parseIconPart(s), P = iconPath(p.d), line = p.fill === 'l' || p.fill === 'h';
    for(let i = 0; i < p.times; i++) for(const mirror of p.mirror ? [false, true] : [false]){
      const at = x => place(x, p, mirror, i);
      if(p.clip){   // drawn apart, trimmed to the last outlined shape, then laid on
        plain(tmp); tmp.clearRect(0, 0, D, D); at(tmp);
        if(line){ tmp.strokeStyle = '#000'; tmp.lineWidth = p.fill === 'h' ? W*1.8 : W; tmp.stroke(P); } else area(tmp, p, P, COL[p.fill]);
        plain(tmp); tmp.globalCompositeOperation = 'destination-in'; tmp.drawImage(last.canvas, 0, 0); const to = line ? ink : col; plain(to); to.drawImage(tmp.canvas, 0, 0);
        continue;
      }
      if(line){ at(ink); ink.strokeStyle = '#000'; ink.lineWidth = p.fill === 'h' ? W*1.8 : W; ink.stroke(P); continue; }
      if(p.fill === 'k'){ at(ink); area(ink, p, P, '#000'); continue; }
      at(col); area(col, p, P, COL[p.fill]);
      at(ink); ink.globalCompositeOperation = 'destination-out'; area(ink, p, P, '#000');   // it hides the lines under it
      if(p.outline){
        at(ink);
        if(p.tube){ plain(tmp); tmp.clearRect(0, 0, D, D); at(tmp); area(tmp, p, P, '#000', W); tmp.globalCompositeOperation = 'destination-out'; area(tmp, p, P, '#000', -W); plain(ink); ink.drawImage(tmp.canvas, 0, 0); }
        else { ink.strokeStyle = '#000'; ink.lineWidth = W; ink.stroke(P); }
        if(!mirror && !i){ plain(last); last.clearRect(0, 0, D, D); } at(last); area(last, p, P, '#000');
      }
    }
  }
  const small = x => { const s = iconBench.small; s.clearRect(0, 0, N, N); s.imageSmoothingQuality = 'medium'; s.drawImage(x.canvas, 0, 0, N, N); return s.getImageData(0, 0, N, N).data; };
  const C = small(col), I = small(ink), O = iconBench.out, Q = iconBench.in, {v, z, g} = iconBench, px = new Uint8Array(N*N*4);
  for(let i = 0; i < N*N; i++){ const a = I[i*4 + 3]/255; O[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, .5 - a)**2; Q[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, a - .5)**2; }
  for(const f of [O, Q]){ for(let x = 0; x < N; x++) edt1d(f, x, N, N, v, z, g); for(let y = 0; y < N; y++) edt1d(f, y*N, 1, N, v, z, g); }
  for(const D of [C, I]) soften(D, N);
  for(let i = 0; i < N*N; i++){
    // within a pixel and a half of the edge the softened coverage gives the distance far more exactly than the transform does
    const a = I[i*4 + 3]/255 - .5, h = Math.abs(a), d = h < .25 ? -2*a : h < .42 ? -Math.sign(a)*(4*h - .5) : Math.sqrt(O[i]) - Math.sqrt(Q[i]);
    px[i*4] = Math.round(255*Math.min(1, Math.max(0, .5 - d/sc/(2*ICON_RANGE)))); px[i*4 + 1] = C[i*4 + 1]; px[i*4 + 2] = C[i*4 + 2]; px[i*4 + 3] = C[i*4 + 3];
  }
  return px;
}
let iconTex = null, iconDone = null;
// bind the icons on unit 5 for a scene that reads them (uIcons), baking the ones this family uses the first time (idle: none shows now)
function bindIcons(loc, family, idle){
  if(!iconTex || !gl.isTexture(iconTex)){
    iconTex = gl.createTexture(); iconDone = new Set(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, iconTex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(ICON_PX) - 2, gl.RGBA8, ICON_PX, ICON_PX, ICONS.length);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  }
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, iconTex);
  const [, from, many] = SYMBOL_FAMILIES[Math.round(family)] || SYMBOL_FAMILIES[0]; let fresh = false;
  for(let k = from; !idle && k < from + many; k++) if(!iconDone.has(k)){
    if(!fresh){ gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); fresh = true; }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, ICON_PX, ICON_PX, 1, gl.RGBA, gl.UNSIGNED_BYTE, bakeIcon(k)); iconDone.add(k);
  }
  if(fresh) gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.uniform1i(loc.uIcons, 5); gl.activeTexture(gl.TEXTURE0);
}
const SYMBOL_LIB = `
uniform highp sampler2DArray uIcons;   // the icons, baked (bindIcons)
vec4 syCol; vec3 syInk; float syPx, syLw;
const vec3 SY_PAPER = vec3(.97, .95, .9);
float syCov(float d){ return clamp(.5 - d/syPx, 0., 1.); }
void syFill(float d, vec3 c){ syCol = bgOver(syCol, c, syCov(d)); }
void syLine(float d, float w){ syCol = bgOver(syCol, syInk, syCov(abs(d) - w)); }
void syShape(float d, vec3 c){ syFill(d, c); syLine(d, syLw); }
void syClip(vec4 before, float d){ syCol = mix(before, syCol, syCov(d)); }   // keep what was painted since only inside d
float syBox(vec2 q, vec2 h){ vec2 d = abs(q) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sySeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)); }
float syOval(vec2 p, vec2 r){ float k = length(p/r); return k*(k - 1.)/max(length(p/(r*r)), 1e-5); }
float syLens(vec2 q, float A, float B){ float k = (A*A - B*B)/(2.*B); return max(length(q + vec2(0., k)), length(q - vec2(0., k))) - (B + k); }
// a star of n points: tips at radius ro, notches at ri
float syStar(vec2 p, float n, float ro, float ri){
  float s = PI/n, a = abs(mod(atan(p.x, p.y) + s, 2.*s) - s);
  vec2 q = length(p)*vec2(cos(a), sin(a)), A = vec2(ro, 0.), e = ri*vec2(cos(s), sin(s)) - A;
  return dot(q - A, normalize(vec2(e.y, -e.x)));
}
const float SY_LW = ${(ICON_LINE/100).toFixed(4)};   // half the normal ink line, in symbol units
// each icon's live eye: middle, half width, half height (0 for none), and its iris's colour
const vec4 SY_EYES[${ICONS.length}] = vec4[](${ICONS.map(i => { const e = i[2]; return e ? `vec4(${[(e[0] - 50)/50, (50 - e[1])/50, e[2]/50, e[3]/50].map(x => x.toFixed(3)).join()})` : 'vec4(0.)'; }).join()});
const int SY_IRIS[${ICONS.length}] = int[](${ICONS.map(i => i[2] ? 'abc'.indexOf(i[2][4]) : 0).join()});
// lid: 1 open to 0 shut; look: where the iris sits, -1 to 1
void syDraw(int k, vec2 u, vec3 a, vec3 b, vec3 c, float lid, vec2 look){
  const float TX = ${((100 + 2*ICON_PAD)/ICON_PX/50).toFixed(6)};   // a texel, in symbol units
  vec2 at = (vec2(u.x, -u.y)*50. + ${50 + ICON_PAD}.)*${(ICON_PX/(100 + 2*ICON_PAD)).toFixed(5)}; vec4 t = vec4(0.); bool big = syPx < TX;
  if(big){   // larger than it was baked: the sixteen texels round the point, weighted by a smooth curve. Plain filtering shows as facets
    vec2 i = floor(at - .5), f = at - .5 - i, g = 1. - f;
    vec4 X = vec4(g.x*g.x*g.x, 4. - 6.*f.x*f.x + 3.*f.x*f.x*f.x, 4. - 6.*g.x*g.x + 3.*g.x*g.x*g.x, f.x*f.x*f.x)/6., Y = vec4(g.y*g.y*g.y, 4. - 6.*f.y*f.y + 3.*f.y*f.y*f.y, 4. - 6.*g.y*g.y + 3.*g.y*g.y*g.y, f.y*f.y*f.y)/6.;
    for(int n = 0; n < 16; n++) t += X[n & 3]*Y[n >> 2]*texelFetch(uIcons, ivec3(clamp(ivec2(i) + ivec2(n & 3, n >> 2) - 1, 0, ${ICON_PX - 1}), k), 0);
  } else t = textureLod(uIcons, vec3(at/${ICON_PX}., float(k)), log2(syPx/TX));
  vec3 m = clamp(.5 + (t.gba - .5)*(big ? 2.*TX/syPx : 1.), 0., 1.);
  float both = min(m.x, m.y); syCol = bgOver(syCol, a*(1. - max(m.x, m.y)) + b*(m.x - both) + c*(m.y - both) + SY_PAPER*both, m.z);
  syFill((.5 - t.r)*${(2*ICON_RANGE/50).toFixed(3)} - (syLw - SY_LW)*.6, syInk);
  vec4 e = SY_EYES[k]; if(e.w <= 0.) return;
  vec2 q = u - e.xy; float A = e.z, B = e.w, d = syLens(q, A, max(B*lid, B*.06));
  syFill(d, SY_PAPER); vec4 was = syCol; vec2 o = q - look*vec2(.3*A, .12*B); float r = length(o);
  syFill(r - B*.74, SY_IRIS[k] == 0 ? a : SY_IRIS[k] == 1 ? b : c); syLine(r - B*.74, syLw*.8); syFill(r - B*.34, syInk); syFill(length(o - vec2(-.26, .28)*B) - B*.15, vec3(1.));
  syClip(was, d); syLine(d, syLw);
}
`;
