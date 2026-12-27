import * as THREE from 'three'
import { seedRandom } from './atlas'

const {smoothstep,clamp}=THREE.MathUtils

/** Painted lunar relief in the moon's own tangent frame. Large irregular
 * basalt basins share their grain with the highlands. Impact rims shorten
 * radially towards the limb. No lunar map or photograph is needed. */
export function makeMoon(){
  const n=224,half=n/2
  const basin=new Float32Array(n*n)
  const noise=new Float32Array(n*n)
  const scars=new Float32Array(n*n)
  const random=seedRandom(2812361)
  for(const [size,weight] of [[9,.53],[19,.37],[43,.28],[92,.17],[224,.13]]){
    const cols=size+1
    const knots=Float32Array.from({length:cols*cols},()=>random()-.5)
    for(let y=0;y<n;y++){
      const o=y*size/n, j=o|0,dy=smoothstep(o-j,0,1),row=j*cols
      for(let x=0;x<n;x++){
        const p=x*size/n,i=p|0,dx=smoothstep(p-i,0,1)
        const s=knots[row+i]*(1-dx)+knots[row+i+1]*dx
        const t=knots[row+cols+i]*(1-dx)+knots[row+cols+i+1]*dx
        noise[y*n+x]+=weight*(s+(t-s)*dy)
      }
    }
  }

  function relief(x:number,y:number,r:number,aspect:number,power:number,depression=false){
    const d=Math.hypot(x,y)
    const cs=x/(d||1),sn=y/(d||1)
    const flatten=Math.max(.31,Math.sqrt(Math.max(0,1-d*d)))*aspect
    const reach=r*Math.max(1,flatten)*(depression?1:1.38)
    const l=Math.max(0,Math.floor((1+x-reach)*half)),ri=Math.min(n,Math.ceil((1+x+reach)*half))
    const b=Math.max(0,Math.floor((1+y-reach)*half)),t=Math.min(n,Math.ceil((1+y+reach)*half))
    for(let j=b;j<t;j++)for(let i=l;i<ri;i++){
      const px=(i+.5)/half-1-x,py=(j+.5)/half-1-y
      const a=(px*cs+py*sn)/(r*flatten),e=(-px*sn+py*cs)/r
      const k=j*n+i,h=a*a+e*e
      if(depression){
        basin[k]=Math.max(basin[k],Math.max(0,1-h)*power)
      }else if(h<1.88) {
        const u=Math.sqrt(h)
        const rim=1-smoothstep(Math.abs(u-.955),0,.334)
        const bowl=1-smoothstep(u,.5,.95)
        const head=1-smoothstep(u,.04,.29)
        scars[k]+=(rim*(.72+.38*e)-bowl*(.86+.23*e)+.75*head)*power
      }
    }
  }
  const plains=[
    [-.62,.22,.37,1.14],[-.34,.46,.305,.97],[-.24,.26,.24,1.15],[-.72,-.07,.35,.74],
    [-.48,-.27,.238,1.079],[-.29,-.34,.143,.88],[-.621,-.489,.133,.917],
    [.17,.41,.234,.95],[.33,.14,.242,1.03],[.533,.039,.173,.81],
    [.39,-.141,.123,1.04],[.68,.295,.114,1.19],[.025,.694,.071,1.67]
  ]
  for(const [x,y,r,a] of plains){
    relief(x,y,r,a,.96,true)
    for(let j=0;j<9;j++){
      const theta=random()*Math.PI*2,d=r*Math.sqrt(random())*.79
      relief(x+Math.cos(theta)*d,y+Math.sin(theta)*d,r*(.15+.36*random()),1,.76,true)
    }
  }
  for(let i=0;i<379;i++){
    const theta=random()*Math.PI*2,d=Math.sqrt(random())
    const scale=random()**3
    relief(Math.cos(theta)*d,Math.sin(theta)*d,.009+.036*scale,1,.031+random()*.044)
  }
  for(const [x,y,r] of [[.125,-.625,.067],[-.27,.041,.059],[-.59,.187,.046],[.632,-.35,.078]])
    relief(x,y,r,1,.108)

  const image=new Uint8Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/half-1,y=(j+.5)/half-1
    const k=j*n+i,nz=Math.sqrt(Math.max(0,1-x*x-y*y))
    const sea=smoothstep(basin[k]+noise[k]*.87,.191,.71)
    const impact=(x-.125)**2+(y+.625)**2
    let ejecta=0
    if(impact<.401){
      const angle=Math.atan2(y+.625,x-.125)
      const ray=Math.cos(angle*15+.6*Math.sin(angle*4)+noise[k]*.57)
      const r2=ray*ray,r4=r2*r2
      ejecta=.051*r4*r4*r2*(1-1.58*Math.sqrt(impact))
    }
    const limb=(1-nz)*(1-.807*nz)
    const light=.986-.126*sea-.131*limb+.136*noise[k]+scars[k]+ejecta
    image[k]=Math.round(255*clamp(light,0,1))
  }
  const tex=new THREE.DataTexture(image,n,n,THREE.RedFormat)
  tex.name='Tidepost · lunar highlands'
  tex.generateMipmaps=true
  tex.magFilter=THREE.LinearFilter
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return tex
}
