// Optional output pass. Unpremultiply before grading, preserve coverage for PNG.
const GRADE = {black:0, shoulder:0, dither:0};
let gradeProgram = null;
const gradeBuffers = [];
const GRADE_FS = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec3 uGrade;
out vec4 result;
void main(){
  vec4 pixel=texelFetch(uImage,ivec2(gl_FragCoord.xy),0);
  vec3 c=pixel.rgb/max(pixel.a,.00001);
  float b=uGrade.x*.18;
  c=max(vec3(0.),(c-b)/(1.-b));
  vec3 high=max(vec3(0.),c-.6);
  c=c-high+high/(1.+uGrade.y*high*3.);
  float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  result=vec4(clamp(c+noise*uGrade.z/255.,0.,1.)*pixel.a,pixel.a);
}`;
function drawGrade(){
  if(!gradeProgram) gradeProgram=quadProgram(GRADE_FS,['uImage','uGrade']);
  const {pr,loc}=gradeProgram;
  gl.useProgram(pr);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,gradeBuffers[0].tex);
  gl.uniform1i(loc.uImage,0);
  gl.uniform3f(loc.uGrade,GRADE.black,GRADE.shoulder,GRADE.dither);
  fullscreenPass(gradeProgram,canvas.width,canvas.height);
  gl.bindTexture(gl.TEXTURE_2D,null);
}
