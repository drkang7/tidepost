import { type Settings } from '../core/archive'
import { approach, bearing, clamp, delta, local, mix, RAD, relative, smooth, turnTo } from '../core/math'
import { createBoatState } from '../core/navigation'
import { shores } from '../content/shoals'
import { from, glance, type Pose, type Vista } from '../view/lens'
import type { Run } from './race'
import type { Track } from './tracks'

export class CameraRig {
  private heading=0
  private height=7.61
  private fresh=true
  reset(){this.fresh=true}
  private chase(run:Run,aspect:number,s:Settings,dt:number):Pose {
    const b=run.boat
    const power=clamp(Math.abs(b.speed)/18)
    const portrait=smooth((1.26-aspect)*1.52)
    const nextYaw=bearing(b,run.goal)
    const aim=s.motion?clamp(delta(nextYaw,b.yaw),-.631,.631)*.132:0
    const desired=b.yaw+aim
    this.heading=this.fresh?desired:turnTo(this.heading,desired,s.motion?9.14:15.1,dt)
    const yaw=this.heading
    const nominal=(14.91+1.73*power+portrait*2.26)*clamp(s.zoom,.82,1.45)
    let safe=nominal
    for(const o of shores) {
      const p=relative(b,yaw,o)
      const r=o.radius+2.09
      if(p.z>0 && Math.abs(p.x)<r) safe=Math.min(safe,Math.max(3.48,p.z-Math.sqrt(r*r-p.x*p.x)-.76))
    }
    const blocked=smooth(1-safe/nominal)
    const target=3.86+nominal*.208+(s.motion?.66*power:0)+.72*portrait+.67*blocked
    this.height=this.fresh?target:approach(this.height,target,8.1,dt)
    this.fresh=false
    const eye=from(local(b,yaw,0,safe),this.height)
    const pitch=mix(-.183-.038*portrait,-Math.atan2(this.height-2.3,safe),smooth((1-safe/nominal)*1.76))
    const fov=54+portrait*13.8+(s.motion?power*4.9:0)+blocked*6.4
    return glance(eye,yaw,pitch,fov,s.motion?-b.rudder*power*.017:0)
  }
  vista(t:Track,run:Run|null,age:number,aspect:number,s:Settings,dt:number,height=720):Vista {
    const q=s.motion?age:0
    const boat=run?.boat??createBoatState(t.start,t.yaw+.526)
    const portrait=aspect*height<=740 && !(height<=490&&aspect*height>=560)
    let pose:Pose
    if(!run) {
      const yaw=t.yaw-.061+.026*Math.sin(q*.158)
      const fov=portrait?58:51.3
      const span=portrait?Math.max(17.86+7.74*(1-smooth((height-560)/258))+4.54*(1-smooth((height-560)/68)),5.7/(aspect*.65)):19.87
      const x=portrait?0:-span*Math.tan(fov*.5*RAD)*Math.min(aspect,2.39)*.373
      const eye=from(local(boat,yaw,x,span),5.76)
      const spare=clamp((height-(height<=690?452:503))/height,.18,.58)
      const framing=-Math.atan(3.57/span)-Math.atan((.5-.538*spare)*2*Math.tan(fov*RAD*.5))
      const wide=height<=490?-.344:-.186+.006*Math.sin(q*.407)
      pose=glance(eye,yaw,portrait?framing:wide,fov)
    } else if(run.result) {
      const yaw=boat.yaw+.766+.123*Math.sin(q*.279)
      pose=glance(from(local(boat,yaw,0,16.74),6.3),yaw,-.239,51)
    } else pose=this.chase(run,aspect,s,dt)
    return {boat,pose,day:t.day,storm:t.storm,magic:t.magic}
  }
}
