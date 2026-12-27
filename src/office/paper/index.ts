import type { WebGLRenderer } from 'three'
import { beat, type Paper } from './types'
import { Studio } from './studio'
import { table } from './table'
import { packet } from './packet'
import { letter } from './letter'
import { foldBoat } from './boat'
import { tide } from './tide'
import { airplane } from './plane'

export type { Paper, PaperPose, PaperFrame } from './types'
export { duration } from './types'

/** Absolute-time staging. The renderer remains owned by the host and no
 * animation frame, DOM layer, event handler or save is installed here. */
export function createPaper(renderer:WebGLRenderer):Paper{
  const s=new Studio(renderer)
  try{
    table(s)
    const pack=packet(s)
    const page=letter(s,pack)
    airplane(s)
    foldBoat(s,page)
    tide(s)
  }catch(error){s.dispose();throw error}
  let disposed=false
  return {
    draw(frame){if(!disposed)s.render(beat(frame))},
    setInk(canvas){if(!disposed)s.paint.setInk(canvas)},
    dispose(){
      if(disposed)return
      disposed=true;s.dispose()
    },
  }
}
