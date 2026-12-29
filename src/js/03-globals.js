/* ============================================================================
   Global controls
   ========================================================================== */
const GLOBAL = [
  ['loop','Loop length (s)',2,60,.5,14,null,'all'],
  ['palCycles','Palette cycles / loop',-16,16,1,1,I,'all'],
  ['palScale','Palette scale',0,4,.01,1,null,'all'],
  ['stopSoft','Stop smoothing',0,1,.01,.6,null,'all'],
  ['fres','Facing ratio → colour',-3,3,.01,1,null,'3d'],
  ['coord','Position → colour',-3,3,.01,.5,null,'3d'],
  ['idMix','Part → colour',-2,2,.01,.3,null,'3d'],
  ['light','Diffuse shading',0,1,.01,.1,null,'3d'],
  ['ao','Occlusion',0,1,.01,.3,null,'3d'],
  ['spec','Specular',0,1,.01,0,null,'3d'],
  ['glow','Glow',0,1,.01,0,null,'3d'],
  ['zoom','Zoom',.3,3,.01,1,null,'all'],
  ['posX','Position X',-2,2,.005,0,null,'all'],   // where the form sits, in half frame heights; its background stays put
  ['posY','Position Y',-2,2,.005,0,null,'all'],
  ['elev','Camera elevation',-1.4,1.4,.01,.1,null,'3d'],
  ['azim','Camera azimuth',-3.15,3.15,.01,0,null,'3d'],
  ['orbit','Orbit cycles / loop',-4,4,1,0,I,'3d'],
  ['grain','Grain',0,.15,.001,.02,null,'all'],
  ['seed','Seed',0,100,1,0,I,'all'],
  ['invert','Invert: off · all · left · right',0,3,1,0,I,'all'],
];
const COSINE_PRESETS = {
  'Rainbow':     [[.5,.5,.5],[.5,.5,.5],[1,1,1],[0,.33,.67]],
  'Sunset':      [[.5,.5,.5],[.5,.5,.5],[1,1,1],[0,.1,.2]],
  'Teal / orange':[[.5,.5,.5],[.5,.5,.5],[1,1,.5],[.8,.9,.3]],
  'Earth':       [[.5,.5,.5],[.5,.5,.5],[1,.7,.4],[0,.15,.2]],
  'Neon':        [[.5,.5,.5],[.5,.5,.5],[2,1,0],[.5,.2,.25]],
  'Pastel':      [[.8,.5,.4],[.2,.4,.2],[2,1,1],[0,.25,.25]],
  'Copper / sky':[[.45,.4,.42],[.35,.25,.35],[1,1,1],[0,.08,.5]],
};

