import * as THREE from 'three'
import { createEphemeris } from './ephemeris'

export type Phenomenon = 'none' | 'rainbow' | 'meteors' | 'sunhalo' | 'firesea'
const orbit = createEphemeris()

/** Yaw and pitch in radians, using a THREE camera in YXZ order. */
export function getSkyGuide(day: number, name: Phenomenon) {
  orbit.update({ day, time: 0, dt: 0, storm: 0, magic: 0 })
  const sun = orbit.uniforms.sunlightDir.value
  const moon = orbit.uniforms.moonDir.value
  const source = sun.y >= 0 ? sun : moon
  const yaw = Math.atan2(-source.x,-source.z)
  const altitude = Math.asin(THREE.MathUtils.clamp(source.y,-1,1))
  switch (name) {
    case 'rainbow': return { yaw: Math.atan2(source.x,source.z), pitch: Math.max(.05,.53-.83*altitude) }
    case 'meteors': return { yaw: -.14, pitch: .457 }
    case 'sunhalo': return { yaw, pitch: altitude }
    case 'firesea': return { yaw, pitch: -.269 }
    default: return { yaw, pitch: altitude*.47 }
  }
}

export function rareVector(out: THREE.Vector4, event: Phenomenon, strength: number) {
  const k = THREE.MathUtils.clamp(strength,0,1)
  out.set(event === 'rainbow' ? k : 0,event === 'meteors' ? k : 0,
    event === 'sunhalo' ? k : 0,event === 'firesea' ? k : 0)
}

const trails = 25
const circle = Math.PI * 2
const { smoothstep } = THREE.MathUtils

/**
 * A meteor stream projects from a common radiant. Heads and tangents are unit
 * vectors on great circles. Only their small visible tails need per-pixel work.
 * Every shooting star is a pure function of time so a paused photo stays still.
 */
export function meteorStream(shared: Record<string,THREE.IUniform>) {
  const heads = new THREE.InstancedBufferAttribute(new Float32Array(trails*4),4).setUsage(THREE.DynamicDrawUsage)
  const tangents = new THREE.InstancedBufferAttribute(new Float32Array(trails*4),4).setUsage(THREE.DynamicDrawUsage)
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(trails*2),2)
  for (let i=0;i<trails;i++) tints.setXY(i,i%3===0?0:1,i<16?1:.57)
  const geometry=new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  geometry.setAttribute('startDir',heads)
  geometry.setAttribute('velocityDir',tangents)
  geometry.setAttribute('hue',tints)
  geometry.setIndex([0,1,2,2,1,3])
  geometry.instanceCount=trails
  const material = new THREE.ShaderMaterial({
    name:'Tidepost · meteor ribbons', uniforms:shared, transparent:true, depthWrite:false,
    toneMapped:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader: /* glsl */`
      attribute vec4 startDir;
      attribute vec4 velocityDir;
      attribute vec2 hue;
      varying vec3 vRay;
      varying vec3 vTint;
      varying vec4 vGlow;
      varying float vSize;
      void main(){
        vec3 binormal=cross(startDir.xyz,velocityDir.xyz);
        float along=mix(-.049,velocityDir.w,position.y);
        float d=position.x*.051*hue.y;
        vRay=startDir.xyz-velocityDir.xyz*along+binormal*d;
        vGlow=vec4(along,d,velocityDir.w,startDir.w);
        vTint=mix(vec3(1.,.854,.623),vec3(.436,.736,1.),hue.x);
        vSize=hue.y;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vRay,0.);
        gl_Position.z=gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uClouds;
      uniform float uWind;
      uniform float uNight;
      uniform float uStorm;
      uniform vec4 uRare;
      varying vec3 vRay;
      varying vec3 vTint;
      varying vec4 vGlow;
      varying float vSize;
      void main(){
        vec3 ray=normalize(vRay);
        float d=abs(vGlow.y)/vSize;
        float trail=vGlow.x;
        float headDistance=length(vec2(trail/vSize,d));
        float taper=1.-smoothstep(.0,vGlow.z,abs(trail));
        float core=exp(-d*960.)+.17*exp(-d*173.);
        float spark=exp(-headDistance*468.)+.43*exp(-headDistance*109.);
        float density=core*taper*taper*smoothstep(-.002,.003,trail)+spark*1.56;
        vec2 uv=vec2(.5+atan(ray.x+1e-7,-ray.z)*.159154943-uWind*.00014,
          asin(clamp(ray.y,-1.,1.))*1.13176848);
        float clouds=textureLod(uClouds,uv,1.37).a;
        float veil=smoothstep(.05,.151,ray.y)*(1.-uStorm)*uNight*uRare.y*(1.-.71*clouds);
        vec3 rgb=vTint*vGlow.w*density*veil;
        gl_FragColor=linearToOutputTexel(sRGBTransferEOTF(vec4(rgb,1.)));
      }
    `
  })
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name='Tidepost · falling stars'
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.renderOrder=-998
  const radiant = new THREE.Vector3(.125,.441,-.888).normalize()
  const right = new THREE.Vector3().crossVectors(radiant,new THREE.Vector3(0,1,0)).normalize()
  const up = new THREE.Vector3().crossVectors(right,radiant)
  const tangent = new THREE.Vector3(), head = new THREE.Vector3()
  let previous=-Infinity
  function update(time: number) {
    mesh.visible=shared.uRare.value.y>.001 && shared.uNight.value>.001
    if (!mesh.visible || previous===time) return
    previous=time
    for (let i = 0; i < trails; i++) {
      const progress = (time * (.55+(i%5)*.073)) + i*.618033
      const lap = Math.floor(progress), age = progress-lap
      const off = Math.abs(Math.sin((i + 1.6) * 30.151 + lap*9.93497))
      const angle = (i * .381966 + lap * .123231 + off*.21) * circle
      const phi = i < 11 ? .036 + off*.21 + age*(.38+.39*off)
        : i < 16 ? .33+off*.78+age*1.13 : .074+off*.56+age*.287
      const length = (.137+.18*off) * (.39 + .61*smoothstep(age,.0,.18)) * (i<16?1:.39)
      const intensity = (.68+.69*off)*smoothstep(age,.0,.147)*(1-smoothstep(age,.52,.91))
      const c = Math.cos(phi), s = Math.sin(phi)
      tangent.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
      head.copy(radiant).multiplyScalar(c).addScaledVector(tangent,s)
      tangent.multiplyScalar(c).addScaledVector(radiant,-s)
      heads.setXYZW(i,head.x,head.y,head.z,intensity*(i<16?1:.49))
      tangents.setXYZW(i,tangent.x,tangent.y,tangent.z,length)
    }
    heads.needsUpdate=true
    tangents.needsUpdate=true
  }
  return { mesh, update, dispose() { geometry.dispose(); material.dispose() } }
}

