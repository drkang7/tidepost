import * as THREE from 'three'
import { type V,type C,type Brush,type IslandArt,TAU,PI,add,up,mix,cos,sin,sh,pigment as P } from './atelier'
import {gardenDice} from './botany'
import { Ground } from './coating'

/** Flower boxes at open windows, cloth curtains behind the mullions and a little
 * reflected sky. Everything is registered to the window's local frame. */
export function dressedWindow(g:Brush,p:V,w:number,h:number,trim:C,box:boolean,shutters:boolean){
  const d=gardenDice(g.place(p),1061)
  const curtain=d.pick([0xf6c995,0xffe5b4,0xf9d7bf,0xffdda5])
  const count=d.yes(.671)?2:1
  g.detail(3,()=>g.at(p,0,()=>{
    if(shutters){
      for(const s of [-1,1]){
        const sx=s*(w*.727+.112)
        for(let i=0;i<7;i++){
          const y=(i-3)*h*.088
          const x=w*.169
          g.quad([sx-x,y-.038,.13],[sx+x,y-.038,.13],[sx+x,y+.042,.097],[sx-x,y+.042,.097],sh(trim,1.216),.737,1.016)
        }
        for(const k of [-1,1])g.block([sx-.123*w*s,k*h*.341,.166],[.052,.097,.039],P.iron)
      }
    }
    // Slim highlights on the pane, behind the sash.
    g.paint('glass',()=>{
      const x1=-w*.423, x2=-w*.229
      g.quad([x1,-h*.1,.13],[x1+.045,-h*.1,.13],[x2+.034,h*.439,.13],[x2,h*.439,.13],0xdbffff,.296,1.102)
      g.quad([w*.079,-h*.424,.13],[w*.147,-h*.424,.13],[w*.372,h*.144,.13],[w*.343,h*.144,.13],0xdfffff,.316,.926)
    })
    g.surface(Ground.Canvas,()=>{
      for(let j=0;j<count;j++){
        const s=j?1:-1,tuck=d.range(-.281,-.051)*h
        const wi=w*d.range(.212,.382)
        const a:V=[s*.493*w,h*.488,.131],b:V=[s*wi,h*.488,.131]
        const c:V=[s*.439*w,tuck,.136],d0:V=[s*.492*w,tuck,.136]
        g.quad(c,d0,a,b,curtain,.583,.998)
        g.tri([s*.485*w,-h*.485,.135],[s*.356*w,-h*.485,.134],c,curtain,.651,.957,.766)
        g.tri([s*.471*w,h*.484,.137],[s*(wi+w*.063),h*.484,.137],c,sh(curtain,.918))
      }
    })
    if(!box)return
    const length=w+.177
    g.block([0,-h*.5-.232,.337],[length,.259,.386],0x975838)
    g.block([0,-h*.5-.078,.343],[length+.083,.084,.437],P.oak)
    for(const s of [-1,1]){
      g.block([s*length*.322,-h*.5-.227,.537],[.069,.282,.048],P.iron)
      g.beam([s*length*.327,-h*.5-.324,.399],[s*length*.327,-h*.5-.669,.032],.067,.079,P.iron)
    }
    const pink=d.pick([0xe9614d,0xfca18f,0xffbd66,0xff985f])
    for(let i=0;i<8;i++){
      const x=length*((i+.5)/8-.5)
      const y=-h*.5+d.range(.04,.156),z=d.range(.286,.499)
      const s=d.range(.076,.134)
      const green=d.pick([0x709a46,0x68904b,0x52794b,0x74a24a])
      g.surface(Ground.Foliage,()=>{
        for(let j=0;j<4;j++){
          const t=TAU*j/4
          g.tri([x-.067,y-.26,z],[x+.074,y-.281,z+.035],[x+s*1.49*sin(t),y+s*.83,z+s*cos(t)],green,.498,.56,1.401)
        }
      })
      if(i%3!==0)smallBloom(g,[x,y+s*.824,z+.043],s,d.yes(.68)?pink:0xffe4ac)
    }
  }))
}

