import * as THREE from 'three'
import type {Quality} from '../../contracts'
import {ports} from '../../content/world'
import {createIsland,type HarborIsland} from '../index'
import {Framing,type FrameBox} from './framing'
import {Studio} from './studio'
import {Pedestal} from './pedestal'
import {Cove} from './cove'
import {Lamp,PacketBoat} from './harbor'
import {dust,Flurry} from './flurry'
import {WATERLINE,type Turntable} from './motion'

function target(name:string){
  const out=new THREE.WebGLRenderTarget(1,1,{
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
    depthBuffer:true,stencilBuffer:false,generateMipmaps:false,
  })
  out.texture.colorSpace=THREE.SRGBColorSpace
  out.texture.name='Bottle · '+name
  return out
}

/** A short-range planar reflection. The far side of the pedestal and all
 * transparent flurries belong to the presentation, not the reflected island. */
class Mirror {
  readonly texture=target('waterline')
  readonly camera=new THREE.PerspectiveCamera(23,1,.034,20)
  readonly projection=new THREE.Matrix4()
  private plane=new THREE.Plane()
  private clip=new THREE.Vector4()
  private opposite=new THREE.Vector4()
  compose(camera:THREE.PerspectiveCamera,tile:number){
    if(!tile)return false
    const probe=this.camera
    probe.position.copy(camera.position)
    probe.position.y=2*WATERLINE-probe.position.y
    probe.lookAt(0,2*WATERLINE,0)
    probe.fov=camera.fov*1.096
    probe.updateProjectionMatrix()
    probe.updateMatrixWorld(true)
    this.projection.multiplyMatrices(probe.projectionMatrix,probe.matrixWorldInverse)
    this.plane.normal.set(0,1,0);this.plane.constant=-WATERLINE+.013
    this.plane.applyMatrix4(probe.matrixWorldInverse)
    const n=this.plane.normal
    this.clip.set(n.x,n.y,n.z,this.plane.constant)
    const corner=this.opposite.set(Math.sign(n.x),Math.sign(n.y),1,1)
    corner.applyMatrix4(probe.projectionMatrixInverse)
    const scale=this.clip.dot(corner)
    if(scale<1e-5)return false
    this.clip.multiplyScalar(2/scale)
    const matrix=probe.projectionMatrix.elements
    for(let j=0;j<4;j++)matrix[4*j+2]=this.clip.getComponent(j)-matrix[4*j+3]
    probe.projectionMatrixInverse.copy(probe.projectionMatrix).invert()
    this.texture.setSize(tile,tile)
    return true
  }
}

/** Two or three ports are retained for instant comparisons. No part of the
 * active voyage or its scene graph is borrowed or modified. */
export class GlobeWorld {
  readonly frame=new Framing()
  private image=target('island through glass')
  private mirror=new Mirror()
  private studio:Studio
  private pedestal:Pedestal
  private inner=new THREE.Scene()
  private atmosphere:Cove
  private harbor=new THREE.Group()
  private sky=new THREE.HemisphereLight()
  private sun=new THREE.DirectionalLight()
  private fill=new THREE.DirectionalLight()
  private boat:PacketBoat
  private flare=new Lamp(this.frame)
  private glints=dust(this.frame)
  private paper:Flurry
  private islands=new Map<number,HarborIsland>()
  private current?:HarborIsland
  private index=-1
  private quality?:Quality
  private clear=new THREE.Color()
  private lamp=new THREE.Vector3()
  private closed=false
  constructor(private renderer:THREE.WebGLRenderer,private dial:Turntable){
    this.studio=new Studio(this.frame,this.image.texture)
    this.pedestal=new Pedestal(this.frame,dial.count)
    this.studio.product.add(this.pedestal.mesh)
    this.frame.inside.layers.enable(1)
    this.atmosphere=new Cove(this.frame,dial.settings.quality)
    this.paper=new Flurry(dial.selected,dial.settings.quality,this.frame,dial)
    this.boat=new PacketBoat(this.frame)
    this.harbor.name='Bottle · island turntable'
    this.inner.add(this.harbor,this.sky,this.sun,this.sun.target,this.fill,
      this.atmosphere.sky,this.atmosphere.water,this.paper.mesh,this.glints.mesh,this.boat.root,this.flare.root)
    this.sun.position.set(-2.217,3.112,2.183)
    this.sun.target.position.set(.0,-.046,0)
    this.fill.position.set(.957,1.015,-2.047)
    const shadow=this.sun.shadow
    shadow.normalBias=.000809
    shadow.bias=-.000156
    shadow.autoUpdate=false
    Object.assign(shadow.camera,{left:-1.066,right:1.066,top:1.066,bottom:-1.066,near:1.14,far:7.68})
    shadow.camera.updateProjectionMatrix()
    try{this.activate()}catch(e){this.dispose();throw e}
  }

