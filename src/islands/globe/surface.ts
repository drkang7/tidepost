import {smooth} from '../../core/math'
import {SEA_RADIUS,WATERLINE,type Turntable} from './motion'

/** Frequencies are in the unit-disc parameterization, before the displaced
 * waterline is fitted back against the inside of the curved glass. */
const bands=[
  [14.31,8.75,1.477,.0061],
  [-8.12,23.4,1.856,.0037],
  [37.71,-11.13,2.691,.0024],
  [-52.63,-37.2,3.49,.0016],
] as const
const glassSquared=SEA_RADIUS**2+WATERLINE**2
const boost=1.635
const wall=.0059

/** Shared harmonic coefficients keep boat, wake and water in phase. */
export const seaGLSL=`
  vec3 w=vec3(0.);
  ${bands.map(([x,z,v,a])=>'w+=swell(p,vec2('+x+','+z+'),t*'+v+','+a+');').join('\n  ')}
  float r=length(p);
  w*=1.+uFocus*${boost};
  float y=${WATERLINE}+w.x+dot(p,uSlope)+${wall}*smoothstep(.91,1.,r);
  y=mix(y,-.855,depth);
  float k=sqrt(max(.001,${glassSquared.toFixed(7)}-y*y));
`

export function unitHeight(d:Turntable,u:number,v:number){
  let h=0
  for(let i=0;i<bands.length;i++){
    const a=bands[i]
    h+=a[3]*Math.sin(a[0]*u+a[1]*v+a[2]*d.clock)
  }
  return WATERLINE+h*(1+boost*d.kick)+u*(d.sloshX+.25*d.shakeTilt)+v*d.sloshZ+
    wall*smooth((Math.sqrt(u*u+v*v)-.91)/.09)
}

/** Invert the radial fit at a physical x/z. A second correction is only
 * needed while the wave from a shake is travelling along the wall. */
export function height(d:Turntable,x:number,z:number){
  let y=unitHeight(d,x/SEA_RADIUS,z/SEA_RADIUS)
  const count=Math.abs(y-WATERLINE)>.022?2:1
  for(let i=0;i<count;i++){
    const k=Math.sqrt(Math.max(.001,glassSquared-y*y))
    y=unitHeight(d,x/k,z/k)
  }
  return y
}