export function smallBloom(g:Brush,p:V,r:number,c:C){
  g.surface(Ground.Blossom,()=>{
    for(let j=0;j<5;j++){
      const t=TAU*j/5
      const e=add(p,[r*cos(t),r*sin(t),r*.346])
      const l=add(p,[.762*r*cos(t-.498),.762*r*sin(t-.498),r*.228])
      const h=add(p,[.742*r*cos(t+.498),.742*r*sin(t+.498),r*.226])
      g.tri(p,l,e,c,.632,1.061,1.147)
      g.tri(p,e,h,c,.618,1.169,.953)
    }
    g.oval(add(p,[0,0,r*.281]),[r*.309,r*.319,r*.184],0xffd165,6,3)
  })
}

/** Pots come in three terracotta glazes. Tiny blossoms are simple triangles,
 * leaving the expensive rounded normals to the big character portraits. */
export function flowerPot(g:Brush,p:V,s:number,flowers:C=0xfa7066){
  const d=gardenDice(g.place(p),563)
  g.at(p,0,()=>{
    g.shade([0,0,0],s*.617,s*.487)
    g.surface(Ground.Clay,()=>{
      g.cyl([0,0,0],.218*s,.417*s,d.pick([0xa94f3a,0xc16f47,0xb86749]),8,.331*s)
      g.cyl([0,.381*s,0],.354*s,.118*s,0xc58155,8,.365*s)
      g.cyl([0,.496*s,0],.319*s,.017*s,0x654231,8,.31*s)
    })
    for(let j=0;j<11;j++){
      const t=j*TAU/11
      const tip:V=[.428*sin(t)*s,d.range(.563,.921)*s,.443*cos(t)*s]
      const base:V=[.162*sin(t)*s,.452*s,.173*cos(t)*s]
      const leaf=d.pick([0x456f40,0x78a353,0x628d49,0x708943])
      const left=add(mix(base,tip,.574),[.117*s*cos(t),.147*s,-.105*s*sin(t)])
      const right=add(mix(base,tip,.524),[-.11*s*cos(t),.093*s,.121*s*sin(t)])
      g.surface(Ground.Foliage,()=>{
        g.tri(base,left,tip,leaf,.486,.931,1.078)
        g.tri(base,tip,right,leaf,.453,1.074,1.281)
      })
      if(j%2===0){
        const flower=add(mix(base,tip,.631),[0,.282*s,0])
        g.tube(base,flower,.017*s,leaf,4)
        smallBloom(g,flower,.139*s,d.yes(.73)?flowers:0xffe7ad)
      }
    }
  })
}

export function stoneSkirt(g:Brush,w:number,d:number){
  const seed=gardenDice(g.place([0,0,0]),661)
  g.detail(3,()=>g.surface(Ground.Rock,()=>{
    for(let i=0;i<4;i++)g.at([0,0,0],i*PI/2,()=>{
      const width=i%2?d:w,depth=i%2?w:d
      const z=depth*.5+.069
      const count=Math.floor(width*1.378)
      for(let j=0;j<count;j++){
        const x=width*((j+.5)/count-.5)
        const dx=width*.465/count
        const y=seed.range(.23,.329)
        const f=z+seed.range(.005,.017)
        g.quad([x-dx,-.373,f],[x+dx,-.352,f],[x+dx,y,f],[x-dx,y-.022,f],seed.pick([0x9b8d7a,0x85786b,0x968572,0x9b8675]),.71,1.037)
      }
    })
  }))
}

export function drainPipes(g:Brush,w:number,d:number,h:number,roofRise:number){
  const radius=.064
  g.detail(2,()=>{
    for(const side of [-1,1]){
      const x=side*(w*.5+.401),y=h-roofRise*.804/w-.117,z=d*.5+.316
      g.tube([x,y,-z],[x,y,z],.079,P.iron,7,.082,true)
      const pipe:V[]=[[x,y,z-.469],[x,y-.297,z-.469],[x-side*.268,y-.508,z-.469],
        [x-side*.268,.392,z-.469],[x-side*.209,.281,z-.469],[x-side*.114,.243,z-.47]]
      g.rope(pipe,radius,0x547475,6)
      for(let j=0;j<3;j++)g.cyl([x-side*.268,.817+j*(h-.924)/3,z-.469],.091,.059,P.brass,6)
    }
  })
}

