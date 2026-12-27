import * as THREE from 'three'
import type { Quality } from '../contracts'
import { SparkBatch } from './paint'
import { Lanterns } from './lanterns'
import { Flock } from './flock'
import { Salutes } from './fireworks'
import { FESTIVAL_DURATION,cap,type Clock,type Festival } from './timeline'
export { FESTIVAL_DURATION,FESTIVAL_LOOP,FESTIVAL_BURSTS,festivalMoment,festivalLocalTime,leadPoint,emblemOrigin,mailOrigin,type Festival,type FestivalMode } from './timeline'

/** All effects are in world space. No scene lights, timers or render targets are
 * created. Off mode is a constant-cost no-op and a capture can seek to any time. */
export function createFestival(quality:Quality):Festival {
  const root=new THREE.Group()
  root.name='七岛灯会'
  root.visible=false
  const sparks=new SparkBatch()
  const lights=new Lanterns()
  const flock=new Flock()
  const fireworks=new Salutes()
  root.add(lights.root,flock.mesh,sparks.mesh)
  let q=2,disposed=false
  function setQuality(level:Quality){q=level==='high'?2:level==='medium'?1:0}
  setQuality(quality)
  return {
    root,setQuality,
    update(scene,wave,mode,elapsed,strength=1){
      if(disposed)return
      root.visible=mode!=='off'&&strength>.001&&Number.isFinite(elapsed)
      if(!root.visible)return
      const story=mode==='ceremony'
      const t=Math.max(0,story?Math.min(FESTIVAL_DURATION,elapsed):elapsed)
      const clock:Clock={scene,wave,story,t,q,strength:cap(strength)}
      sparks.reset()
      lights.update(clock,sparks)
      flock.update(clock,sparks)
      fireworks.update(clock,sparks)
      sparks.finish()
    },
    dispose(){
      if(disposed)return
      disposed=true
      root.removeFromParent()
      flock.dispose();lights.dispose();sparks.dispose()
      root.clear()
    }
  }
}
