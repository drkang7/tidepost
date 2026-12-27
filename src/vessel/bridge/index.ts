import type { WebGLRenderer } from 'three'
import type { Quality } from '../../contracts'
import { Deck } from './deck'
import { cabinFrame } from './frame'
import { controls } from './controls'
import { windshield } from './rain'
import type { Bridge } from './motion'

export type { Bridge, BridgeOptions } from './motion'

/** Last pass over the physical sea view. No copy of the world framebuffer
 * is made and no host state survives beyond this render. */
export function createBridge(renderer:WebGLRenderer,quality:Quality):Bridge {
  const deck=new Deck(quality)
  let alive=true
  try{
    cabinFrame(deck)
    controls(deck)
    windshield(deck)
  }catch(error){
    deck.dispose()
    throw error
  }
  return {
    signal(kind){
      if(alive)deck.gauges.signal(kind)
    },
    draw(frame,boat,opts){
      if(!alive)return
      deck.prepare(frame,boat,opts)
      const autoClear=renderer.autoClear,autoReset=renderer.info.autoReset
      try {
        renderer.autoClear=false
        renderer.info.autoReset=false
        renderer.clearDepth()
        renderer.render(deck.scene,deck.camera)
      } finally {
        renderer.info.autoReset=autoReset
        renderer.autoClear=autoClear
      }
    },
    dispose(){
      if(!alive)return
      alive=false
      deck.dispose()
    },
  }
}
