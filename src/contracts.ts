import type * as THREE from 'three'

/** Real metres. +Y up. Radio time in seconds. Colours in linear THREE.Color. */
export type Quality = 'low' | 'medium' | 'high'
export type IslandId = 'home' | 'mill' | 'bell' | 'garden' | 'whale' | 'stars' | 'dawn'
export interface Lighting {
  sunDirection: THREE.Vector3 // normalized, from world TO sun
  sunlight: THREE.Color // directional light color
  sunIntensity: number
  skyLight: THREE.Color // hemisphere top color
  groundLight: THREE.Color // hemisphere bottom color
  ambientIntensity: number
  fogColor: THREE.Color
  fogDensity: number // THREE.FogExp2
  night: number // 0..1 for lamplight
}
export interface EnvironmentFrame {
  time: number // animated scene age in seconds
  dt: number // delta seconds, <=.05
  day: number // 0..1, 0 midnight, .25 sunrise, .5 noon, .75 sunset
  storm: number // 0..1 
  magic: number // 0..1 aurora / enchanted water
  boat: THREE.Vector3
  yaw: number // THREE rotation.y in radians, 0 looking -Z
  speed: number // m/s, -4..18
  camera: THREE.PerspectiveCamera
}
export interface Seascape {
  readonly root: THREE.Group
  readonly light: Lighting // mutate in update. Parent applies to lights + fog
  update(f:EnvironmentFrame):void
  wave(x:number,z:number):number // world surface y, same as shader
  setQuality(q:Quality):void
  dispose():void
}
export interface Island {
  readonly root: THREE.Group // radius as requested. pier points +Z, no world translation
  readonly lamp: THREE.Vector3 // centre of its primary beacon in local space
  readonly dock: THREE.Vector3 // safe BOAT centre when docked, local y=0, extra 4.5m beyond pier
  update(time:number,dt:number,night:number,lit:number,wind:number):void // night, lit, wind 0..1
  dispose():void
}
export interface Vessel {
  readonly root: THREE.Group // waterline local y=0, forward -Z. External physics moves root.
  readonly lantern: THREE.Vector3 // local position
  update(time:number,dt:number,speed:number,turn:number,night:number,wind:number):void // turn -1..1, night & wind 0..1
  setLivery(index:number):void // 0 default, 1/2/3 collectible variants
  dispose():void
}
export interface Fauna {
  readonly root: THREE.Group // world-space
  update(f:EnvironmentFrame, wave:(x:number,z:number)=>number):void
  breach(x:number,z:number,yaw:number):void // whale swims forward -Z rotated by yaw
  dispose():void
}
