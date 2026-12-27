import * as THREE from 'three'
import {home,ports,type Harbor} from '../content/world'
import {type Clock,type V,type Xyz,leadPoint,site,stations,TAU,fade,rnd,sin,cos,min,planarDistance,cap,attention} from './timeline'
import {Facets,SparkBatch} from './paint'

/** The two wing panels share the same elbow line. Their hinge angles use a
 * deliberate phase delay, so the tips flex behind the shoulder stroke. */
function origami(){
  const b=new Facets()
  const white=0xffefce,amber=0xffba63,hot=0xe06033,paper=0xfffaf0,cool=0xb9dce6
  const prow:Xyz=[0,.086,.819],neck:Xyz=[0,.228,.479],chin:Xyz=[0,.007,.459]
  const keel:Xyz=[0,-.124,.011],tail:Xyz=[0,-.044,-.632],ridge:Xyz=[0,.131,-.287]
  for(const s of [-1,1]){
    const root:Xyz=[s*.092,.025,.336]
    const back:Xyz=[s*.089,.037,-.366]
    const face:Xyz=[s*.079,.101,.538]
    b.tri(prow,face,neck,0xe89e43)
    b.tri(prow,face,chin,hot)
    b.tri([0,.086,.821],[s*.024,.072,.747],[0,.043,.779],0x603832)
    b.tri(neck,face,root,paper)
    b.tri(root,face,chin,white)
    b.tri(neck,root,ridge,white)
    b.tri(ridge,root,back,paper)
    b.tri(root,chin,keel,0xd5895c)
    b.tri(root,keel,back,amber)
    b.tri(keel,back,tail,0xd46a4b)
    b.tri(tail,back,ridge,paper)
    // A stamped eye and a tiny red stripe along the belly seam.
    b.tri([s*.084,.136,.524],[s*.082,.158,.451],[s*.092,.103,.422],0x513c3a)
    b.tri([s*.095,.022,.164],[s*.094,.022,-.197],[s*.094,.059,-.066],hot)
    const joint:Xyz=[s*.574,.097,.224],jointBack:Xyz=[s*.574,.047,-.456]
    const crease:Xyz=[s*.574,.124,-.153]
    const wingtip:Xyz=[s*1.303,.079,-.183],cut:Xyz=[s*1.077,.056,-.32]
    const feather:Xyz=[s*1.141,.031,-.426],inner:Xyz=[s*.799,.01,-.379]
    b.tri(root,joint,crease,paper,1,1.026)
    b.tri(root,back,crease,white,1)
    b.tri(back,jointBack,crease,cool,1)
    b.tri(joint,crease,wingtip,0xffefc6,1)
    b.tri(crease,cut,wingtip,paper,1)
    b.tri(crease,inner,cut,0xffc173,1)
    b.tri(cut,inner,feather,0xb84635,1)
    b.tri(wingtip,[s*1.094,.087,-.091],[s*1.086,.071,-.273],0x743c3b,1)
    b.tri(crease,jointBack,inner,white,1)
    b.tri(jointBack,inner,[s*.732,-.012,-.53],0xc6dce8,1)
    b.tri([s*.574,.104,.194],[s*.574,.127,.122],[s*1.156,.092,-.111],0xec8c48,1)
    b.tri(tail,back,[s*.318,.061,-.937],white,2)
    b.tri(tail,[s*.317,.058,-.937],[s*.041,.012,-.826],amber,2)
    // The envelope folds along its seam before the gull clears the mailbox.
    b.tri([s*.692,.413,0],[s*.692,-.413,0],[0,-.111,.057],0xe9b86f,4)
    b.tri([s*.692,-.413,0],[0,-.417,.012],[0,-.084,.068],0xffe6b3,4)
    b.tri([0,.417,.003],[s*.692,.413,0],[0,-.096,.07],0xfaf2cf,5)
    b.quad([s*.692,.413,.013],[s*.69,.365,.014],[0,-.125,.089],[0,-.086,.09],hot,5)
    b.quad([s*.679,-.412,.019],[s*.654,-.412,.019],[0,-.041,.082],[0,-.023,.083],0xd58244,4)
    b.quad([s*.481,.32,.018],[s*.491,.298,.027],[s*.211,.298,.047],[s*.211,.32,.047],0xd24535,5)
  }
  for(let i=0;i<9;i++){
    const t=TAU*i/9,u=TAU*(i+1)/9
    b.tri([0,-.059,.117],[.096*cos(t),-.059+.096*sin(t),.103],[.096*cos(u),-.059+.096*sin(u),.103],hot,5)
  }
  b.tri([-.058,-.041,.123],[.058,-.041,.123],[0,-.113,.129],0xffdb95,5)
  b.tri([-.057,-.042,.123],[-.034,-.017,.122],[0,-.043,.126],0xffdb95,5)
  b.tri([.057,-.042,.123],[.034,-.017,.122],[0,-.043,.126],0xffdb95,5)
  return b.geometry()
}
const wingVS=/* glsl */`
  attribute vec3 aTint;
  attribute float aMark;
  attribute vec4 wings;
  varying vec3 vTint;
  varying vec3 vPoint;
  varying float vPower;
  void main() {
    float pulse=wings.x;
    float spread=wings.y;
    float open=wings.z;
    float power=wings.w;
    vec3 p=position;
    if(aMark>.5&&aMark<1.5){
      float lean=.19+.54*sin(pulse)*spread+.064*sin(2.*pulse);
      float reach=.03+.717*sin(pulse-.864)*spread-.117*cos(pulse*.511);
      float inside=clamp(abs(p.x)-.092,0.,.482);
      float outer=max(0.,abs(p.x)-.574);
      p.x=sign(p.x)*(.092+inside*cos(lean)+outer*cos(reach));
      p.y+=inside*sin(lean)+outer*sin(reach);
      p.z+=outer*.127*cos(pulse-.739)*spread;
    }else if(aMark>1.5&&aMark<2.5){
      p.y+=max(0.,-.613-p.z)*.188*sin(pulse-1.13);
    }
    if(aMark>3.5){
      float theta=smoothstep(.06,.918,open);
      if(aMark>4.5){
        float d=p.y-.414;
        p.y=.414+d*cos(theta*2.429);
        p.z-=d*sin(theta*2.429);
      }
      float x=abs(p.x);
      p.x*=cos(theta*1.437);
      p.z+=x*sin(theta*1.437);
      p*=1.-smoothstep(.275,.952,open);
    }else p*=smoothstep(.287,.824,open);
    vec4 eye=modelViewMatrix*instanceMatrix*vec4(p,1.);
    vPoint=eye.xyz;
    vTint=aTint;
    vPower=power;
    gl_Position=projectionMatrix*eye;
  }
`
const wingFS=/* glsl */`
  varying vec3 vTint;
  varying vec3 vPoint;
  varying float vPower;
  void main() {
    vec3 side=normalize(cross(dFdx(vPoint),dFdy(vPoint)));
    float lit=.726+.311*max(0.,dot(side,normalize(vec3(-.28,.7,.69))));
    float rim=1.-abs(dot(side,normalize(-vPoint)));
    vec3 tint=vTint*lit+vec3(.174,.053,.011)*rim*rim;
    tint+=vec3(.047,.021,.006)*vPower;
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
  }
`

