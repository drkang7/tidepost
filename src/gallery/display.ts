import {createGlobe,type Globe,type GlobeAction,type GlobeCommand} from '../islands/globe'
import type {ExcursionHost} from '../side'
import {ports} from '../content/world'
import {downloadBlob} from '../ui/dom'
import {toBlob} from './press'

const keys:Record<string,GlobeCommand>={
  KeyQ:'prev',KeyE:'next',BracketLeft:'prev',BracketRight:'next',
  ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
  ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'shake',KeyT:'sky'
}

export class Display {
  globe:Globe
  private closed=false
  private busy=false
  private cadence=0
  constructor(private h:ExcursionHost,count:number){
    this.globe=createGlobe(h.stage.renderer,h.screen,{
      settings:h.settings,count,selected:count-1,onAction:act=>this.action(act)
    })
  }
  private action(act:GlobeAction) {
    if(this.closed)return
    if(act==='close'){this.h.closeDisplay();return}
    if(act==='photo'){void this.save();return}
    this.h.mixer.fx(act==='sky'?'glint':act==='shake'?'paper':'tick')
  }
  private async save(){
    if(this.busy||this.closed)return
    this.busy=true
    const {stage,mixer}=this.h
    const res=stage.quality==='high'?2560:stage.quality==='medium'?1800:1200
    const name='瓶中群岛_'+ports[this.globe.selected].name+(this.globe.night?'_夜景':'_日景')+'.png'
    try{
      let pending:Promise<Blob>
      try{
        stage.resolution(res,res)
        this.globe.draw(0,true)
        pending=toBlob(stage.canvas)
      }finally{
        stage.resolution()
        if(!this.closed)this.globe.draw(0)
      }
      mixer.fx('shutter')
      const file=await pending
      if(!this.closed)downloadBlob(file,name)
    }catch{
      if(!this.closed)this.h.warn('纪念照暂时无法保存，请切换画质再试。','camera')
    }finally{this.busy=false}
  }
  draw(dt:number){
    if(this.closed)return
    this.globe.draw(dt)
    this.h.mixer.update(null,dt,'office')
  }
  key(e:KeyboardEvent){
    if(e.code==='KeyP'){void this.save();return true}
    if(e.code==='Escape'){this.h.closeDisplay();return true}
    if(!keys[e.code])return false
    this.globe.command(keys[e.code])
    return true
  }
  pad(pad:Gamepad,pressed:(i:number)=>boolean,dt:number){
    if(this.closed)return false
    const x=pad.axes[0]??0,y=pad.axes[1]??0
    if(pressed(1)||pressed(9))this.h.closeDisplay()
    else if(pressed(0))this.globe.command('shake')
    else if(pressed(2))this.globe.command('sky')
    else if(pressed(3))void this.save()
    else if(pressed(4)||pressed(5))this.globe.command(pressed(4)?'prev':'next')
    else if(pressed(12)||pressed(13))this.globe.command(pressed(12)?'up':'down')
    else if(pressed(14)||pressed(15))this.globe.command(pressed(14)?'left':'right')
    else if(Math.max(Math.abs(x),Math.abs(y))>.33){
      this.cadence-=dt
      if(this.cadence<=0){
        this.cadence=.135
        this.globe.command(Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up'))
      }
    }else this.cadence=0
    return true
  }
  dispose(){this.closed=true;this.globe.dispose()}
}