export const spectrumGLSL = /* glsl */`
vec3 spectrum(float t) {
  vec3 center=vec3(.813,.529,.234);
  vec3 q=(vec3(t)-center)/vec3(.231,.234,.255);
  vec3 spectral=exp(-q*q);
  spectral.r+=.339*exp(-sq(t/.192));
  return .24+.95*spectral;
}
`
export const rareSkyGLSL = spectrumGLSL + /* glsl */`
uniform vec4 uRare;

// The outer arc has the reverse colour order. The faint dark interval and
// violet inner ripples keep the two bands legible against bright cloud banks.
vec3 bow(vec3 sky,vec3 ray,vec3 source) {
  float r=acos(clamp(-dot(ray,source),-1.,1.));
  float inner=(r-.696)/.046;
  float outer=(r-.884)/.078;
  float primary=smoothstep(-.26,.074,inner)*(1.-smoothstep(.948,1.197,inner));
  float secondary=smoothstep(-.17,.25,outer)*(1.-smoothstep(.86,1.27,outer));
  float aureole=exp(-abs(inner-.39)*.48);
  float reflected=1.-smoothstep(.636,.747,r);
  float darkGap=smoothstep(.722,.766,r)*(1.-smoothstep(.841,.923,r));
  float opacity=smoothstep(-.013,.09,ray.y)*(.93-.42*uStorm);
  float root=smoothstep(.0,.6,ray.y);
  opacity*=.74+.26*root;
  vec3 first=spectrum(inner);
  vec3 second=spectrum(1.-outer);
  first=mix(first,vec3(.683,.847,1.),.62*uNight);
  second=mix(second,vec3(.612,.744,1.),.53*uNight);
  vec3 colour=sky*(1.-.072*darkGap)+(.057*reflected+.076*aureole)*vec3(1.,.932,.83);
  float pulse=exp(-abs(inner+.35)*2.)*pow(.5+.5*cos(11.*(inner+.21)),2.);
  colour+=vec3(.81,.50,.92)*pulse*.105;
  colour=mix(colour,first,(.526-.096*uNight)*primary);
  colour=mix(colour,second,.265*secondary);
  return mix(sky,colour,uRare.x*opacity);
}

vec3 iceCrystals(vec3 sky,vec3 ray,vec3 source) {
  float angle=acos(clamp(dot(ray,source),-1.,1.));
  vec3 axis=normalize(cross(source,vec3(0.,1.,0.)));
  vec2 offset=vec2(dot(ray,axis),dot(ray,cross(axis,source)));
  float arc=angle-.38397;
  float glass=exp(-abs(arc)*63.)*.15 + exp(-abs(arc)*17.)*.089;
  float hue=1.-smoothstep(-.016,.015,arc);
  float dispersion=.42*exp(-sq(arc/.0096));
  float ghost=exp(-abs(angle-.80285)*138.)*.093;
  float height=ray.y-source.y;
  float streak=exp(-abs(height)*133.)*smoothstep(.154,.305,angle)*(1.-smoothstep(.5,1.1,angle));
  float tangency=abs(arc-.16*abs(offset.x));
  float upper=exp(-tangency*98.-abs(offset.x)*5.)*smoothstep(.05,.32,offset.y);
  float dogs=exp(-length(vec2(arc*39.,height*56.)))+.82*exp(-length(vec2(arc*16.,height*149.)));
  vec3 gold=mix(vec3(1.,.833,.529),vec3(.569,.791,1.),uNight);
  vec3 c=sky*(1.-.052*(1.-smoothstep(-.03,.0,arc)));
  c+=gold*(glass+.069*streak+.978*dogs+upper*.28+ghost);
  c=mix(c,spectrum(hue)*.76+.3,dispersion*.69);
  return mix(sky,c,uRare.z*smoothstep(-.01,.058,ray.y)*(1.-.72*uStorm));
}
`
