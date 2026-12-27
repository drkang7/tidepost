import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import { p } from '../../office/joinery'
import { mix, O } from '../model'
import type { Deck } from './deck'

const radial=.604
const wipeFrom=.127
const bladeThickness=.0041

/** A fragment reconstructs the two passages of a crank-driven blade over
 * its bearing. This gives droplets a dry wake without storing previous
 * frames or sampling any of the player's sea framebuffer. */
const glass=`
varying vec2 pane;
uniform vec2 axle,limits;
uniform float wet,turns,park,blade,aspect,dark,travel,clock,lean;

vec3 dice(vec2 cell){
  vec3 h=fract(vec3(cell.xyx)*vec3(.10789,.10927,.09161));
  h+=dot(h,h.yzx+31.735);
  return fract((h.xxy+h.yxx)*h.zyx);
}

// Each resident bead in a tile has a dark foot, soft contour and a
// pinpoint reflection. A few heavy beads overcome surface tension.
vec3 beads(vec2 p,float freq,float seed,float slide,float dry){
  vec2 at=p*freq+seed;
  at.x+=.037*at.y;
  at.y+=fract(sin(floor(at.x)*.73+seed)*837.792);
  vec2 id=floor(at);
  vec3 h=dice(id);
  float span=clock*(.12+h.z*.173)+h.y;
  float age=fract(span);
  float heavy=step(.791,h.x)*slide;
  float fall=heavy*smoothstep(.063,.861,age);
  float fade=heavy*(1.-smoothstep(.03,.23,age)+smoothstep(.83,1.,age));
  vec2 q=fract(at)-.5;
  // Pinned beads do not move sideways as the boat turns. Only a heavy
  // run changes direction with gravity and the relative crosswind.
  float drift=(fract(h.y*7.917+floor(span)*.3819)-.5)*.093*heavy;
  q.x+=.396*(h.x-.5)+fall*(.024*sin(fall*7.3)-lean)+drift;
  float refill=smoothstep(.063+.36*h.y,.827+.147*h.x,1.-dry);
  float r=(.047+.113*h.z*h.z)*(.34+.66*refill);
  float stretch=1.+.21*h.z+.67*heavy;
  float clearance=.473-r*stretch;
  q.y+=clamp(.183*(h.y-.5)+heavy*(.492*fall-.249),-clearance,clearance);
  float streak=heavy*smoothstep(-.024,.21,q.y)*(1.-smoothstep(.211,.292,q.y))*(1.-smoothstep(.004,.026,abs(q.x)));
  q.y/=stretch;
  float d=length(q);
  float aa=clamp(fwidth(d)*.73,.003,.089);
  float mask=1.-smoothstep(r-aa,r+aa,d);
  float fleck=1.-smoothstep(.013,.026+aa,length(q-vec2(-.037,.043)*r/.111));
  float line=smoothstep(.67,1.,d/r);
  float foot=smoothstep(-.44,.56,-q.y/r);
  float amount=(1.-fade)*(.37+.63*h.z)*smoothstep(.027,.47,h.y)*(.17+.83*refill);
  return amount*vec3(mask*(.158+.37*foot),mask*(.341*line+.91*fleck),streak*.133);
}
void main(){
  vec2 q=(pane-axle)*vec2(aspect,1.);
  float radius=length(q)/blade;
  float bearing=atan(q.x,q.y);
  float angle=(bearing-limits.x)/(limits.y-limits.x);
  float cut=smoothstep(.207,.218,radius)*(1.-smoothstep(.998,1.009,radius));
  cut*=smoothstep(-.006,.004,angle)*(1.-smoothstep(.996,1.006,angle));
  float crossing=acos(1.-2.*clamp(angle,0.,1.))*.15915494;
  float edge=min(fract(turns-crossing),fract(turns+crossing))+park;
  float swept=step(crossing,turns)*cut;
  float dry=swept*(1.-smoothstep(.084,.56,edge));
  float margin=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
  float glassEdge=1.-smoothstep(.004,.152,margin);
  vec2 pos=pane*vec2(aspect,1.);
  vec3 drops=beads(pos,21.,31.,1.,dry)+beads(pos,44.,13.7,.36,dry)*.683;
  #ifdef TINY_RAIN
    drops*=1.12;
  #else
    drops+=beads(pos,82.,16.1,0.,dry)*.49;
  #endif
  float scratches=.5+.5*sin(radius*167.+cos(radius*14.));
  float ridges=pow(scratches,23.)*cut*(.5+.5*sin(47.*radius+2.*angle));
  float film=(.038*glassEdge+.039*ridges+.023*(1.-cut))*(1.-.81*dry);
  float filmEdge=.107*swept*(1.-smoothstep(0.,.054,edge));
  float wetness=wet*mix(.476+.216*glassEdge,1.,travel);
  float restored=travel*(1.-.972*dry)+(1.-travel)*smoothstep(.147,.473,length(pos-vec2(aspect*.5,.531)));
  float low=drops.x*restored;
  float high=(drops.y+drops.z)*restored+film+filmEdge;
  vec3 shadow=mix(vec3(.031,.077,.093),vec3(.003,.012,.018),dark);
  vec3 sky=mix(vec3(.747,.931,.981),vec3(.273,.482,.612),dark);
  vec3 color=mix(shadow,sky,high/max(.0001,low+high));
  gl_FragColor=vec4(color,clamp(wetness*(low+high),0.,.83));
  #include <colorspace_fragment>
}`