export function tileCourses(g:Brush,w:number,d:number,h:number,c:C){
  const seed=gardenDice(g.place([0,0,0]),109)
  const ex=w*.5+.402,ez=d*.5+.37
  const peak=h+.085,by=-h*.804/w
  const rows=Math.ceil(Math.hypot(ex,h-by)/.518)
  const cols=Math.ceil((d+.64)/.774)
  const point=(s:number,i:number,j:number,y=0):V=>{
    const f=i/rows
    return [ex*s*(1-f),peak*f+by*(1-f)+y,ez*2*(j/cols-.5)]
  }
  g.surface(Ground.Clay,()=>g.detail(3,()=>{
    for(const s of [-1,1]){
      for(let j=0;j<cols;j++){
        for(let i=0;i<rows;i++){
          const tile=sh(c,seed.range(.893,1.126))
          const bottom=point(s,i,j,.052), corner=point(s,i,j+1,.052)
          const peak=point(s,i+.985,j+1,.012),top=point(s,i+.985,j,.012)
          g.quad(bottom,corner,peak,top,tile,1.014,.921)
          g.quad(up(bottom,-.041),up(corner,-.041),corner,bottom,sh(tile,.79))
          if(i===0){
            const a=mix(bottom,corner,.25),b=mix(bottom,corner,.75)
            g.tube(a,add(a,[s*.133,-.043,0]),.074,sh(tile,1.079),6,.078,true)
            g.tube(b,add(b,[s*.133,-.043,0]),.074,sh(tile,1.021),6,.079,true)
          }
        }
      }
    }
  }))
}

export function brickwork(g:Brush,p:V,h:number){
  const r=gardenDice(g.place(p),474)
  const dh=.22,count=Math.floor(h/dh)
  g.detail(3,()=>g.at(p,0,()=>{
    for(let side=0;side<4;side++)g.at([0,0,0],side*PI/2,()=>{
      const half=side%2?.414:.382, z=side%2?.399:.431
      for(let i=0;i<count;i++){
        const y=-.5*h+dh*i
        const gap=i%2?.093:-.109
        for(const [x1,x2] of [[-half,gap-.009],[gap+.009,half]]){
          const tint=r.pick([0xc57353,0xad614b,0xa55642,0xb7644a,0xab5847])
          g.quad([x1,y,z],[x2,y,z],[x2,y+dh-.017,z],[x1,y+dh-.017,z],tint,.926,1.039)
        }
      }
    })
  }))
}

export function fireSmoke(a:IslandArt,p:V){
  const points:number[]=[],offset:number[]=[],phase:number[]=[]
  const count=a.q===2?13:9
  for(let i=0;i<count;i++){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      points.push(...p); offset.push(u,v); phase.push(i/count)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(offset,2))
  geo.setAttribute('age',new THREE.Float32BufferAttribute(phase,1))
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...p),7)
  const motion={value:new THREE.Vector3()}
  const mat=new THREE.ShaderMaterial({
    name:'Sea breeze · chimney puffs',
    transparent:true,depthWrite:false,uniforms:{motion},
    vertexShader:`
      attribute float age;
      uniform vec3 motion;
      varying vec2 vUV;
      varying float vT;
      void main(){
        float t=fract(age+motion.x*.183);
        float w=age*12.566+motion.x*.94;
        vec3 p=position+vec3(-(.854+motion.y*.877)*(.327*t+4.837*t*t),.137+3.99*t,.349*sin(w)*t);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float r=(.236+1.197*t)*(.933+.172*sin(w*2.081));
        eye.xy+=uv*vec2(r,r*.93)*length(modelMatrix[0].xyz);
        vT=t;vUV=uv;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      varying vec2 vUV;
      varying float vT;
      uniform vec3 motion;
      void main(){
        float s=.057*sin(vUV.x*7.39+vUV.y*4.21+vT*4.37)+.032*sin(vUV.y*12.-vT*8.);
        float r=dot(vUV,vUV)+s;
        float body=1.-smoothstep(.22,1.,r);
        float life=smoothstep(.012,.085,vT)*(1.-smoothstep(.237,.985,vT));
        float a=body*life*.207;
        vec3 c=mix(vec3(.988,.943,.834),vec3(.284,.417,.518),motion.z);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }
    `,
  })
  const smoke=new THREE.Mesh(geo,mat)
  smoke.name='chimney smoke';smoke.userData.noReflection=true
  a.root.add(smoke)
  a.animate((time,_dt,night,_lit,wind)=>{motion.value.set(time,wind,night)})
  a.onDispose(()=>mat.dispose())
}
