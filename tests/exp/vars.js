module.exports = {
electricCube: {
  bolt: s => s.replace('  vec3 u = normalize(cross(dir, abs(dir.y) < .9', '  if(length(p - (a + ba*t)) - 2.13*u_boltJag*L*sin(PI*t) > gBoltD) return 1e9;\n  vec3 u = normalize(cross(dir, abs(dir.y) < .9'),
},
cubeField: {
  empty: s => s.replace('vec3 lp = axisRot(', 'if(h.x >= u_density){ vec3 e = c*.5 - abs(l); gGlowD = 1e9; gLocal = l; return vec3(max(min(min(e.x, e.y), e.z), 0.) + c*.03, 0., 0.); }\n  vec3 lp = axisRot('),
},
};