/** Only the strips at the edges reflect the inner cabin on a clear day.
 * The central 72% of the image is never shaded by the dry glass. */
function sideLight(s:Deck){
  if(s.q==='low')return
  const geometry=new BufferGeometry()
  const positions:number[]=[]
  for(const edge of [-1,1]){
    const a=.5*edge,b=.36*edge
    positions.push(a,-.21,0, b,-.21,0, b,.472,0, a,.472,0)
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
  const uniforms={
    source:{value:s.metal.incident},dark:{value:0},lean:{value:0},aspect:{value:1},rain:{value:0},
  }
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 locationUV;
      void main(){locationUV=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 locationUV;
      uniform vec3 source;
      uniform float dark,lean,aspect,rain;
      void main(){
        float side=sign(locationUV.x);
        float x=.5-abs(locationUV.x);
        float d=x*min(aspect,1.83);
        float y=locationUV.y;
        float off=d-.074-.147*y*side-.013*lean;
        float strip=1.-smoothstep(.005,.013,abs(off));
        float wire=1.-smoothstep(.0012,.0036,abs(off-.021));
        float wall=1.-smoothstep(.035,.118,d);
        float fade=(1.-smoothstep(.096,.136,x))*smoothstep(-.201,-.083,y)*(1.-smoothstep(.417,.473,y));
        float noon=max(0.,-.36*source.z+.64*side*source.x);
        float sun=(.59+.53*noon)*(1.-rain*.693);
        float alpha=fade*(.061*wall+sun*(.097*strip+.08*wire));
        vec3 color=mix(vec3(.653,.859,.913),vec3(1.,.523,.176),dark);
        color=mix(color,vec3(.269,.116,.035),dark*wall);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `,
  })
  const glassEdge=new Mesh(geometry,material)
  glassEdge.name='两侧玻璃 · 天光与室内倒影'
  s.root.add(glassEdge)
  s.steps.push((_f,b,opts,p)=>{
    s.place(glassEdge,.5,.5,1.693)
    glassEdge.scale.x*=p.a
    uniforms.dark.value=opts.night
    uniforms.lean.value=s.gauges.motion*b.heel+s.gauges.shake*.091*Math.cos(s.gauges.clock*1.77)
    uniforms.aspect.value=p.a
    uniforms.rain.value=s.gauges.fog
  })
}

export function windshield(s:Deck){
  sideLight(s)
  const uniforms={
    axle:{value:new Vector2()},limits:{value:new Vector2()},aspect:{value:1},blade:{value:1},
    wet:{value:0},turns:{value:0},park:{value:0},dark:{value:0},travel:{value:0},clock:{value:0},lean:{value:0},
  }
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,
    defines:s.q==='low'?{TINY_RAIN:1}:{},
    vertexShader:`varying vec2 pane;void main(){pane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:glass,
  })
  const pane=new Mesh(new PlaneGeometry(1,1),material)
  pane.name='迎风玻璃 · 雨珠与刮痕';pane.renderOrder=1
  s.root.add(pane)
  const wiper=s.mount('雨刮器 · 偏心轮')
  const joint=s.parts()
  joint.disc(O,.021,.024,p.navy,19)
  joint.disc([0,0,.014],.016,.01,p.bronze,19)
  joint.tack([0,0,.021],.009,p.brass)
  joint.rod([0,0,.005],[-.006,.298,.007],.0051,p.ink,7,.0026)
  joint.rod([.009,.012,.007],[.003,.302,.007],.0018,p.dull,5)
  joint.rod([-.006,.296,.005],[0,.353,.005],.0032,p.navy,7)
  joint.rod([0,wipeFrom,0],[0,radial,0],bladeThickness,p.night,7)
  joint.rod([0,wipeFrom+.013,.0024],[0,radial-.011,.0024],.0017,p.tin,6)
  joint.panel([0,.353,.005],.018,.037,.005,p.navy,.004)
  joint.tack([0,.353,.011],.004,p.light)
  s.seal('雨刮器 · 黄铜接头与橡胶刃',joint,wiper)
  s.steps.push((frame,boat,opts,p)=>{
    const g=s.gauges
    const end=p.tall?p.high:p.low
    const theta=mix(p.rest,end,g.sweep)
    s.place(wiper,p.pivotX,p.pivotY,1.19,p.blade/radial)
    wiper.rotation.z=-theta
    pane.visible=g.fog>.0023
    if(!pane.visible)return
    s.place(pane,.5,.5,1.68)
    pane.scale.x*=p.a
    uniforms.axle.value.set(p.pivotX,1-p.pivotY)
    uniforms.limits.value.set(p.rest,end)
    uniforms.aspect.value=p.a
    uniforms.blade.value=p.blade
    uniforms.wet.value=g.fog
    uniforms.turns.value=g.turns
    uniforms.park.value=g.parkAge
    // Sea rain in the vessel's lateral axis, with a little extra pull
    // towards the low side of the pane as she heels over.
    const cross=(4.16+frame.storm*3.71)*Math.cos(boat.yaw)-3.2*Math.sin(boat.yaw)
    uniforms.lean.value=(cross*.0087-boat.heel*.124)*g.motion
    uniforms.dark.value=opts.night
    uniforms.travel.value=g.motion
    uniforms.clock.value=g.clock
  })
}