interface Paper {
  delay:number
  off:number
  span:number
  frequency:number
  height:number
  side:number
  radius:number
  depth:number
}
const up=new THREE.Vector3(0,1,0)
const tilt=new THREE.Vector3(0,0,1)
const VOLUME=44
const gold=0xffbd55,cream=0xffebac

export class Flock {
  readonly mesh:THREE.InstancedMesh
  private geometry=origami()
  private material=new THREE.ShaderMaterial({name:'Folded mail',side:THREE.DoubleSide,
    vertexShader:wingVS,fragmentShader:wingFS})
  private detail=new THREE.InstancedBufferAttribute(new Float32Array(VOLUME*4),4)
  private seeds:Paper[]=[]
  private x=new THREE.Vector3()
  private y=new THREE.Vector3()
  private z=new THREE.Vector3()
  private dst=new THREE.Vector3()
  private old=new THREE.Vector3()
  private look=new THREE.Matrix4()
  private basis=new THREE.Quaternion()
  private roll=new THREE.Quaternion()
  private scale=new THREE.Vector3()
  private matrix=new THREE.Matrix4()
  private count=0

  constructor(){
    const random=rnd(420631)
    for(let i=0;i<VOLUME;i++){
      this.seeds.push({
        delay:i===0?0:.742+.223*i+.157*random(),off:TAU*random(),span:i===0?.928:.41+.212*random(),
        frequency:8.16+2.418*random(),height:random()*4.812,side:i%2?1:-1,radius:1+random()*5.478,
        depth:random()*4.916-2.461,
      })
    }
    this.geometry.setAttribute('wings',this.detail)
    this.detail.setUsage(THREE.DynamicDrawUsage)
    this.mesh=new THREE.InstancedMesh(this.geometry,this.material,VOLUME)
    this.mesh.name='Festival · folded-paper gulls'
    this.mesh.frustumCulled=false
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  }

