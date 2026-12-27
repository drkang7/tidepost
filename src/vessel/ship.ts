import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group,
  Mesh, MeshPhongMaterial, ShaderMaterial, Sphere, Vector3,
} from 'three'
import type { Quality, Vessel } from '../contracts'
import { attach, clamp, enamel, ink, liveries, Model, release, step, type Livery, type V } from './model'
import { hull } from './hull'
import { cabin, catOrigin, flagOrigin, lantern } from './cabin'
import { postmark } from './postmark'
import { createSignals, type Signal } from './signals'
import { companionFinish, hullFinish, surfaceFinish } from './finish'
import { daylight } from './bridge'
import { Companion, type CompanionView } from './companion'

export interface PostVessel extends Vessel {
  signal(kind:Signal):void
  observe(view:CompanionView|null):void
}

type PaintFn=(scheme:Livery)=>void

function pennant(group:Group,q:Quality,mat:MeshPhongMaterial,repaints:PaintFn[]) {
  // Coordinates in the rest pattern are mapped to the same travelling wave,
  // including the embroidered crest. The visible face can flip with the wind.
  const cloth=new Model(q)
  const width=1.233,height=.619
  const segment=(u:number,v:number,c:'sail'|'badge'|'stamp')=>{
    const notch=1-.182*step(.698,1,u)*(1-Math.abs(.5-v)*2)
    cloth.point(width*u*notch,height*(v-.5),0,c,v<.08?.85:1)
  }
  const panel=(x:number,to:number,low:number,high:number,p:'sail'|'badge'|'stamp')=>{
    const cols=cloth.count(Math.ceil(29*(to-x)),4)
    const start=cloth.length
    for(const r of [low,high])for(let i=0;i<=cols;i++)segment(x+(to-x)*i/cols,r,p)
    cloth.join(start,start+cols+1,cols+1,false)
  }
  // The pale rectangle is part of the cut cloth. An overlaid rigid decal
  // would disappear into the crests of larger waves when viewed edge-on.
  const edge=[0,.183,.59,1],rows=[0,.052,.26,.5,.74,.948,1]
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<3;i++){
    const p=j===0||j===5?'badge':i===1&&(j===2||j===3)?'stamp':'sail'
    panel(edge[i],edge[i+1],rows[j],rows[j+1],p)
  }
  for(const sign of [-1,1]) {
    for(const side of [-1,1]) {
      const seam:V[]=[]
      for(let i=0;i<=8;i++){
        const t=i/8
        seam.push([width*(.3865+.2035*side*t),-.029+.176*t,.008*sign])
      }
      cloth.pipe(seam,.011,'ink',6)
    }
    cloth.disc([.3865*width,-.029,sign*.018],.045,.018,'sash',15)
    cloth.disc([.3865*width,-.029,sign*.029],.022,.007,'badge',10)
  }
  const { mesh,tint }=attach(group,cloth,mat,'双尾邮旗')
  const lamp={value:0}
  mat.name='双尾邮旗 · 棉帆布'
  mat.shininess=8
  mat.specular.setHex(0x161319)
  mat.customProgramCacheKey=()=>'tidepost-twill-1'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uSignal=lamp
    shader.vertexShader='varying vec3 vSail;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSail=position;')
    shader.fragmentShader='varying vec3 vSail; uniform float uSignal;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float d=length(vSail+vec3(.136,.321,0.));
        float woven=sin((vSail.x+vSail.z)*274.)*sin(vSail.y*261.);
        float near=1.-smoothstep(.002,.011,length(fwidth(vSail)));
        outgoingLight+=diffuseColor.rgb*(.076+uSignal*(.063+exp(-d*2.82)))*vec3(1.,.683,.296);
        outgoingLight*=1.+.073*woven*near;
        #include <opaque_fragment>
      `)
  }
  repaints.push(tint)
  mesh.position.set(flagOrigin[0],flagOrigin[1]-.054,flagOrigin[2])
  const g=mesh.geometry
  g.boundingSphere=new Sphere(new Vector3(.45,0,.46),1.34)
  const p=g.getAttribute('position') as BufferAttribute
  p.setUsage(DynamicDrawUsage)
  const rest=p.array.slice()
  let phase=0,prev=-1,angle=.47
  return function update(t:number,dt:number,speed:number,turn:number,wind:number,night:number){
    lamp.value=night
    const rush=clamp(Math.abs(speed)/16)
    const gust=.45+.27*wind+.43*rush
    const target=-.27+1.032*rush+.171*turn+.148*Math.sin(t*1.23)
    if(prev<0||t<prev||t-prev>.28){phase=t*(5+5*gust);angle=target}
    else{
      phase+=(t-prev)*(5+5*gust)
      angle+=(target-angle)*(1-Math.exp(-dt*5.5))
    }
    prev=t
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<p.count;i++){
      const u=rest[i*3],v=rest[i*3+1],rel=u/width
      const flutter=phase-8.54*rel+v*1.183
      const billow=rest[i*3+2]+(.113*Math.sin(flutter)+.071*Math.cos(.47*phase-rel*4.2))*rel*gust
      const y=v-.243*rel*(1.029-.63*gust)+.068*rel*Math.cos(flutter*.719)
      const shortened=u*(1.-.024*gust-.087*rel*rel*gust*gust)
      p.setXYZ(i,c*shortened-s*billow,y,s*shortened+c*billow)
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
}


/** One camera-facing batch for the navigation lamps. Depth testing allows the
 * visor and mast to occlude them without additional per-frame visibility rays. */
function aureoles(group:Group){
  const centers:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[]
  const halo=(p:V,c:number,r:number)=>{
    const start=centers.length/3
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const k=ink(c)
      centers.push(...p);uv.push(x,y,r);colors.push(k.r,k.g,k.b)
    }
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  halo(lantern.toArray(),0xffba4a,1.07)
  halo([-.816,2.143,1.057],0xff9825,.715)
  halo([0,2.741,-1.965],0xffce7d,.723)
  halo([1.035,2.965,-1.255],0x50ed99,.473)
  halo([-1.035,2.965,-1.255],0xff3014,.461)
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(centers),3))
  g.setAttribute('glow',new BufferAttribute(new Float32Array(uv),3))
  g.setAttribute('tint',new BufferAttribute(new Float32Array(colors),3))
  g.setIndex(indices)
  const intensity={value:.12}
  const m=new ShaderMaterial({
    uniforms:{uIntensity:intensity},
    transparent:true, depthWrite:false, blending:AdditiveBlending, toneMapped:false,
    vertexShader:`
      attribute vec3 glow;
      attribute vec3 tint;
      varying vec2 vCoord;
      varying vec3 vColor;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        view.xy+=glow.xy*glow.z;
        view.z+=.17*glow.z;
        gl_Position=projectionMatrix*view;
        vCoord=glow.xy;
        vColor=tint;
      }
    `,
    fragmentShader:`
      uniform float uIntensity;
      varying vec2 vCoord;
      varying vec3 vColor;
      void main(){
        float d=length(vCoord);
        float a=pow(max(0.,1.-d),3.)+exp(-d*d*25.)*.32;
        gl_FragColor=vec4(vColor,a*uIntensity);
        #include <colorspace_fragment>
      }
    `,
  })
  const f=new Mesh(g,m)
  f.name='航灯光晕'
  f.renderOrder=4
  group.add(f)
  return (night:number)=>{ intensity.value=.105+.83*night }
}

export function createVessel(q:Quality):PostVessel {
  const group=new Group()
  group.name='潮汐邮局 · 邮艇'
  const paint=enamel()
  const batch=new Model(q,surfaceFinish),glass=new Model(q),lights=new Model(q)
  const tints:PaintFn[]=[]
  hull(batch)
  cabin(batch,glass,lights)
  const coat=companionFinish(group,catOrigin)
  const cat=postmark(group,q,coat.material,tints)
  const companion=new Companion(group)
  const shell=attach(group,batch,paint,'邮船 · 船体与甲板')
  const finish=hullFinish(shell.mesh.geometry,q)
  shell.mesh.material=finish.material
  tints.push(shell.tint)
  const flag=pennant(group,q,paint,tints)
  const signals=createSignals(group,q,paint)
  const windows=daylight(group,glass,lights)
  const halo=aureoles(group)
  let active=0
  function update(time:number,dt:number,speed:number,turn:number,night:number,wind:number) {
    flag(time,dt,speed,turn,wind,night)
    const mood=companion.update(time,dt,speed,turn,night,wind)
    const gesture=signals.update(time,dt,speed,turn,night,wind,mood?.busy)
    finish.update(time,night,gesture.jump)
    coat.update(night)
    cat(time,speed,turn,wind,gesture,mood)
    windows(time,night)
    halo(night+.46*gesture.horn+.146*gesture.look)
  }
  update(0,0,0,0,0,0)
  return {
    root:group, lantern:lantern.clone(), update,
    signal(kind){signals.signal(kind);companion.signal(kind)},
    observe(view){companion.observe(view)},
    setLivery(i:number){
      const next=Number.isInteger(i)&&i>=0&&i<liveries.length?i:0
      if(active===next)return
      active=next
      for(const tint of tints)tint(liveries[next])
    },
    dispose(){ companion.observe(null);finish.dispose();release(group) },
  }
}
