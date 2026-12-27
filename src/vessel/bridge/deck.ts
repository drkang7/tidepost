import { Group, PerspectiveCamera, Scene, type Object3D } from 'three'
import type { EnvironmentFrame,Quality } from '../../contracts'
import type { BoatState } from '../../core/navigation'
import { Joinery } from '../../office/joinery'
import { attach, clamp, liveries, release, type Livery, type V } from '../model'
import { bridgeLight } from './finish'
import { DialSheet } from './dials'
import { Instruments, layout, type BridgeOptions, type Placement } from './motion'

type Move=(f:EnvironmentFrame,b:BoatState,opts:BridgeOptions,p:Placement)=>void
export class Deck {
  readonly scene=new Scene()
  readonly root=new Group()
  readonly camera=new PerspectiveCamera(66,16/9,.012,5)
  readonly metal=bridgeLight(this.root)
  readonly face:DialSheet
  readonly gauges=new Instruments()
  readonly steps:Move[]=[]
  readonly colors:Array<(scheme:Livery)=>void>=[]
  private scheme=-1
  private span=1.298
  private frame=layout(16/9,false)
  private touch=false
  constructor(readonly q:Quality){
    this.face=new DialSheet(q)
    this.root.name='鹭鸶号 · 驾驶室'
    this.scene.add(this.root)
  }
  parts(){return new Joinery(this.q)}
  mount(name:string,parent:Object3D=this.root,at:V=[0,0,0]){
    const group=new Group();group.name=name;group.position.set(...at);parent.add(group);return group
  }
  seal(name:string,m:Joinery,parent:Object3D=this.root){
    const {mesh,tint}=attach(parent,m,this.metal.material,name,false)
    this.colors.push(tint)
    return mesh
  }
  /** Coordinates refer to the glass projection. Dimensions are fractions of
   * frame height. At another eye relief the parallax of real relief remains. */
  place(node:Object3D,x:number,y:number,depth:number,scale=1){
    const h=this.span*depth
    node.position.set((x-.5)*h*this.frame.a,(.5-y)*h,-depth)
    node.scale.setScalar(h*scale)
  }
  prepare(f:EnvironmentFrame,b:BoatState,opts:BridgeOptions){
    const next=Number.isInteger(opts.livery)&&liveries[opts.livery]?opts.livery:0
    if(next!==this.scheme){
      this.scheme=next;for(const tint of this.colors)tint(liveries[next])
    }
    const a=clamp(f.camera.aspect,.21,7)
    if(a!==this.frame.a||this.touch!==opts.touch){
      this.frame=layout(a,opts.touch);this.touch=opts.touch
    }
    const camera=this.camera,fov=clamp(f.camera.fov,49,91)
    if(camera.fov!==fov||camera.aspect!==a){
      camera.aspect=a;camera.fov=fov
      camera.updateProjectionMatrix()
    }
    this.span=Math.tan(fov*Math.PI/360)*2
    this.gauges.update(f,b,opts)
    const {clock,shake}=this.gauges
    camera.position.set(.0068*shake*Math.sin(clock*1.18),.007*shake*Math.sin(clock*1.76),0)
    camera.rotation.z=.007*shake*Math.sin(clock*1.13)+.026*b.heel*this.gauges.motion
    this.face.update(opts.night,f.storm)
    this.metal.update(f,opts.night,this.frame,this.span,this.gauges)
    for(const step of this.steps)step(f,b,opts,this.frame)
  }
  dispose(){this.face.dispose();this.metal.dispose();release(this.root);this.scene.clear();this.colors.length=this.steps.length=0}
}
