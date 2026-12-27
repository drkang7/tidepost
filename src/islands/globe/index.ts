import {GlassControls} from './controls'
import {Turntable,type GlobeFactory} from './motion'
import {GlobeWorld} from './world'
import './globe.css'

export type {Globe,GlobeAction,GlobeCommand,GlobeOptions} from './motion'

/** The host owns the renderer, animation frame, keys, sound and save data.
 * draw(0,true) composes a centred product shot into the current framebuffer.
 * It neither advances time nor changes the player's inspection zoom. */
export const createGlobe:GlobeFactory=(renderer,host,options)=>{
  const dial=new Turntable(options)
  const controls=new GlassControls(host,dial)
  let world:GlobeWorld
  try{world=new GlobeWorld(renderer,dial)}
  catch(e){controls.dispose();throw e}
  let dead=false
  return {
    get selected(){return dial.selected},
    get night(){return dial.night},
    draw(dt,photo=false){
      if(dead)return
      if(!photo)controls.refresh(dial.active&&Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0)
      world.draw(dt,controls.bounds(),photo)
    },
    command(action){
      if(dead||!dial.active)return
      dial.command(action)
      controls.refresh()
    },
    setActive(active){
      if(dead)return
      dial.setActive(active)
      controls.setActive(active)
    },
    dispose(){
      if(dead)return
      dead=true
      dial.setActive(false);controls.dispose();world.dispose()
    },
  }
}
