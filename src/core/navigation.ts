import {type Point, bearing, clamp, delta, distance, local, pointSegmentDistance, relative, shift, TAU} from './math'
import {EDGE, ports, relics, type Harbor, type Relic} from '../content/world'
import {reefs} from '../content/shoals'

export type Obstacle = Point & { radius:number }
export const hullRadius = 3.12
// Circle envelopes for the headlands, piers and pilings. The same chart drives
// the visibility graph, the helm and our fixed time step collision response.
export const obstacles:Obstacle[]=[
  ...ports.flatMap(p=>[
    {x:p.x,z:p.z,radius:p.radius+hullRadius},
    ...[-3.2,0,3.2].map(x=>({...local(p,p.yaw,x,p.radius+3.8),radius:4.54}))
  ]),
  ...reefs.map(p=>({x:p.x,z:p.z,radius:p.radius+hullRadius}))
]

export interface Course {
  target:Point
  stops:Point[]
  index:number
}

export function clearance(p:Point) {
  let min=EDGE-Math.hypot(p.x,p.z)
  for (const o of obstacles) min = Math.min(min,distance(p,o)-o.radius)
  return min
}

export function constrain(p:Point,padding=0):boolean {
  let touch=false
  // Pilings overlap a circular coastline. Iterate the corner projection until
  // a very slight padding also leaves legal save/resume positions.
  for(let i=0;i<8;i++){
    let ok=true
    const d=Math.hypot(p.x,p.z)
    if(d>EDGE-padding) {
      p.x*=(EDGE-padding)/d; p.z*=(EDGE-padding)/d; ok=false
    }
    for(const o of obstacles){
      const ds=(p.x-o.x)**2+(p.z-o.z)**2
      const min=o.radius+padding
      if(ds>=min*min) continue
      const k=(min+.004)/Math.sqrt(ds||1)
      p.x=o.x+(ds?(p.x-o.x)*k:min+.004)
      p.z=o.z+(p.z-o.z)*k
      ok=false
    }
    if(ok) break
    touch=true
  }
  return touch
}

export function safePoint(p:Point,padding=1) {
  const result={x:p.x,z:p.z}
  constrain(result,padding)
  if(clearance(result)<padding-.001){
    // An imported or hand-placed point can sit deep inside overlapping shore
    // envelopes. Search the shortest clear offset, only for invalid starts.
    let best=Infinity,candidate=result
    for(let i=0;i<32;i++){
      const q=shift(result,i*TAU/32,8+padding)
      constrain(q,padding)
      const d=distance(q,p)
      if(d<best&&clearance(q)>=padding-.001){best=d;candidate=q}
    }
    if(!Number.isFinite(best)){
      const h=nearestPort(result)
      return local(h,h.yaw,0,h.radius+25+padding)
    }
    return candidate
  }
  return result
}

export function clearLine(a:Point,b:Point,padding=0) {
  for(const o of obstacles){
    const r=o.radius+padding
    if((a.x<o.x-r&&b.x<o.x-r)||(a.x>o.x+r&&b.x>o.x+r)||(a.z<o.z-r&&b.z<o.z-r)||(a.z>o.z+r&&b.z>o.z+r))continue
    if(pointSegmentDistance(o,a,b)<r-.002) return false
  }
  return true
}

/** Only a visible, uncollected flotsam object can return an echo. */
export function hornTarget(origin:Point,collected:readonly number[]):Relic|undefined {
  let target:Relic|undefined,limit=135
  for(const r of relics){
    const d=distance(origin,r)
    if(d<10||d>limit||collected.includes(r.index)||!clearLine(origin,r))continue
    limit=d;target=r
  }
  return target
}

// A visibility graph hugs the safe arc around each island. It is lazy: there
// is virtually no cost to a manual first sail. Start and goal can be much
// closer to the quay than intermediate turns.
type Edge = { to:number; cost:number }
const waypoints:Point[]=[]
let graph:Edge[][] | null=null
function buildGraph(){
  for (const p of [...ports,...reefs]) {
    const large = 'yaw' in p, n=large?16:12
    const r=p.radius+hullRadius+(large ? 9.5:7.5)
    for(let i=0;i<n;i++) waypoints.push(shift(p,TAU*i/n,r))
    if(large) waypoints.push(p.approach)
  }
  const edges:Edge[][]=waypoints.map(()=>[])
  for(let i=0;i<waypoints.length;i++) for(let j=i+1;j<waypoints.length;j++){
    const a=waypoints[i],b=waypoints[j]
    const d=distance(a,b)
    if(d>510 || !clearLine(a,b,3.4)) continue
    edges[i].push({to:j,cost:d})
    edges[j].push({to:i,cost:d})
  }
  graph=edges
}
function nudge(p:Point):Point {
  const q=safePoint(p,4)
  if(clearLine(p,q,0) && clearance(q)>=3.8)return q
  for (let k=1;k<=8;k++) for(let i=0;i<32;i++) {
    const q=shift(p,i*TAU/32,3*k)
    if(clearance(q)>3.8 && clearLine(p,q,0)) return q
  }
  return q
}

