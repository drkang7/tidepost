import type { WebGLRenderer } from 'three'
import { clamp } from '../vessel/model'
import { officeCat } from './cat'
import { coast } from './coast'
import { CabinetControls } from './controller'
import { desk } from './desk'
import { Room } from './room'
import { salon } from './salon'
import { tools } from './tools'
import { atmosphere } from './atmosphere'
import { keepsakes } from './keepsakes'
import { createPaper, type Paper, type PaperFrame } from './paper'
import type { Office,OfficeOptions } from './types'
import './office.css'
export type { Office, OfficeAction, OfficeOptions } from './types'

function furnish(opts:OfficeOptions){
  const room=new Room(opts.save,opts.settings)
  try {
    coast(room)
    salon(room)
    tools(room)
    desk(room)
    officeCat(room)
    keepsakes(room)
    atmosphere(room)
    room.finish()
    return room
  } catch(e) {
    room.dispose()
    throw e
  }
}

/** Room-only state. The caller retains the renderer, canvas, animation frame,
 * sound, save files, active modal, and global shortcuts. */
export function createOffice(renderer:WebGLRenderer,host:HTMLElement,options:OfficeOptions):Office {
  const opts={...options}
  let room=furnish(opts)
  let controls:CabinetControls
  try {controls=new CabinetControls(room,host,opts)}
  catch(e){room.dispose();throw e}
  let disposed=false,active=true
  let paper:Paper|undefined,shot:PaperFrame|null=null
  return {
    draw(dt){
      if(disposed)return
      if(shot&&paper){paper.draw(shot);return}
      const delta=Number.isFinite(dt)?clamp(dt,0,.075):0
      room.update(delta)
      controls.frame(delta)
      if(!renderer.info.autoReset)renderer.info.reset()
      renderer.render(room.scene,controls.camera)
    },
    setState(save,settings){
      if(disposed)return
      opts.save=save;opts.settings=settings
      if(settings.quality!==room.q){
        const replacement=furnish(opts)
        replacement.inherit(room)
        controls.changeRoom(replacement)
        room.dispose()
        room=replacement
        return
      }
      room.setState(save,settings)
      controls.refresh()
    },
    setActive(next){
      if(disposed)return
      active=next
      controls.setActive(active&&!shot)
    },
    setPaper(next){
      if(disposed)return
      if(next&&!paper)paper=createPaper(renderer)
      if(!next&&paper){paper.dispose();paper=undefined}
      if(!!shot!==!!next){
        controls.element.hidden=!!next
        controls.setActive(active&&!next)
      }
      shot=next
    },
    dispose(){
      if(disposed)return
      disposed=true
      paper?.dispose();paper=undefined;shot=null
      controls.dispose()
      room.dispose()
    },
  }
}
