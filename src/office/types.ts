import { Box3, Group, Vector3 } from 'three'
import type { Save, Settings } from '../core/archive'
import { completed } from '../core/archive'
import { clamp } from '../vessel/model'
import type { PaperFrame } from './paper/types'

export type OfficeAction='letters'|'photos'|'collection'|'radio'|'pet'|'future'|'leave'
export type ItemId=Exclude<OfficeAction,'leave'>|'clock'|'lamp'
export interface OfficeOptions {
  save:Save|null
  settings:Settings
  onAction:(action:OfficeAction,letterIndex?:number)=>void
  onTool?:(id:'lamp'|'clock')=>void
  onWrite?:()=>void
}
export interface Office {
  draw(dt:number):void
  setState(save:Save|null,settings:Settings):void
  setActive(active:boolean):void
  setPaper(frame:PaperFrame|null):void
  dispose():void
}
export interface Inventory {
  letters:number;photos:number;relics:number;relicMask:number;livery:number;home:boolean;pets:number
}
export function inventory(s:Save|null):Inventory {
  return {
    letters:s?completed(s):0,photos:s?.photos.length??0,relics:s?.relics.length??0,
    relicMask:s?.relics.reduce((mask,index)=>mask|(1<<index),0)??0,
    livery:s?.livery??0,home:s?.leg===7,pets:s?.pets??0,
  }
}
export interface Item {
  id:ItemId
  root:Group
  bounds:Box3
  anchor:Vector3
  hover:number
  seconds:number
  visits:number
}
export function frame(s:Save|null,prefs:Settings) {
  return {
    dt:0,time:0,still:!prefs.motion,lamp:1,night:0,pull:0,winding:0,visit:-1,glimmer:0,
    stock:inventory(s),petsAtDoor:s?.pets??0,lookX:0,lookY:0,
    hovered:null as ItemId|null,mailSlot:-1,
  }
}
export type RoomFrame=ReturnType<typeof frame>
export type Tick=(f:RoomFrame)=>void
export function settle(dt:number,ease:number){return 1-Math.exp(-clamp(dt,0,.1)*ease)}