  private activate(){
    const {selected:index,settings:{quality}}=this.dial
    if(this.index===index&&this.quality===quality)return
    if(this.quality!==quality){
      this.current?.root.removeFromParent()
      for(const model of this.islands.values())model.dispose()
      this.islands.clear()
      this.current=undefined
      this.quality=quality
      this.sun.castShadow=quality!=='low'
      const size=quality==='high'?1024:512
      this.sun.shadow.mapSize.set(size,size)
      if(this.sun.shadow.map){this.sun.shadow.map.dispose();this.sun.shadow.map=null}
      this.atmosphere.setQuality(quality)
      this.paper.setQuality(quality)
    }
    this.current?.root.removeFromParent()
    const p=ports[index]
    let model=this.islands.get(index)
    if(!model){
      model=createIsland(p.id,p.radius,quality)
      model.root.traverse(node=>{
        if(node.userData.noReflection)node.traverse(child=>child.layers.set(1))
      })
    }
    this.islands.delete(index);this.islands.set(index,model)
    const cap=quality==='high'?3:quality==='medium'?2:1
    if(this.islands.size>cap){
      const [first,oldest]=this.islands.entries().next().value!
      this.islands.delete(first);oldest.dispose()
    }
    this.current=model
    const scale=.882/(p.radius+5.25),offset=-.064
    model.root.position.set(0,WATERLINE,offset)
    model.root.scale.setScalar(scale)
    model.setDistance(31,quality)
    this.harbor.add(model.root)
    this.lamp.copy(model.lamp).multiplyScalar(scale).add(model.root.position)
    this.flare.anchor(this.lamp,p.light,index)
    this.pedestal.choose(index)
    this.atmosphere.trace(model,scale,offset)
    this.paper.choose(index,this.dial)
    this.frame.studio.uAccent.value.set(p.ink)
    this.boat.reset()
    this.index=index
  }

  private illuminate(dark:number){
    this.sky.color.setRGB(.817-.576*dark,.929-.486*dark,1.-.228*dark)
    this.sky.groundColor.setRGB(.671-.564*dark,.587-.426*dark,.483-.19*dark)
    this.sky.intensity=1.984-.649*dark
    this.sun.color.setRGB(1.-.489*dark,.861-.18*dark,.643+.357*dark)
    this.sun.intensity=2.62-1.512*dark
    this.fill.color.setRGB(.821-.12*dark,.824-.348*dark,1.)
    this.fill.intensity=.596+.113*dark
    this.sun.shadow.needsUpdate=true
  }

  draw(elapsed:number,box:FrameBox,photo:boolean){
    if(this.closed)return
    this.activate()
    const dial=this.dial,quality=dial.settings.quality
    const dt=dial.tick(photo?0:elapsed)
    const frame=this.frame.frame(this.renderer,box,dial,photo)
    this.studio.place()
    const size=frame.tile(quality,photo)
    this.image.setSize(size,size)
    const extent=frame.mirrorTile(quality,photo)
    const reflection=this.mirror.compose(frame.inside,extent)
    this.illuminate(dial.nightMix)
    this.harbor.rotation.y=dial.yaw
    this.harbor.rotation.z=dial.shakeTilt*.182
    this.current!.update(dial.clock,dt,dial.nightMix,1,.197+dial.kick*.776)
    this.atmosphere.tick(dial)
    this.boat.tick(dial,dt)
    this.flare.tick(dial,frame.inside.position,this.harbor.rotation)
    this.paper.tick(dial,dt)
    this.glints.tick(size,quality)
    this.render(reflection)
  }

  private render(reflection:boolean){
    const r=this.renderer
    const previous=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel()
    const alpha=r.getClearAlpha(),xr=r.xr.enabled
    const auto=r.autoClear,clearColor=r.autoClearColor,clearDepth=r.autoClearDepth
    const reset=r.info.autoReset,dirty=r.shadowMap.needsUpdate,update=r.shadowMap.autoUpdate
    r.getClearColor(this.clear)
    r.info.reset()
    try{
      r.info.autoReset=false
      r.autoClear=true;r.autoClearColor=true;r.autoClearDepth=true
      r.shadowMap.needsUpdate=true
      r.xr.enabled=false
      r.setClearColor(0,0)
      this.atmosphere.reflect(null,this.mirror.projection)
      if(reflection){
        r.setRenderTarget(this.mirror.texture)
        r.render(this.inner,this.mirror.camera)
        this.atmosphere.reflect(this.mirror.texture.texture,this.mirror.projection)
      }
      r.setRenderTarget(this.image)
      r.render(this.inner,this.frame.inside)
      r.setRenderTarget(previous,face,level)
      r.setClearColor(this.clear,alpha)
      r.render(this.studio.scene,this.frame.camera)
    }finally{
      r.setRenderTarget(previous,face,level)
      r.setClearColor(this.clear,alpha)
      r.autoClear=auto;r.autoClearColor=clearColor;r.autoClearDepth=clearDepth
      r.info.autoReset=reset
      r.shadowMap.autoUpdate=update;r.shadowMap.needsUpdate=dirty
      r.xr.enabled=xr
    }
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    for(const island of this.islands.values())island.dispose()
    this.islands.clear();this.current=undefined
    this.pedestal.dispose();this.boat.dispose();this.atmosphere.dispose()
    this.paper.dispose();this.glints.dispose();this.flare.dispose()
    this.studio.dispose();this.inner.clear()
    this.image.dispose();this.mirror.texture.dispose()
    this.sun.shadow.dispose()
  }
}
