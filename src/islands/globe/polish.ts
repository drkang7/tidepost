/** A tiny photographic studio, shared by the walnut, brass, glass and table.
 * Constants below are linear RGB. Panes are reflected in the actual view
 * direction so the highlights move over the model as the viewer raises it. */
export const studioGLSL=/* glsl */`
  uniform float uClock;
  uniform float uDusk;
  uniform float uFocus;
  uniform float uTall;
  uniform float uPrint;
  uniform vec3 uAccent;
  uniform vec4 uOrb;
  uniform vec3 uCenter;
  uniform mat4 uLensVP;
  const float pi=3.14159265;
  const float tau=6.28318531;
  float sq(float x){return x*x;}
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float soft(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float thin(float x,float width,float feather){
    return 1.-smoothstep(width,width+feather,abs(x));
  }
  vec2 pane(vec3 v,vec3 facing){
    vec3 c=normalize(facing),a=normalize(cross(vec3(0,1,0),c));
    vec3 b=normalize(cross(c,a));
    return vec2(dot(v,a),dot(v,b))/max(.001,dot(c,v));
  }
  float boxLight(vec2 p,vec2 extent,float radius,float softness){
    vec2 k=abs(p)-extent+vec2(radius);
    float d=length(max(k,0.))+min(max(k.x,k.y),0.)-radius;
    return 1.-smoothstep(-softness,softness,d);
  }
  vec3 studio(vec3 v){
    float up=clamp(v.y*.5+.5,0.,1.);
    vec3 amber=vec3(.34,.131,.036);
    vec3 daylight=mix(amber,vec3(.038,.162,.189),smoothstep(.18,.59,up));
    vec3 moonlight=mix(vec3(.138,.057,.021),vec3(.061,.104,.217),up);
    vec3 env=mix(daylight,moonlight,uDusk);
    env+=vec3(.81,.631,.297)*exp(-sq(v.y+.39)*58.)*(.322+.678*max(0.,-v.x));
    env+=vec3(.34,.44,.46)*exp(-sq(v.y-.51)*7.);
    vec2 a=pane(v,vec3(-.86,.737,-.278));
    vec2 b=pane(v,vec3(.822,.414,-.545));
    vec2 c=pane(v,vec3(.179,1.,.242));
    env+=vec3(1.,.891,.661)*2.73*boxLight(a,vec2(.429,.91),.093,.113);
    env+=vec3(.61,.863,1.)*1.96*boxLight(b,vec2(.266,.695),.124,.114);
    env+=vec3(1.,.836,.529)*1.374*boxLight(c,vec2(.97,.211),.092,.091);
    env+=vec3(1.,.52,.173)*1.671*exp(-7.1*dot(v-vec3(.668,-.443,.565),v-vec3(.668,-.443,.565)));
    return env;
  }
  float grain(vec2 p){
    float bend=.688*soft(p*vec2(.43,1.941))+.301*soft(p*vec2(2.27,5.113));
    float wave=.53+.45*sin(p.y*24.12+bend*18.87+.727*soft(p*vec2(5.1,18.28)));
    float streak=soft(vec2(1.874*p.x,p.y*31.+bend*12.));
    float pore=soft(p*vec2(29.517,91.12));
    return .255*wave+.531*streak+.241*pore;
  }
`
export const faceGLSL=/* glsl */`
  varying vec3 vLocal;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec2 vUV;
  void main(){
    vLocal=position;
    vPosition=(modelMatrix*vec4(position,1.)).xyz;
    vNormal=normalize(mat3(modelMatrix)*normal);
    vUV=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
  }
`
export const fragInput=/* glsl */`
  varying vec3 vLocal;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec2 vUV;
`
