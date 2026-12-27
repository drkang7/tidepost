import * as THREE from 'three'
import { coat, type PaintState } from './coating'
import type { C, V } from './atelier'

export interface Glow {
  p: V
  r: number
  tint: C
  wake: boolean
  power: number
}
export interface Shade { centre:V, axisX:V, axisZ:V, opacity:number }

type Host = {
  root:THREE.Group
  onDispose(fn:()=>void):void
  animate(fn:(t:number,dt:number,night:number,lit:number,wind:number)=>void):void
}

/** Accumulate lamplight in one scalar per vertex at build time. The night clock fades
 * it in without adding real-time lights or further shadow passes to the world. */
export function heat(material:THREE.MeshLambertMaterial,amount:{value:number},paint:PaintState){
  material.onBeforeCompile=shader=>{
    coat(shader,paint)
    shader.uniforms.duskHeat=amount
    shader.vertexShader='attribute float aHeat; varying float vHeat;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vHeat = aHeat;')
    // Roof boards, petals and paths are double-sided. Bias either face towards
    // the key light, otherwise inward winding produces dark stipples at noon.
    const shadow=THREE.ShaderChunk.shadowmap_vertex.replace(
      'shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias',
      'shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias * ((directionalShadowMatrix[ i ] * vec4(shadowWorldNormal, 0.)).z > 0. ? -1. : 1.)')
    shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',shadow)
    shader.fragmentShader='varying float vHeat; uniform float duskHeat;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += (diffuseColor.rgb + vec3(.026)) * vec3(1.,.459,.113) * duskHeat * vHeat;
        if(abs(vPigment.w-10.)<.25){
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float rise=.364+.412*facing+.208*normal.y;
          float edge=pow(1.-facing,2.6);
          totalEmissiveRadiance+=diffuseColor.rgb*(.073+.326*mod(pigmentClock.w,2.))*rise;
          totalEmissiveRadiance+=vec3(.076,.047,.033)*edge;
        }
      `)
  }
}

export function bakeHeat(geo:THREE.BufferGeometry,lights:Glow[]){
  const p=geo.getAttribute('position').array
  const strength=new Float32Array(p.length/3)
  for(const {p:[x,y,z],r,power,wake} of lights){
    if(wake||power<=0)continue
    const spread=r*2.53
    const k=1/(spread*spread)
    for(let i=0;i<p.length;i+=3){
      const dx=x-p[i]
      if(dx>spread||dx< -spread)continue
      const dy=y-p[i+1],dz=z-p[i+2]
      const v=1-(dx*dx+dy*dy+dz*dz)*k
      if(v>0)strength[i/3]+=v*v*power
    }
  }
  geo.setAttribute('aHeat',new THREE.BufferAttribute(Uint8Array.from(strength,v=>Math.min(255,Math.round(v*85))),1,true))
}

export function glowCloud(host:Host,lights:Glow[]){
  if(!lights.length)return
  const p:number[]=[],offset:number[]=[],tone:number[]=[],size:number[]=[]
  for(const {p:origin,r,tint,wake,power} of lights){
    const c=new THREE.Color(tint)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      p.push(...origin)
      offset.push(u,v)
      tone.push(c.r,c.g,c.b)
      size.push(r,power,wake?1:0)
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(offset,2))
  geometry.setAttribute('aTone',new THREE.Float32BufferAttribute(tone,3))
  geometry.setAttribute('aSize',new THREE.Float32BufferAttribute(size,3))
  const pulse={value:new THREE.Vector3()}
  const material=new THREE.ShaderMaterial({
    name:'Quayside lamp glass',
    uniforms:{pulse},
    blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 aTone;
      attribute vec3 aSize;
      uniform vec3 pulse;
      varying vec2 vOffset;
      varying vec4 vGlow;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.0);
        float flicker=.97+.025*sin(pulse.x*3.67+position.x)+.023*sin(pulse.x*5.03+position.z);
        float t=mix(.034+.78*pulse.y,.56*pulse.z,aSize.z);
        float fade=1.-smoothstep(79.,285.,-p.z);
        vGlow=vec4(aTone,flicker*t*aSize.y*fade);
        vOffset=uv;
        float worldScale=length(modelMatrix[0].xyz);
        float r=aSize.x*worldScale;
        p.xy+=uv*r;
        p.z+=r*.267;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec2 vOffset;
      varying vec4 vGlow;
      void main(){
        float d=dot(vOffset,vOffset);
        float bright=(exp(-5.9*d)*.43+exp(-31.0*d)*.41)*(1.-smoothstep(.6,1.,d));
        gl_FragColor=vec4(vGlow.rgb,vGlow.a*bright);
        #include <colorspace_fragment>
      }
    `,
  })
  const halos=new THREE.Mesh(geometry,material)
  halos.name='windowlight'
  halos.renderOrder=8
  host.root.add(halos)
  host.animate((t,_dt,n,lit)=>{pulse.value.set(t,n,lit)})
  host.onDispose(()=>material.dispose())
}

export function shadeCloud(host:Host,shades:Shade[]){
  if(!shades.length)return
  const p:number[]=[],color:number[]=[]
  for(const {centre:c,axisX:u,axisZ:v,opacity} of shades){
    const point=(a:number)=>{
      const x=Math.cos(a),z=Math.sin(a)
      p.push(c[0]+u[0]*x+v[0]*z,c[1]+u[1]*x+v[1]*z,c[2]+u[2]*x+v[2]*z)
      color.push(1,1,1,0)
    }
    for(let i=0;i<13;i++){
      p.push(...c);color.push(1,1,1,opacity)
      point((i+1)*Math.PI*2/13)
      point(i*Math.PI*2/13)
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,4))
  const material=new THREE.MeshBasicMaterial({
    name:'Soft contact shadows',
    color:0x18252c,transparent:true,depthWrite:false,vertexColors:true,side:THREE.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  material.forceSinglePass=true
  const mesh=new THREE.Mesh(geometry,material)
  mesh.renderOrder=-1; mesh.name='contact'
  host.root.add(mesh)
  host.onDispose(()=>material.dispose())
}
