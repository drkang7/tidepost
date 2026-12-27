import * as THREE from 'three'
import {mix,clamp} from '../../core/math'
import type {Quality} from '../../contracts'
import {DISTANCE,RADIUS,TABLE,type Turntable} from './motion'

export type FrameBox={x:number;y:number;w:number;h:number}
const stillLife={x:.024,y:.024,w:.952,h:.952}

/** A small square camera looking into the glass and an off-axis lens for the
 * finished product. Moving the framing window does not shear the sphere. */
export class Framing {
  readonly camera=new THREE.PerspectiveCamera(28,1,.038,47)
  readonly inside=new THREE.PerspectiveCamera(22,1,.038,20)
  readonly center=new THREE.Vector3()
  readonly studio={
    uClock:{value:0},uDusk:{value:0},uAccent:{value:new THREE.Color(0xc56148)},
    uOrb:{value:new THREE.Vector4()},uCenter:{value:this.center},
    uRay:{value:new THREE.Matrix4()},uLensVP:{value:new THREE.Matrix4()},
    uFocus:{value:0},uTall:{value:0},uPrint:{value:0},
  }
  width=1
  height=1
  radius=1
  angle=0
  private size=new THREE.Vector2()
  frame(renderer:THREE.WebGLRenderer,box:FrameBox,state:Turntable,photo:boolean){
    const target=renderer.getRenderTarget()
    if(target)this.size.set(target.width,target.height)
    else renderer.getDrawingBufferSize(this.size)
    return this.compose(this.size.x,this.size.y,box,state,photo)
  }
  compose(width:number,height:number,box:FrameBox,state:Turntable,photo:boolean){
    const rect=photo?stillLife:box
    this.width=Math.max(1,width);this.height=Math.max(1,height)
    const w=this.width,h=this.height
    const aspect=w/h,pitch=state.pitch,cam=this.camera
    const zoom=photo?1:state.zoom
    const tilt=state.shakeTilt
    this.angle=tilt
    this.center.set(TABLE*Math.sin(tilt),TABLE*(1-Math.cos(tilt))+Math.abs(state.shakeLift)*.76+Math.abs(tilt)*.722,0)
    const die=RADIUS/Math.sqrt(DISTANCE**2-RADIUS**2)
    // Project the lowest front edge of the turned foot at this viewing angle.
    const floorR=.872,depth=-TABLE
    const foot=(depth*Math.cos(pitch)+floorR*Math.sin(pitch))/(DISTANCE+depth*Math.sin(pitch)-floorR*Math.cos(pitch))/die
    const base=Math.max(1,Math.min(w*rect.w*.474,h*rect.h*.963/(1+foot)))
    const r=base*zoom
    this.radius=r
    const cx=rect.x+.5*rect.w,cy=1-(rect.y+.5*rect.h)+base*(foot-1)*.5/h
    cam.aspect=aspect
    cam.fov=2*Math.atan(die*h/(2*r))*180/Math.PI
    cam.position.set(0,DISTANCE*Math.sin(pitch),DISTANCE*Math.cos(pitch))
    cam.lookAt(0,0,0)
    cam.updateProjectionMatrix()
    cam.projectionMatrix.elements[8]=1-2*cx
    cam.projectionMatrix.elements[9]=1-2*cy
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
    const inside=this.inside
    inside.position.copy(cam.position).sub(this.center)
    inside.lookAt(0,0,0)
    inside.fov=2*Math.atan(1.024/Math.sqrt(inside.position.lengthSq()-1))*180/Math.PI
    inside.updateProjectionMatrix()
    inside.updateMatrixWorld()
    const u=this.studio
    u.uRay.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
    u.uLensVP.value.multiplyMatrices(inside.projectionMatrix,inside.matrixWorldInverse)
    u.uOrb.value.set(cx,cy,r/w,r/h)
    u.uClock.value=state.clock
    u.uDusk.value=state.nightMix
    u.uFocus.value=state.kick
    u.uTall.value=clamp((1.36-aspect)*2.15)
    u.uPrint.value=photo?1:0
    return this
  }
  tile(quality:Quality,photo:boolean){
    const maximum=photo?quality==='low'?1296:2304:quality==='high'?1344:quality==='medium'?880:574
    const density=photo?1.093:quality==='high'?1.066:quality==='medium'?1:.931
    const goal=2*this.radius*density
    const n=Math.ceil(goal/96)*96
    return Math.max(192,Math.min(maximum,n))
  }
  mirrorTile(quality:Quality,photo:boolean){
    if(quality==='low'&&!photo)return 0
    const maximum=photo?812:quality==='high'?544:352
    return Math.round(clamp(Math.ceil(this.radius*mix(.941,1.121,Number(photo))/64)*64,164,maximum))
  }
}