/** Return an obstacle-free polyline excluding the current position. */
export function route(start:Point,request:Point):Point[] {
  const target=safePoint(request,.34)
  const margin=3.2
  if(clearLine(start,target,margin) || (distance(start,target)<7 && clearLine(start,target))) return [target]
  const a=clearance(start)<margin?nudge(start):{x:start.x,z:start.z}
  const b=clearance(target)<margin?nudge(target):target
  let path:Point[]=[]
  if(!clearLine(a,b,margin)) {
    if(!graph) buildGraph()
    const n=waypoints.length
    const costs=new Float64Array(n).fill(Infinity), via=new Int16Array(n).fill(-1), done=new Uint8Array(n)
    for(let i=0;i<n;i++) if(clearLine(a,waypoints[i],margin)) costs[i]=distance(a,waypoints[i])
    let end=-1
    for(let step=0;step<n;step++){
      let v=-1,best=Infinity
      for(let i=0;i<n;i++) if(!done[i]&&Number.isFinite(costs[i])) {
        const predicted=costs[i]+distance(waypoints[i],b)
        if(predicted<best){best=predicted;v=i}
      }
      if(v===-1) break
      if(clearLine(waypoints[v],b,margin)){end=v;break}
      done[v]=1
      for(const e of graph![v]){
        const next=costs[v]+e.cost
        if(next<costs[e.to]){costs[e.to]=next;via[e.to]=v}
      }
    }
    for(let v=end;v!==-1;v=via[v])path.unshift(waypoints[v])
  }
  if(distance(start,a)>.1) path.unshift(a)
  if(distance(b,target)>.1) path.push(b)
  path.push(target)
  return path
}

export function makeCourse(start:Point,target:Point):Course {
  const stops=route(start,target)
  return {target:stops[stops.length-1],stops,index:0}
}

export function portCourse(start:Point,p:Harbor) {
  const c=makeCourse(start,p.approach)
  // Near the dock a skipper may prefer to skip the approach loop.
  if(distance(start,p.dock)<32&&clearLine(start,p.dock,1)) return makeCourse(start,p.dock)
  c.stops.push(p.dock); c.target=p.dock
  return c
}

export interface BoatState extends Point {yaw:number; speed:number; rudder:number; heel:number}
export type Helm = {steer:number; throttle:number; boost:boolean; brake:boolean}
export const calm = ():Helm=>({steer:0,throttle:0,boost:false,brake:false})
export const createBoatState = (p:Point,yaw:number):BoatState => ({...p,yaw,speed:0,rudder:0,heel:0})
export const within = (boat:Point,p:Harbor) => {
  const rel=relative(p,p.yaw,boat)
  return distance(boat,p.dock)<19.5 && rel.z>p.radius+3.65 && clearLine(boat,p.dock)
}

export function steerAuto(b:BoatState,c:Course):Helm {
  let dest=c.stops[c.index]
  while(c.index<c.stops.length-1 && (distance(b,dest)<4.3||
    (distance(b,dest)<13 && clearLine(b,c.stops[c.index+1],3.5)))) {
    dest=c.stops[++c.index]
  }
  const angle=delta(bearing(b,dest),b.yaw)
  const steer=clamp(angle*2.65 - b.rudder*.7,-1,1)
  const range=distance(b,dest)
  const last=c.index===c.stops.length-1
  const maxSpeed=last?Math.min(13.2,range*1.25):clamp(range*.85,4.2,13.2)
  const allowed=maxSpeed*clamp((1.3-Math.abs(angle))*1.32,.01,1)
  return {steer,throttle:allowed/13.2,boost:false,brake:b.speed>allowed+.6||b.speed<-1}
}
export type PhysicsEvent={touch:boolean;meters:number}
export function advanceBoat(b:BoatState,h:Helm,dt:number,wind=0):PhysicsEvent {
  // Enable low speed pivoting at a pier. Reverse thrust keeps wheel direction
  // stable to avoid trapping a keyboard player against a rock.
  const power=h.throttle>0?h.throttle*(h.boost?18:13.2):h.throttle*4.65
  const desired=h.brake?0:power
  const stopping=desired===0||desired*b.speed<0
  const acc=h.brake?23:stopping?(h.throttle===0?4.3:10.8):Math.abs(desired)<Math.abs(b.speed)?10.8:5.5
  b.speed+=clamp(desired-b.speed,-acc*dt,acc*dt)
  const rudder=clamp(h.steer,-1,1)
  b.rudder+=(rudder-b.rudder)*(1-Math.exp(-9.75*dt))
  const turning=1.63- Math.min(18,Math.abs(b.speed))*.041
  b.yaw=delta(b.yaw+b.rudder*dt*turning,0)
  const targetHeel=-b.rudder*b.speed*.014
  b.heel+=(targetHeel-b.heel)*(1-Math.exp(-4*dt))
  const x=b.x,z=b.z,d=b.speed*dt*(1-wind*.09)
  b.x-=Math.sin(b.yaw)*d; b.z-=Math.cos(b.yaw)*d
  const touch=constrain(b)
  const meters=Math.hypot(b.x-x,b.z-z)
  if(touch && meters<Math.abs(d)*.95) b.speed*=.46
  return {touch,meters}
}

export function nearestPort(boat:Point) {
  let best=ports[0]
  for(const p of ports) if(distance(boat,p.dock)<distance(boat,best.dock)) best=p
  return best
}
