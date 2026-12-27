import {home} from '../content/world'
import {type Pose} from '../view/lens'
import {fade,mix,leadPoint,inHarbor,cap,sin,cos,type Xyz} from '../festival/timeline'

/** Six shots for the forty-second ceremony, in game world coordinates.
 * No camera state is retained, so seeking works for a live player or a capture. */
export function festivalPose(elapsed:number,aspect=16/9):Pose{
  const t=Math.max(0,Math.min(40,elapsed))
  const narrow=cap((1.36-aspect)/.82)
  const bird=leadPoint(t)
  const eye=(v:Xyz)=>inHarbor(...v)
  const follow=(x:number,y:number,z:number,w:number)=>{
    const p=inHarbor(x,y,z)
    p.lerp(bird,w)
    return p
  }
  if(t<3.88){
    const s=fade(0,4.13,t)
    return {eye:eye([.956+1.416*s,4.777+2.453*s,17.241+5.208*s+narrow]),
      aim:follow(-3.259,4.311,11.469,.883+.102*s),fov:35.6+6.7*s+5*narrow}
  }
  if(t<8.38){
    const s=fade(3.433,8.996,t)
    return {eye:eye([-4.772+8.581*s,6.336+5.785*s,26.043+8.022*s+5*narrow]),
      aim:follow(4.314,12.175,2.466,.917-.084*s),fov:43.3+6.17*s+10*narrow,roll:-.027*sin(s*3.14)}
  }
  if(t<14.19){
    const u=(t-8.38)/5.81
    return {eye:eye([18.229-25.332*u,14.52-9.236*u,38.765+35.94*u+8*narrow]),
      aim:follow(0,8.02,10.318,.867),fov:44.8+3.44*u+8*narrow,roll:.027*sin(u*3.1416)}
  }
  if(t<19.42){
    const s=fade(13.91,19.781,t)
    return {eye:eye([-30.67+7.15*s,3.789+3.38*s,76.05+23.32*s+7*narrow]),
      aim:follow(0,12.361,6.47,.638-.439*s),fov:53.38+3.265*s+7*narrow}
  }
  if(t<34.789){
    const s=fade(19.42,25.241,t),w=fade(24.44,34.79,t)
    const height=10.316+2.82*s-2.16*w
    const fov=50.736-2.241*w+5*narrow
    const fit=40.133/(.831*aspect*Math.tan(fov*Math.PI/360))-40
    const z=Math.max(99.552-5.117*s-2.193*w,fit)
    return {eye:eye([-21.482*(1-s)+1.963*w,height,z]),
      aim:eye([0,19.863+8.411*s+1.211*w+2.016*narrow,-10.36-4.067*s]),fov}
  }
  const s=fade(34.789,40,t)
  return {eye:eye([-4.12+10.467*s,19.414-13.542*s,42.542+6.328*s+4*narrow]),
    aim:follow(-.35,2.854,home.radius+9.75,.856-.526*s),fov:46.452-5.173*s+5*narrow}
}
