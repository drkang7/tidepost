import type {IslandArt} from '../atelier'
import {Draw,phase} from './draw'
import {wind} from './wind'
import {chime} from './chime'
import {garden,whale} from './water'
import {stars,post} from './sky'
import {gate} from './gate'

/** Lit scenes outside the landing shot retain the original scene graph. Even a
 * skipped or repeated solve drops both transient buffers on the next frame. */
export class Kindle {
  private draw:Draw
  constructor(a:IslandArt){this.draw=new Draw(a.root,a.q)}
  render(a:IslandArt,dusk:number){
    const d=this.draw,t=a.kindleAge
    d.begin()
    switch(a.id){
      case 'mill':wind(d,a,t);break
      case 'bell':chime(d,t);break
      case 'garden':garden(d,t);break
      case 'whale':whale(d,t);break
      case 'stars':stars(d,a,t);break
      case 'dawn':gate(d,t);break
      case 'home':post(d,a,t);break
    }
    d.end(dusk,1-phase(t,2.988,.454))
  }
  dispose(){this.draw.dispose()}
}
