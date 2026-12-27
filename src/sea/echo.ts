import * as THREE from 'three'
import type { EnvironmentFrame, Quality } from '../contracts'
import { seedRandom } from './atlas'
import { swellsGLSL } from './waves'

export type EchoPoint={x:number;z:number}
type Call={
  clock:number; elapsed:number; x:number; z:number
  replyX:number; replyZ:number
  delay:number; travel:number; end:number
}
const CAPACITY=3
const {clamp,smoothstep}=THREE.MathUtils

/** A horn can be sounded every 1.12 s. Three slots let each answer reach the
 * hull even when the next call has already spread out across the water. */
export function echoTiming(range:number) {
  const r=clamp(range,0,145)
  const delay=.418+r*.0056
  const travel=.898+r*.00515
  return {delay,travel,arrival:delay+travel,end:delay+travel+.473}
}

export function echoClock(){
  const pending:Call[]=[]
  const calls=Array.from({length:CAPACITY},()=>new THREE.Vector4())
  const replies=Array.from({length:CAPACITY},()=>new THREE.Vector4())
  const uniforms={
    uEchoCount:{value:0},
    uCalls:{value:calls},
    uReplies:{value:replies}
  }
  let now=NaN
  function clearEchoes(){
    pending.length=0
    uniforms.uEchoCount.value=0
  }
  function soundHorn(origin:EchoPoint,reply?:EchoPoint|null,elapsed=0){
    if(!Number.isFinite(origin.x)||!Number.isFinite(origin.z))return
    const d=reply?Math.hypot(reply.x-origin.x,reply.z-origin.z):0
    const answer=d>5&&Number.isFinite(d)
    const {delay,travel,end}=echoTiming(answer?d:0)
    if(pending.length>=CAPACITY)pending.shift()
    pending.push({
      clock:now,elapsed:Number.isFinite(elapsed)?Math.max(0,elapsed):0,
      x:origin.x,z:origin.z,replyX:answer?reply!.x:origin.x,replyZ:answer?reply!.z:origin.z,
      delay:answer?delay:Infinity,travel,end:answer?end:1.39
    })
  }
  function update(f:Pick<EnvironmentFrame,'time'|'boat'>){
    if(f.time<now)clearEchoes()
    now=f.time
    if(!pending.length)return
    let count=0
    for(const p of pending){
      if(!Number.isFinite(p.clock))p.clock=now
      const t=now-p.clock+p.elapsed
      if(t>=p.end)continue
      const distance=Math.hypot(f.boat.x-p.replyX,f.boat.z-p.replyZ)
      // A vessel may overtake a floating parcel before it has time to reply.
      // Suppress a second flash from astern after the pickup.
      if(distance<5.25)p.delay=Infinity
      const front=clamp((t-p.delay)/p.travel,0,1)
      const travel=1-Math.pow(1-front,1.48)
      const light=smoothstep(t-p.delay,0,.115)*(1-smoothstep(t,p.end-.58,p.end))*smoothstep(distance,5.25,10)
      const call=smoothstep(t,0,.115)*(1-smoothstep(t,.43,1.39))
      calls[count].set(p.x,p.z,t,call)
      replies[count].set(p.replyX,p.replyZ,travel,light)
      pending[count++]=p
    }
    pending.length=count
    uniforms.uEchoCount.value=count
  }
  return {soundHorn,clearEchoes,update,uniforms}
}

const storage=/* glsl */`
uniform int uEchoCount;
uniform vec4 uCalls[${CAPACITY}];
uniform vec4 uReplies[${CAPACITY}];

// Distance measured outwards from the moving hull. Three fish of light
// converge into a single bright point, then leave a trail at the bearing.
float headAt(float span,float travel) {
  return mix(span,2.36,travel);
}
float bend(float along,float phase,float span) {
  return sin(phase*4.81+along*.264)*(.13+.46*smoothstep(5.,24.,along))*
    sin(3.14159*clamp(along/max(1.,span),0.,1.));
}
`

/** Return warm pressure crests, blue return light and the change in slope.
 * The rings are phase contours on the displaced water itself, so breaking
 * waves, boat wash and close foreground silhouettes can all interrupt them. */
