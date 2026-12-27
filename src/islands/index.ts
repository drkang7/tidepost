import type { Island, IslandId, Quality } from '../contracts'
import type { Vector3 } from 'three'
import { IslandArt } from './atelier'
import { home } from './home'
import { mill } from './mill'
import { bell } from './bell'
import { garden } from './garden'
import { whale } from './whale'
import { stars } from './stars'
import { dawn } from './dawn'
import { resident } from './residents'
export { createIslet, type Islet } from './islets'

export interface HarborIsland extends Island {
  setDistance(distance:number,quality:Quality,fov?:number):void
  /** Supply the solved mechanism only for the active 3.45 s landing shot. */
  onKindle?(elapsed:number,still:boolean,solution?:readonly number[]):void
  /** Local face/prop centres for the arrival close-up. */
  readonly resident?:Vector3
  readonly keepsake?:Vector3
}

export function createIsland(id:IslandId, radius:number, quality:Quality):HarborIsland {
  const art = new IslandArt(id,radius,quality)
  const make:Record<IslandId,(art:IslandArt)=>void>={home,mill,bell,garden,whale,stars,dawn}
  make[id](art)
  resident(art)
  return art.finish()
}
