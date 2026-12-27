import { Box3, Group, Scene, Vector3 } from 'three'
import { attach, release, type V } from '../vessel/model'
import type { Save, Settings } from '../core/archive'
import { frame, inventory, settle, type Item, type ItemId, type Tick } from './types'
import { Joinery } from './joinery'
import { Letterpress } from './ink'
import { lighting } from './lighting'
import { moonlight } from './visitor'

export class Room {
  readonly scene=new Scene()
  readonly root=new Group()
  readonly type=new Letterpress()
  readonly light:ReturnType<typeof lighting>
  readonly items=new Map<ItemId,Item>()
  readonly pulses:Tick[]=[]
  readonly changes:Tick[]=[]
  readonly state:ReturnType<typeof frame>
  readonly q:Settings['quality']
  private lamp=1
  private dusk=0
  private pulling=0
  private winding=0
  private dirty=true
  private lastMailSlot=-1
  private disposed=false
  constructor(save:Save|null,prefs:Settings){
    this.q=prefs.quality
    this.state=frame(save,prefs)
    this.light=lighting(this.root,this.q)
    this.root.name='灯塔港 · 外婆的邮局'
    this.scene.add(this.root)
  }
  group(name:string,pos:V=[0,0,0],parent=this.root) {
    const group=new Group()
    group.name=name;group.position.set(...pos);parent.add(group)
    return group
  }
  parts(){return new Joinery(this.q)}
  seal(name:string,m:Joinery,parent=this.root,shade=true,moving=false){
    const result=attach(parent,m,this.light.material,name,shade).mesh
    result.userData.moving=moving
    return result
  }
  item(id:ItemId,name:string,pos:V,extent:V,offset:V,anchor:V,yaw=0) {
    const root=this.group(name,pos)
    root.rotation.y=yaw
    const center=new Vector3(...offset)
    const bounds=new Box3().setFromCenterAndSize(center,new Vector3(...extent))
    const item:Item={id,root,anchor:new Vector3(...anchor),bounds,hover:0,seconds:120,visits:0}
    this.items.set(id,item)
    return item
  }
  finish(){
    this.type.flush()
    for(const callback of this.changes)callback(this.state)
    this.update(0)
    this.light.finish()
  }
  inherit(previous:Room){
    const dest=this.state,source=previous.state
    this.lamp=previous.lamp;this.dusk=previous.dusk
    dest.time=source.time;dest.night=source.night;dest.lamp=source.lamp
    dest.lookX=source.lookX;dest.lookY=source.lookY;dest.hovered=source.hovered
    dest.mailSlot=source.mailSlot
    dest.petsAtDoor=source.petsAtDoor
    dest.visit=source.visit;dest.glimmer=source.glimmer
    for(const [id,item] of this.items) {
      const old=previous.items.get(id)!
      item.hover=old.hover;item.seconds=old.seconds;item.visits=old.visits
    }
    this.update(0)
  }
  setState(save:Save|null,prefs:Settings){
    this.state.still=!prefs.motion
    this.dirty=true
    const current=this.state.stock
    const next=inventory(save)
    this.state.stock=next
    if(current.letters!==next.letters||current.photos!==next.photos||current.relicMask!==next.relicMask||
      current.livery!==next.livery||current.home!==next.home) {
      for(const callback of this.changes)callback(this.state)
    }
  }
  trigger(id:ItemId) {
    const item=this.items.get(id)
    if(!item)return
    item.seconds=0;item.visits++
    this.dirty=true
    if(id==='lamp')this.lamp=1-this.lamp
    if(id==='clock')this.dusk=1-this.dusk
  }
  tug(value:number){this.pulling=value}
  wind(angle:number){this.winding=angle}
  releaseTools(){this.pulling=this.winding=0}
  get isNight(){return this.dusk>0}
  get isLit(){return this.lamp>0}
  update(dt:number) {
    const f=this.state
    const recent=this.items.get('pet')?.seconds??120
    let moved=this.dirty||this.lastMailSlot!==f.mailSlot||(dt>0&&(!f.still||recent<4.14))
    this.lastMailSlot=f.mailSlot
    this.dirty=false
    const pull=f.pull,wind=f.winding,lamp=f.lamp
    f.dt=dt
    f.time+=dt
    f.night+=(this.dusk-f.night)*(f.still?1:settle(dt,2.6))
    f.lamp+=(this.lamp-f.lamp)*(f.still?1:settle(dt,14.8))
    f.pull+=(this.pulling-f.pull)*(f.still?1:settle(dt,this.pulling?43.18:17.432))
    f.winding+=(this.winding-f.winding)*(f.still?1:settle(dt,this.winding?47.37:6.82))
    moonlight(f,this.isNight&&!this.isLit)
    if(f.pull!==pull||f.winding!==wind||f.lamp!==lamp)moved=true
    for(const item of this.items.values()) {
      item.seconds+=dt
      const previous=item.hover
      item.hover+=((f.hovered===item.id&&f.mailSlot<0?1:0)-item.hover)*(f.still?1:settle(dt,12.873))
      if(item.hover!==previous||(dt>0&&item.visits>0&&item.seconds<.532))moved=true
    }
    this.light.update(f,moved)
    for(const callback of this.pulses)callback(f)
    this.root.updateMatrixWorld()
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.type.dispose();this.light.dispose();release(this.root);this.scene.clear()
    this.items.clear();this.pulses.length=this.changes.length=0
  }
}