export const echoGLSL=storage+/* glsl */`
vec4 soundWaves(vec2 p,float swell,float grain,float spark) {
  vec4 energy=vec4(.0);
  float pixel=clamp(length(fwidth(p)),.018,.38);
  float veil=.72+.31*grain+.21*spark;
  for(int i=0;i<${CAPACITY};i++){
    if(i>=uEchoCount) break;
    vec4 c=uCalls[i],r=uReplies[i];
    if(c.w>.0){
      vec2 delta=p-c.xy;
      float d=length(delta);
      float reach=1.62+c.z*(17.3+5.72*c.z);
      float gap=d-reach+.51*swell+.29*grain;
      if(abs(gap)<6.) {
        float second=gap+2.13+c.z*.81;
        float spacing=.24+pixel*.91+c.z*.16;
        float first=1.-smoothstep(.012,spacing,abs(gap));
        float twin=1.-smoothstep(.0,spacing*.74,abs(second));
        float wash=1.-smoothstep(.02,1.71,abs(gap+.31));
        float wake=1.-smoothstep(.07,.98,abs(second+.17));
        float sound=c.w*veil*smoothstep(.93,2.9,d);
        energy.x+=sound*(first+.51*twin+.187*wash+.096*wake);
        float tilt=gap*wash+.54*second*wake;
        energy.zw+=delta/max(.2,d)*tilt*.131*sound;
      }
    }
    if(r.w>.0) {
      vec2 dir=r.xy-uVessel.xy;
      float span=max(length(dir),.1);
      dir/=span;
      vec2 side=vec2(-dir.y,dir.x);
      vec2 delta=p-uVessel.xy;
      float along=dot(delta,dir);
      float across=dot(delta,side);
      float head=headAt(span,r.z);
      float lag=along-head;
      float tail=min(span,12.+span*.41);
      float onset=1.-smoothstep(.13,.85,r.z);
      float radius=length(p-r.xy)+.11*grain;
      float source=exp(-radius*.52)+.53*(1.-smoothstep(.02,.51,abs(radius-1.-5.86*r.z)));
      energy.y+=source*onset*r.w;
      if(abs(across)<6.&&lag> -2.2&&along<span+1.97) {
        float ahead=1.-smoothstep(.0,1.29,-lag);
        float fringe=1.-smoothstep(.04,tail,lag);
        float sweep=ahead*fringe;
        float trace=smoothstep(-2.,1.22,lag)*(1.-smoothstep(.4,6.,along-span));
        float pulse=.854+.146*cos(3.1*lag-10.8*c.z);
        float width=.21+pixel*.62+smoothstep(1.,17.,along)*.144;
        float y=across-bend(along,c.z,span)+grain*.133+swell*.25;
        float b=abs(y);
        float central=1.-smoothstep(.021,width,b);
        float fork=.34+.71*smoothstep(.7,6.1,lag)+.334*sin(lag*.53-c.z*2.77);
        float edge=1.-smoothstep(.0,width*.76,abs(b-fork));
        float flare=exp(-b*1.37);
        float nose=1.-smoothstep(.13,1.96,length(vec2(.76*lag,y)));
        float ribbon=central+.61*edge*smoothstep(-.18,1.68,lag)+.22*flare;
        float current=sweep*(.65*ribbon*pulse+.33*flare)+.246*trace*ribbon;
        float colour=r.w*veil*(1.-smoothstep(.0,1.69,along-span));
        energy.y+=colour*(current+.911*nose);
        energy.zw+=.047*colour*sweep*(side*y*flare-dir*nose);
      }
    }
  }
  return energy;
}
`

/** A small fan of droplets rises at the reply point and skims back over the
 * crests. Its position is a function of the same clock as the surface lines,
 * including while the shutter is frozen or a photo is rendered at 4K. */
