import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial,
} from 'three'
import type { Room } from './room'
import { Sprites } from '../vessel/spray'
import { randomStream, TAU } from '../vessel/model'

/** Soft penumbrae at the contact patches that fall between shadow texels on
 * the counter. The shapes belong to the individual desk items. */
function shadows(room:Room) {
  const position:number[]=[],uv:number[]=[],mask:number[]=[],idx:number[]=[]
  const patch=(x:number,z:number,w:number,d:number,angle:number,opacity:number,round=.047)=>{
    const n=position.length/3,c=Math.cos(angle),s=Math.sin(angle)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const a=u*(w*.5+.114),b=v*(d*.5+.114)
      position.push(x+c*a+s*b,.0023,z+c*b-s*a)
      uv.push(a,b)
      mask.push(w*.5,d*.5,opacity,round)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  patch(-1.101,-.384,.399,.399,0,.712,.193)
  patch(-1.047,.269,.497,.289,.244,.683,.046)
  patch(-1.013,.492,.261,.188,.244,.383,.061)
  patch(-.385,.315,.583,.663,.113,.691)
  patch(.292,.453,.683,.509,-.141,.714)
  patch(.157,-.419,.729,.407,-.087,.67)
  patch(1.243,-.481,.869,.424,-.23,.58)
  patch(1.046,.291,.886,.567,-.14,.682,.144)
  patch(.163,.005,.137,.137,0,.629,.067)
  patch(-.036,-.021,.166,.166,0,.606,.078)
  patch(-1.842,-.332,.437,.364,.071,.523)
  patch(1.804,-.391,.421,.45,-.11,.512)
  patch(-.676,-.471,.183,.183,0,.592,.091)
  // A single draw range tracks the souvenirs that have actually come home.
  // It also handles a save being replaced by an earlier one in the same room.
  const counts=[idx.length]
  for(const [x,z,r] of [[-.756,.526,.048],[-.856,.58,.044],[-.792,.626,.041],[-.952,.627,.05],[-.729,.637,.046]]) {
    patch(x,z,r*2,r*2,0,.516,r)
  }
  counts[1]=idx.length
  patch(-.784,-.094,.183,.183,0,.604,.091)
  counts[2]=counts[3]=counts[4]=idx.length
  patch(-.281,-.275,.195,.195,0,.639,.094)
  counts[5]=idx.length
  patch(-.118,.714,.083,.083,-.126,.452,.04)
  patch(-.019,.729,.139,.018,-.126,.451,.008)
  counts[6]=idx.length
  patch(.525,-.066,.156,.156,0,.537,.077)
  patch(.535,-.049,.248,.241,0,.317,.12)
  counts[7]=idx.length
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(position),3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  g.setAttribute('shape',new BufferAttribute(new Float32Array(mask),4))
  g.setIndex(idx)
  room.changes.push(f=>g.setDrawRange(0,counts[f.stock.letters]))
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,toneMapped:false,
    vertexShader:`
      attribute vec4 shape;
      varying vec2 vUV;
      varying vec4 vShape;
      void main() {
        vUV=uv; vShape=shape;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 vUV;
      varying vec4 vShape;
      void main(){
        vec2 offset=abs(vUV)-vShape.xy+vShape.w;
        float sd=length(max(offset,vec2(0.)))+min(max(offset.x,offset.y),0.)-vShape.w;
        float fade=.64*(1.-smoothstep(-.046,.042,sd))+.36*(1.-smoothstep(-.049,.111,sd));
        gl_FragColor=vec4(.019,.006,.004,vShape.z*fade);
        #include <colorspace_fragment>
      }
    `,
  })
  const shadow=new Mesh(g,mat)
  shadow.name='桌面 · 物件底影'
  shadow.renderOrder=-2
  room.root.add(shadow)
}
function shafts(room:Room) {
  const pos:number[]=[],uv:number[]=[],index:number[]=[]
  const ray=(x:number,z:number,w:number,h:number,reach:number)=>{
    const i=pos.length/3
    for(const [s,t] of [[-1,0],[1,0],[1,1],[-1,1]]){
      pos.push(x+t*.656+w*s*(1+t*.313),h-t*h,z+reach*t)
      uv.push(s,t)
    }
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  ray(-.826,-.865,.279,1.387,1.386)
  ray(-.263,-.902,.437,1.373,1.721)
  ray(.347,-.889,.178,1.366,1.54)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  geometry.setIndex(index)
  const night={value:0},sway={value:0}
  const material=new ShaderMaterial({
    uniforms:{uNight:night,uTime:sway},transparent:true,toneMapped:false,
    depthWrite:false,side:DoubleSide,forceSinglePass:true,blending:AdditiveBlending,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform float uNight;
      uniform float uTime;
      void main(){
        float t=vUv.y;
        float m=1.-smoothstep(.48,1.,abs(vUv.x));
        float detail=.75+.17*sin(vUv.x*18.06+uTime*.31)+.07*sin(vUv.x*84.13+.17);
        float shape=m*detail*smoothstep(0.,.17,t)*(1.-smoothstep(.41,1.,t));
        gl_FragColor=vec4(mix(vec3(1.,.768,.448),vec3(.21,.379,.701),uNight),shape*mix(.137,.056,uNight));
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new Mesh(geometry,material)
  mesh.name='窗缝间的光束'
  mesh.renderOrder=2
  room.root.add(mesh)
  room.pulses.push(f=>{night.value=f.night;sway.value=f.still?0:f.time})
}
function motes(room:Room) {
  const rng=randomStream(7838),n=room.q==='low'?53:room.q==='medium'?96:148
  const dust=new Sprites(room.root,n+9,'窗下微尘')
  const spots=Array.from({length:n},(_,i)=>{
    const lamp=i%4===0
    return {
      x:lamp?-.94+.592*(rng()-.5):rng()*2.42-1.356,
      z:lamp?rng()*.483-.371:rng()*1.461-.806,
      y:lamp?.11+.539*rng():.16+1.058*rng(),
      freq:.18+rng()*.362,off:TAU*rng(),radius:.0014+.0037*rng()**2,lamp,
    }
  })
  room.pulses.push(f=>{
    dust.clear()
    const time=f.still?0:f.time
    for(const dot of spots){
      const t=time*dot.freq+dot.off
      const x=dot.x+.119*Math.sin(t+dot.off),y=dot.y+.109*Math.sin(t*.763),z=dot.z+.038*Math.cos(t)
      const a=(.267+.273*Math.sin(1.86*t))*(dot.lamp?f.lamp:1-f.night*.869)
      dust.dot(x,y,z,dot.radius,dot.radius,0,0xffecb9,a,dot.radius>.0034?1:0)
    }
    dust.dot(-1.068,.598,-.111,.526,.336,0,0xffb454,.123*f.lamp,1)
    const pulse=.317+.463*Math.cos(time*.686-.549)**4
    dust.dot(-1.913,1.481,-7.778,.511,.431,0,0xffcc83,pulse*f.night,1)
    dust.dot(-1.913,1.481,-7.778,.138,.159,.14,0xfff4c6,(.326+.58*pulse)*f.night,2)
    dust.flush()
  })
}
export function atmosphere(room:Room){
  shadows(room)
  if(room.q!=='low')shafts(room)
  motes(room)
}
