import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial } from 'three'
import type { Quality } from '../contracts'
import { clamp, step, TAU } from './model'
import type { Sprites, Wave } from './spray'

interface Impact {
  x:number;z:number;vx:number;vz:number
  strength:number;clock:number;duration:number;seed:number
}

/** A breach displaces whole sheets of water, not only droplets. Each moving
 * fringe follows a ballistic envelope and breaks into thinner fingers as it
 * spreads. Its lower edge samples the same surface that the hull rides on. */
export class SprayCrowns {
  private readonly items:Impact[]=[]
  private readonly sides:number
  private readonly cap:number
  private readonly directions:Array<[number,number,number]>
  private readonly pos:BufferAttribute
  private readonly color:BufferAttribute
  private readonly geometry=new BufferGeometry()
  private readonly mesh:Mesh
  private phase=1.342
  private readonly layers=[0,.113,.29,.467,.64,.84,1]
  constructor(group:Group,q:Quality) {
    this.sides=q==='high'?91:q==='medium'?61:43
    this.cap=q==='low'?4:7
    const count=this.sides*this.cap*this.layers.length
    this.pos=new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
    this.color=new BufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage)
    this.directions=Array.from({length:this.sides},(_,i)=>{
      const a=i*TAU/this.sides
      return [a,Math.cos(a),Math.sin(a)]
    })
    const faces:number[]=[]
    const n=this.layers.length
    for(let j=0;j<this.cap;j++)for(let i=0;i<this.sides;i++){
      const k=(i+1)%this.sides
      for(let p=0;p<n-1;p++){
        const a=(j*this.sides+i)*n+p,b=(j*this.sides+k)*n+p
        faces.push(a,b,a+1,b,b+1,a+1)
      }
    }
    this.geometry.setAttribute('position',this.pos)
    this.geometry.setAttribute('color',this.color)
    this.geometry.setIndex(faces)
    this.mesh=new Mesh(this.geometry,new MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    }))
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=2
    this.mesh.name='破浪 · 拍水沫冠'
    group.add(this.mesh)
  }
  push(x:number,z:number,strength:number,vx:number,vz:number) {
    if(strength<.67)return
    if(this.items.length>=this.cap)this.items.shift()
    this.phase+=3.87
    this.items.push({x,z,vx,vz,strength,clock:0,duration:Math.sqrt(strength)*.755,seed:this.phase})
  }
  clear(){
    this.items.length=0
    this.mesh.visible=false
  }
  update(dt:number,wave:Wave,night:number,sprites:Sprites){
    for(let i=this.items.length-1;i>=0;i--) {
      const splash=this.items[i]
      splash.clock+=dt
      if(splash.clock>=splash.duration)this.items.splice(i,1)
    }
    this.mesh.visible=this.items.length>0
    if(!this.items.length)return
    const count=this.layers.length
    const light=1-night*.37
    for(let j=0;j<this.items.length;j++) {
      const burst=this.items[j],s=burst.strength,k=burst.seed,f=burst.clock/burst.duration
      const alpha=step(0,.066,f)*(1-step(.351,.996,f))
      const radius=s*(.243+.896*f)
      const height=4*f*(1-f)*s*.776
      const dx=burst.vx*burst.clock*.093,dz=burst.vz*burst.clock*.093
      for(let i=0;i<this.sides;i++) {
        const [theta,u,v]=this.directions[i]
        const tooth=.48*Math.sin(9*theta+k)+.271*Math.cos(15*theta-k*1.72)+.232*Math.sin(theta*23+k*.311)
        const strand=clamp(.54+tooth)
        const swell=.886+.226*Math.cos(theta*4+k*.811)+.13*Math.cos(theta*7-k)
        const strength=height*(.39+.694*strand*strand)*swell
        const outward=radius*(.86+.241*swell+.063*tooth)
        const wx=burst.x+u*outward,wz=burst.z+v*outward
        const base=wave(wx,wz)
        let px=0,py=0,pz=0
        for(let l=0;l<count;l++){
          const a=this.layers[l],id=(j*this.sides+i)*count+l
          const tip=a**2
          const point=outward+s*(.093*a+.174*tip*(.51+f))*(1+.267*tooth)
          px=burst.x+point*u+dx*a;pz=burst.z+point*v+dz*a
          py=base-.083+a*(strength+.177)
          this.pos.setXYZ(id,px,py,pz)
          const white=step(.16,.836,a)
          const broken=1.-step(.48+.51*strand,1.01,a)
          const opacity=alpha*(.242+.59*tip)*broken*(l===0?0:.323+.677*strand)
          this.color.setXYZW(id,(.195+.779*white)*light,(.763+.211*white)*light,1.012*light,opacity)
        }
        if(i%2===0&&strand>.387) {
          const size=Math.sqrt(s)*(.167+.105*strand)
          sprites.dot(px,py,pz,size*1.37,size*1.22,theta,0xe1fffb,
            alpha*(.217+.49*strand),1,light)
        }
      }
    }
    const n=this.items.length*this.sides
    this.geometry.setDrawRange(0,n*(count-1)*6)
    this.pos.clearUpdateRanges();this.color.clearUpdateRanges()
    this.pos.addUpdateRange(0,n*count*3);this.color.addUpdateRange(0,n*count*4)
    this.pos.needsUpdate=true;this.color.needsUpdate=true
  }
}