export function createEchoes(shared:Record<string,THREE.IUniform>){
  const clock=echoClock()
  const uniforms={...shared,...clock.uniforms,uEchoPoints:{value:0}}
  const random=seedRandom(90277)
  const max=216
  const points=new Float32Array(CAPACITY*max*3)
  const seeds=Array.from({length:max*3},random)
  const geometry=new THREE.BufferGeometry()
  const material=new THREE.ShaderMaterial({
    name:'Tidepost · answering tide',uniforms,
    transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    vertexShader:/* glsl */`
      uniform float uTime;
      uniform float uStorm;
      uniform float uScreenY;
      uniform vec4 uVessel;
      uniform int uEchoPoints;
      varying vec3 vTint;
      varying float vLife;
      ${swellsGLSL}
      ${storage}
      void main(){
        int i=gl_VertexID/uEchoPoints;
        vec4 c=uCalls[i],r=uReplies[i];
        vec3 seed=position;
        vec2 p;
        float rise;
        float gain;
        float width;
        float wave=c.z*(.783+seed.y*.691)+seed.z*81.;
        if(seed.z<.224) {
          float reach=1.62+c.z*(17.3+5.72*c.z);
          float a=seed.x*6.2831853;
          p=c.xy+vec2(cos(a),sin(a))*(reach-seed.y*1.25);
          rise=.086+seed.y*.28;
          vTint=vec3(1.,.829,.456);
          gain=.68*c.w;
          width=.116;
        }else if(seed.z<.355) {
          float x=fract(wave*.727),a=seed.y*62.83;
          float d=1.237*sqrt(x);
          p=r.xy+vec2(sin(a),cos(a))*d;
          rise=.132+5.75*x*(1.-x)*(.87+seed.x);
          vTint=mix(vec3(.307,.863,1.),vec3(.889,1.,1.),seed.y);
          gain=r.w*(1.-smoothstep(.27,.78,r.z))*sin(3.14159*x);
          width=.45+.43*seed.x;
        }else{
          vec2 dir=r.xy-uVessel.xy;
          float span=max(length(dir),.1);
          dir/=span;
          vec2 side=vec2(-dir.y,dir.x);
          float head=headAt(span,r.z);
          float offset=seed.x*seed.x*min(span,16.+.31*span);
          float along=head+offset;
          float lat=(seed.y-.5)*(1.+smoothstep(.21,2.36,offset)*2.73);
          lat+=.38*sin(wave*4.6)*smoothstep(.0,5.,offset);
          p=uVessel.xy+dir*along+side*(lat+bend(along,c.z,span));
          float leap=fract(wave*.69);
          rise=.076+4.*leap*(1.-leap)*(.19+.63*seed.z*seed.z);
          vTint=mix(vec3(.134,.617,1.),vec3(.78,1.,.962),seed.y);
          gain=r.w*(.55+.62*sin(3.14159*leap))*(1.-.84*seed.x);
          gain*=1.-smoothstep(.0,1.5,along-span);
          width=.105+.16*seed.z;
        }
        float y=surface(p).x+rise;
        vec4 eye=viewMatrix*vec4(p.x,y,p.y,1.);
        float depth=max(.2,-eye.z);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(.51*uScreenY*projectionMatrix[1].y*width/depth,2.1,23.);
        vLife=gain*smoothstep(.44,2.7,depth)*(.76+.24*sin(seed.z*105.+c.z*9.2));
        if(vLife<.018)gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec3 vTint;
      varying float vLife;
      void main(){
        vec2 d=abs(gl_PointCoord-.5);
        float r=length(d);
        float grain=1.-smoothstep(.01,.197,r);
        float halo=.35*exp(-5.31*r);
        float glint=.14*max(exp(-26.*d.x),exp(-26.*d.y));
        float alpha=(grain+halo+glint)*(1.-smoothstep(.331,.5,r))*vLife;
        gl_FragColor=linearToOutputTexel(sRGBTransferEOTF(vec4(vTint,alpha)));
      }
    `
  })
  const positions=new THREE.BufferAttribute(points,3)
  geometry.setAttribute('position',positions)
  const mesh=new THREE.Points(geometry,material)
  mesh.name='听潮 · 发亮的回信'
  mesh.renderOrder=17
  mesh.visible=false
  mesh.frustumCulled=false
  const clearEchoes=()=>{
    clock.clearEchoes()
    mesh.visible=false
  }
  function update(f:EnvironmentFrame,quality:Quality){
    clock.update(f)
    const count=clock.uniforms.uEchoCount.value
    mesh.visible=count>0
    if(!count)return
    const n=quality==='high'?max:quality==='medium'?144:85
    if(uniforms.uEchoPoints.value!==n){
      uniforms.uEchoPoints.value=n
      const group=seeds.slice(0,n*3)
      for(let i=0;i<CAPACITY;i++)points.set(group,i*n*3)
      positions.needsUpdate=true
    }
    geometry.setDrawRange(0,n*count)
  }
  return {
    mesh,uniforms:clock.uniforms,update,clearEchoes,soundHorn:clock.soundHorn,
    dispose(){clearEchoes();geometry.dispose();material.dispose()}
  }
}
