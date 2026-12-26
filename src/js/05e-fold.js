/* Fold: the layers below, bent through a conformal map (one that keeps small shapes the shape they were): turned inside
   out, wrapped into a two-ended spiral, tiled into a hyperbolic disc... The plainest pattern becomes a figure, because
   the map brings its own symmetry. Every map keeps its scale factor in foS, so the picture is read at the mip level
   that fits and the places where it shrinks to nothing go soft instead of shimmering. */
Object.assign(SCENES, {
fxFold: {
  name:'Fold', kind:'fx', section:'fx', mips:true,
  params:[
    ['mode','Fold: inside out · petals · double spiral · hyperbolic disc · ball · arches',0,5,1,3,I],
    ['folds','Repeats (petals, spiral, ball, arches)',1,12,1,3,I], ['arms','Spiral arms',-8,8,1,1,I], ['gap','Distance between spiral ends',.1,2.5,.01,1.1],
    ['sides','Disc: sides of a tile',3,12,1,5,I], ['corner','Disc: tiles round a corner',3,12,1,4,I], ['mirror','Disc: mirror inside each tile',0,1,1,1,B],
    ['scale','Source zoom',.1,6,.01,1], ['size','Size on screen',.2,3,.005,.95], ['turn','Turn',-3.142,3.142,.01,0], ['tilt','Tilt (ball)',-1.57,1.57,.01,.4],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0], ['srcX','Aim at X',-2,2,.005,0], ['srcY','Aim at Y',-2,2,.005,0],
    ['edge','Outside the disc or ball: dark · unfolded picture · mirrored',0,2,1,0,I], ['shade','Shading (disc, ball)',0,1,.01,.5],
    ['spin','Turns / loop',-4,4,1,1,I], ['flow','Picture flows through (repeats / loop)',-4,4,1,0,I], ['wander','Wander',0,.9,.01,0], ['wanderCycles','Wanders / loop',-4,4,1,1,I],
    ['mix','Mix',0,1,.01,1],
  ],
  groups:{spin:'Animation', flow:'Animation', wander:'Animation', wanderCycles:'Animation', edge:'Colour & shading', shade:'Colour & shading', mix:'Colour & shading'},
  glsl:`
vec2 foMul(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
vec2 foDiv(vec2 a, vec2 b){ return vec2(a.x*b.x + a.y*b.y, a.y*b.x - a.x*b.y)/max(dot(b, b), 1e-9); }
float foS;   // how much the map shrinks the picture here: source units per unit on screen
vec3 foRead(vec2 w){ return textureLod(uSrc, srcST(w), clamp(log2(max(foS, 1e-6)), 0., 12.)).rgb; }
vec3 image(vec2 p){
  int m = int(u_mode + .5);
  float px = 2./uRes.y, n = max(1., floor(u_folds + .5)), ar = uRes.x/uRes.y, lit = 1., inside = 1.;
  vec2 way = u_wander*vec2(cos(T*floor(u_wanderCycles + .5)), sin(T*floor(u_wanderCycles + .5)));
  mat2 R = rot(u_turn + T*floor(u_spin + .5));
  vec2 z = (p - vec2(u_cx, u_cy))/u_size, w, go = vec2(0., 4.*uPhase*floor(u_flow + .5));   // the mirrored picture repeats every 4 units up and 4 widths across
  foS = 1./(u_size*uZoom);
  if(m == 0){                                                         // 1/z: the far picture gathers in the middle
    z -= way*.5; w = R*foDiv(vec2(1., 0.), z); foS *= 1./max(dot(z, z), 1e-9);
  } else if(m == 1){                                                  // z^n: n copies meet in the middle
    z -= way*.5; float r = max(length(z), 1e-6), a = atan(z.y, z.x)*n; w = R*(pow(r, n)*vec2(cos(a), sin(a))); foS *= n*pow(r, n - 1.);
  } else if(m == 2){                                                  // log of (z - g)/(z + g): rings round two points, sheared into a spiral
    z = R*z; vec2 g = vec2(u_gap*.5, 0.), a = z - g, b = z + g, k = foDiv(a, b), l = vec2(log(max(length(k), 1e-9)), atan(k.y, k.x));
    // once round a point is a whole number of picture repeats up (and across, for the arms), so there is no seam
    vec2 c = vec2(4.*n, -4.*ar*floor(u_arms + .5))/TAU; w = foMul(l, c) + way; go = vec2(4.*ar*uPhase*floor(u_flow + .5), 0.);
    foS *= length(c)*u_gap/max(length(a)*length(b), 1e-9);
  } else if(m == 3){                                                  // the hyperbolic plane in a disc, tiled by polygons that all hold the same picture
    float r = length(z), P = max(3., floor(u_sides + .5)), Q = max(floor(u_corner + .5), floor(4./(P - 2.) + 1e-4) + 3.);   // fewer tiles round a corner wouldn't be hyperbolic
    if(u_edge < 1.5) inside = 1. - smoothstep(1. - px/u_size, 1., r);
    if(r > 1.){ if(u_edge < 1.5) z = vec2(0.); else { z /= r*r; foS /= r*r; r = 1./r; } }
    vec2 mv = way*.8, den = vec2(1., 0.) + foMul(vec2(mv.x, -mv.y), z);  // slide along the hyperbolic plane
    foS *= (1. - dot(mv, mv))/max(dot(den, den), 1e-9); z = R*foDiv(z + mv, den);
    float sa = sin(PI/P), cb = cos(PI/Q), d2 = 1./(cb*cb/(sa*sa) - 1.), cc = sqrt(1. + d2), s = TAU/P, odd = 0.;   // the circle each side lies on
    bool whole = u_mirror < .5 && mod(Q, 2.) < .5;                    // an odd corner only closes with mirrored tiles
    for(int i = 0; i < 48; i++){
      float k = floor(atan(z.y, z.x)/s + .5)*s; mat2 to = rot(k); vec2 q = to*z; if(!whole) q.y = abs(q.y);
      vec2 d = q - vec2(cc, 0.); float l2 = dot(d, d);
      if(l2 >= d2 || i == 47){ z = whole ? z : q; break; }
      q = vec2(cc, 0.) + d*d2/l2; foS *= d2/l2; odd = 1. - odd; z = whole ? q*to : q;
    }
    w = z*2.; foS *= 2.;
    lit = mix(1., mix(mix(1., .3, odd), .65, smoothstep(.04, .3, foS*px))*(1. - .45*r*r), u_shade);   // tiles too small to tell apart share one tone
  } else if(m == 4){                                                  // a ball wearing the picture
    float r2 = dot(z, z), r = sqrt(r2); if(u_edge < 1.5) inside = 1. - smoothstep(1. - px/u_size, 1., r);
    if(r > 1.){ if(u_edge < 1.5) z *= .999/r; else { z /= r2; foS /= r2; } r2 = dot(z, z); }
    float h = sqrt(max(0., 1. - r2)); vec3 v = vec3(z, h); v.xy = rot(u_turn)*v.xy; v.yz = rot(u_tilt + way.y)*v.yz; v.xz = rot(T*floor(u_spin + .5) + way.x)*v.xz;
    float cl = sqrt(max(1. - v.y*v.y, 1e-6));
    w = vec2(atan(v.x, v.z)/TAU*4.*ar*n, asin(clamp(v.y, -1., 1.))/PI*2.*n); foS *= max(4.*ar*n/TAU/cl, 2.*n/PI)/max(h, .02);
    lit = mix(1., (.12 + .95*max(0., dot(vec3(z, h), normalize(vec3(-.4, .6, .75))))) + .35*pow(1. - h, 3.), u_shade);
  } else {                                                            // sin z: arches side by side, their feet on one line
    z = R*z - way*.5; vec2 k = z*n; float e = exp(min(abs(k.y), 12.)), ch = .5*(e + 1./e), sh = .5*(e - 1./e)*sign(k.y);
    w = vec2(sin(k.x)*ch, cos(k.x)*sh); foS *= n*length(vec2(cos(k.x)*ch, sin(k.x)*sh));
  }
  float zoom = m == 2 || m == 4 ? max(1., floor(u_scale + .5)) : u_scale;   // these wrap round, so they only take whole repeats
  foS *= zoom;
  vec3 col = foRead(w*zoom + vec2(u_srcX, u_srcY) + go)*lit;
  if(inside < 1.) col = mix(u_edge > .5 ? src(p) : vec3(0.), col, inside);
  return u_mix < 1. ? mix(src(p), col, u_mix) : col;
}`
},
});
