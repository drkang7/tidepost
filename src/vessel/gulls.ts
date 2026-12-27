import { DynamicDrawUsage, Group, InstancedMesh, Mesh, Object3D } from 'three'
import type { EnvironmentFrame, Quality } from '../contracts'
import { shapeKeys } from './cetacean'
import { clearance, type Shore } from './spray'
import { clamp, enamel, Model, randomStream, step, TAU } from './model'

const white=0xfff8df, mantle=0xd4e0e2, primary=0x20374b, beak=0xf9ac34
function model(q:Quality){
  const m=new Model(q==='high'?'medium':'low')
  m.ball([0,0,0],[.105,.106,.305],white,12,8)
  m.ball([0,.059,-.262],[.092,.092,.118],white,11,8)
  m.rod([0,.059,-.353],[0,.041,-.476],.037,beak,8,.011)
  for(const s of [-1,1]) {
    m.ball([s*.075,.078,-.313],[.014,.015,.014],primary,7,5)
    if(q!=='low')m.rod([s*.038,-.044,.173],[s*.053,-.082,.306],.013,beak,6,.009)
    // The outer primaries can fan out while the elbow folds on the upstroke.
    const sections=[
      [.042,.039,-.153,.161,.041],[.147,.087,-.183,.167,.032],
      [.289,.153,-.181,.141,.023],[.431,.196,-.158,.126,.018],
      [.581,.193,-.111,.126,.016],[.742,.146,-.017,.151,.012],
      [.879,.067,.131,.196,.009],[.949,.024,.248,.254,.004],
    ]
    for(let i=0;i<sections.length;i++) {
      const [x,y,z0,z1,h]=sections[i]
      for(let j=0;j<6;j++){
        const t=j*TAU/6,u=.5+.5*Math.sin(t)*s
        const color=i>=6?primary:i===5&&u>.5?primary:Math.cos(t)>0?mantle:white
        m.point(s*x,y+Math.cos(t)*h,z0+(z1-z0)*u,color)
      }
      if(i>0)m.join(m.length-12,m.length-6,6)
    }
    m.cover(m.length-6,6)
    if(q!=='low')for(let j=0;j<3;j++) {
      const x=.585+j*.084
      m.tri([s*x,.167-j*.039,.107],[s*(x+.117),.124-j*.038,.139],[s*(x+.177),.091-j*.027,.201+j*.023],primary)
    }
    m.plate([0,-.018,.149],[s*.064,.006,.135],[s*.167,.055,.411],[0,.062,.437],white)
  }
  const {geometry}=m.seal()
  shapeKeys(geometry,[1,-1].map(sign=>(x,y,z,out)=>{
    const ax=Math.abs(x)
    if(ax<=.098||z>.289)return
    const elbow=.377
    const root=.087
    const a=sign*.757*step(.102,.366,ax)
    const b=sign*.906*step(.421,.854,ax)
    const anchor=Math.max(0,Math.min(elbow,ax)-root)
    const wrist=Math.max(0,ax-elbow)
    out.x=Math.sign(x)*(root+anchor*Math.cos(a)+wrist*Math.cos(b+a*.361))
    out.y=y+anchor*Math.sin(a)+wrist*Math.sin(b+a*.352)
    out.z=z+.084*step(.542,.941,ax)*(sign>0?.98:-.25)
  }))
  return geometry
}

export function gulls(group:Group,q:Quality) {
  const count=q==='low'?8:q==='medium'?13:18
  const g=model(q),mat=enamel()
  const flock=new InstancedMesh(g,mat,count)
  flock.name='银鸥群'
  flock.instanceMatrix.setUsage(DynamicDrawUsage)
  flock.castShadow=q!=='low'
  flock.frustumCulled=false
  flock.userData.noReflection=true
  group.add(flock)
  const morph=new Mesh(g,mat)
  const pose=new Object3D()
  const rng=randomStream(250376)
  let centreX=0,centreZ=0,followX=0,followZ=0,seen=false
  const birds=Array.from({length:count},(_,i)=>{
    const close=i<3
    const ring=i<3?i:i<8?3:4
    const radius=close?11.5+5.41*i:42+5.1*(i%5)+rng()*9
    const spin=(ring%2?-1:1)*(close?.473/(1+.5*i):ring===3?.156:.122)
    const height=close?6.83+2.13*i:12.1+4.84*rng()+(i%5)*1.84
    const size=(close?.875:.978)+.179*rng()
    const offset=close?i*1.78+.349:(ring===3?.691:3.26)+(i%5)*.173+rng()*.077
    return {close,radius,spin,height,size,offset,freq:4.89+1.3*rng(),beat:rng()*TAU}
  })
  return function update(f:EnvironmentFrame,land:readonly Shore[]) {
    const {boat,time,dt,storm,camera}=f
    const daylight=step(-.218,.153,Math.cos((f.day-.5)*TAU))
    const keep=Math.round(2+(count-2)*daylight*(1-.621*storm))
    // setMorphAt allocates the weight texture on its first invocation.
    // Allocate against capacity even if this visit begins after dark.
    const updating=flock.morphTexture?keep:count
    const dist=Math.hypot(boat.x-centreX,boat.z-centreZ)
    if(!seen||dist>69) {
      centreX=boat.x;centreZ=boat.z
      followX=followZ=0;seen=true
    }
    const k=1-Math.exp(-1.086*dt)
    const dx=(boat.x-centreX)*k,dz=(boat.z-centreZ)*k
    centreX+=dx;centreZ+=dz
    if(dt>0){
      followX+=(dx/dt-followX)*Math.min(1,dt*3.89)
      followZ+=(dz/dt-followZ)*Math.min(1,dt*3.89)
    }
    for(let i=0;i<updating;i++) {
      const b=birds[i]
      const a=time*b.spin+b.offset, phase=b.beat
      const x=centreX+Math.cos(a)*b.radius+Math.cos(time*.26+phase)*1.879
      const z=centreZ+Math.sin(a)*b.radius*.843+Math.sin(time*.491+phase)*2.171
      const vx=followX-Math.sin(a)*b.radius*b.spin-.486*Math.sin(time*.26+phase)
      const vz=followZ+Math.cos(a)*b.radius*b.spin*.843+1.066*Math.cos(time*.491+phase)
      const room=clearance(land,x,z)
      const lift=step(31,-9,room)*(b.close?29:21)
      const h=b.height+2.13*Math.sin(time*.72+phase)+1.103*Math.cos(a*1.883+phase)+storm*5.192+lift
      const cameraDist=Math.hypot(camera.position.x-x,camera.position.z-z)
      const y=h+step(7.42,0,cameraDist)*step(5.93,0,Math.abs(camera.position.y-h))*5.77
      const flap=step(.18,.843,Math.sin(time*.92+phase))
      const power=(.164+flap*.791)*Math.sin(time*b.freq*2.36+phase)
      morph.morphTargetInfluences![0]=Math.max(0,power)
      morph.morphTargetInfluences![1]=Math.max(0,-power)
      flock.setMorphAt(i,morph)
      const yaw=Math.atan2(-vx,-vz),bank=clamp(b.spin*.542,-.35,.35)+.162*Math.sin(time*1.538+phase)
      pose.position.set(x,y,z)
      pose.rotation.set(.081*Math.sin(time*.72+phase)+.051*power,yaw,bank,'YXZ')
      pose.scale.setScalar(b.size)
      pose.updateMatrix()
      flock.setMatrixAt(i,pose.matrix)
    }
    flock.instanceMatrix.needsUpdate=true
    flock.count=keep
    if(flock.morphTexture)flock.morphTexture.needsUpdate=true
  }
}