  point(t:number,i:number,port:Harbor,story:boolean,out:V){
    const v=this.seeds[i]
    if(story){
      leadPoint(t,out)
      const sway=fade(.703,4.795,t)
      if(i===0){
        out.y+=sway*.09*sin(t*7.773)
        return out
      }
      const phase=v.off+.733*t, k=sway*(1+.662*fade(9.23,16.622,t))
      const x=(v.radius+sin(phase)*1.677)*v.side*k
      const z=(v.depth+1.731*cos(phase))*k
      out.x+=x
      out.z+=z
      out.y+=k*(v.height+.734*sin(phase*1.791))+.169*sin(t*v.frequency*.812)*sway
      return out
    }
    const phase=t*(.182+.024*v.side)+.827*v.off+i*.108
    const r=port.radius+3.684+v.radius*1.349
    const x=r*sin(phase)
    const z=r*cos(phase)+.176*r*sin(phase*2+v.off)
    const y=9.441+v.height+5.717*sin(phase*1.927+v.off)+1.113*cos(2.113*t+v.off)
    return site(port,x,y,z,out)
  }

  private one(c:Clock,sparks:SparkBatch,port:Harbor,i:number,amount:number){
    const {story,t}=c,v=this.seeds[i]
    const time=t-(story?v.delay:0)
    const lead=i===0&&story
    const fadeOut=lead?1-fade(39.42,40,t):1-fade(36.615,39.866,t)
    const presence=amount*(story?fade(.051,.868,time)*fadeOut:1)
    if(presence<.002||this.count>=VOLUME)return
    const envelope=story?fade(1.011,2.364,time)*(lead?1-fade(38.751,39.775,t):1):1
    const size=v.span*presence*(story?.624+.376*fade(1.768,5.662,time):1.023)
    const p=this.point(time,i,port,story,this.x)
    const prev=this.point(time-.076,i,port,story,this.y)
    const next=this.point(time+.076,i,port,story,this.z)
    const p0=(p.x-prev.x)*(next.z-p.z)-(p.z-prev.z)*(next.x-p.x)
    const curve=Math.max(-.491,min(.491,7.239*p0))
    this.look.lookAt(next,prev,up)
    this.basis.setFromRotationMatrix(this.look)
    const bank=curve+.094*sin(time*2.129+v.off)
    this.basis.multiply(this.roll.setFromAxisAngle(tilt,bank))
    if(envelope<.999){
      this.roll.setFromAxisAngle(up,.381+.148*sin(t*2.81))
      this.basis.slerp(this.roll,1-fade(.282,.897,envelope))
    }
    this.scale.setScalar(size)
    this.mesh.setMatrixAt(this.count,this.matrix.compose(p,this.basis,this.scale))
    const phase=time*v.frequency+v.off+.419*sin(time*1.467)
    const amplitude=.437+.631*(.5+.5*sin(time*1.264+v.off))
    this.detail.setXYZW(this.count++,phase,amplitude,envelope,presence)
    const shine=presence*(lead?1:story?.216+.444*fade(3.86,8.44,t):.627)
    sparks.dot(p,lead?1.754*size:1.34*size,gold,.314*shine,1,3.826)
    if(envelope<.384)sparks.dot(p,.974*size,0xffc75c,.472*shine,1,4.862)
    if(c.q===0&&i%2===1)return
    const parts=lead?25:c.q===2?13:c.q===1?8:5
    this.old.copy(p)
    for(let k=1;k<=parts;k++){
      const age=k*(lead?.049:.083)
      if(time<age)break
      const q=this.point(time-age,i,port,story,this.dst)
      const life=1-k/(parts+1)
      const dust=life*life*shine
      if(lead||k%2===0){
        sparks.line(this.old,q,lead?.047:.035,k%3?gold:cream,dust*(lead?.54:.226),.878,1.114)
      }
      this.old.copy(q)
      const key=phase-k*7.281
      const flicker=.67+.329*sin(key+1.311*t)
      const radius=lead?.096:.151
      sparks.shine(q.x+.184*sin(key),q.y-.259*age+.114*cos(key),q.z+.041*sin(key*2),radius,
        k%3?cream:gold,dust*flicker*(lead?1.962:1.784),k%5?0:3,1.879+.6*flicker,key*.13)
    }
  }
  update(c:Clock,sparks:SparkBatch){
    this.count=0
    const n=c.q===2?19:c.q===1?13:8
    if(c.story){
      for(let i=0;i<n;i++)this.one(c,sparks,home,i,c.strength)
    }else{
      const camera=c.scene.camera
      const portrait=cap((.776-camera.aspect)/.334)
      for(let j=0;j<ports.length;j++){
        const port=ports[j]
        const range=planarDistance(camera.position,port)
        if(range>290)continue
        const extra=portrait*attention(camera,stations[j])*112
        const fadeOut=1-fade(94+extra,178+extra,range)
        if(fadeOut<.003)continue
        const count=c.q===2?11:c.q===1?8:5
        for(let i=0;i<count;i++)this.one(c,sparks,port,i,c.strength*fadeOut)
      }
    }
    this.mesh.visible=this.count>0
    this.mesh.count=this.count
    if(this.count){
      this.mesh.instanceMatrix.needsUpdate=true
      this.detail.needsUpdate=true
    }
  }
  dispose(){
    this.geometry.dispose()
    this.material.dispose()
    this.mesh.dispose()
  }
}
