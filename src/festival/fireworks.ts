import * as THREE from 'three'
import {home,ports,type Harbor} from '../content/world'
import {type Clock,type V,type Salute,FESTIVAL_BURSTS,TAU,site,fade,gate,cap,rnd,planarDistance,mix,sqrt,cos,sin,abs,exp,min,max,festivalLocalTime,inFrame,attention} from './timeline'
import type {SparkBatch} from './paint'
import {skyGlyph,type Pair,type Pin} from './emblems'

const white=0xffedb3,orange=0xff822b,honey=0xffb63c,red=0xff412c
interface Star {
  vx:number;vy:number;vz:number
  drag:number;life:number;seed:number;gravity:number
  delay:number;size:number;color:number;spark:number
}
interface Burst {cue:Salute,particles:Star[],noise:number}
type Pattern='pinwheel'|'chime'|'dianthus'|'spout'|'orbit'|'compass'|'sun'
type Recipe=[number,Salute['style']|Pattern]
const pairedShells:Record<Exclude<Harbor['id'],'home'>,readonly [Recipe,Recipe]>={
  mill:[[0xffb942,'pinwheel'],[0xffe58a,'chrysanthemum']],
  bell:[[0x54e9d6,'chime'],[0x6eceff,'willow']],
  garden:[[0xff6394,'dianthus'],[0xffb897,'peony']],
  whale:[[0x69c9ff,'willow'],[0x8fffdf,'spout']],
  stars:[[0xc1a3ff,'orbit'],[0xa9d9ff,'compass']],
  dawn:[[0xff722d,'sun'],[0xffce66,'chrysanthemum']],
}

/** Each pyrotechnic star has its own drag and burn time. A closed-form ballistic
 * trajectory lets a scrubbing camera, a paused game and a recording agree exactly. */
function prepare(cue:Salute,i:number):Burst{
  const random=rnd(7147261+i*5537)
  const particles:Star[]=[]
  const willow=cue.style==='willow',ring=cue.style==='ring',fan=cue.style==='fan'
  const count=fan?72:ring?91:willow?116:147
  for(let j=0;j<count;j++){
    const t=(j+.421)/count
    const turn=j*2.399963+random()*.038
    const vert=2*t-1,w=sqrt(1-vert*vert)
    let x=w*cos(turn),y=vert,z=w*sin(turn)
    if(ring){
      x=cos(TAU*t);y=sin(TAU*t)*.916;z=sin(TAU*t)*.392
    }else if(fan){
      const angle=(t-.5)*2.965
      x=sin(angle);y=cos(angle)*.94+.108;z=(random()-.5)*.424
    }else if(willow)y+=.327
    const feather=cue.style==='chrysanthemum'&&j%4===0
    const speed=cue.radius*(ring?1.293:(1.245+.424*random()))*(feather?.679:1)
    const life=(willow?2.849:ring?1.617:fan?1.481:2.132)*(.843+.349*random())
    const tint=feather||random()<.134?white:willow&&random()<.271?honey:cue.color
    particles.push({vx:x*speed,vy:y*speed,vz:z*speed,drag:ring?.916:willow?.841:.83+random()*.398,life,
      seed:TAU*random(),gravity:willow?10.418:6.113+2.113*random(),delay:.071*random(),
      size:.569+.766*random(),color:tint,spark:random()})
  }
  // A shuffled prefix is a representative lower-cost version of the same burst.
  for(let j=particles.length-1;j>0;j--){
    const k=Math.floor(random()*(j+1)),s=particles[k]
    particles[k]=particles[j];particles[j]=s
  }
  return {cue,particles,noise:TAU*random()}
}

/** Firework makers at each harbour pack their own pair of shells. Shape is
 * imparted once through the initial velocity field, never by moving stars onto
 * a fixed curve in screen space. The same drag, gravity and wind act afterwards. */
function display(port:Harbor,standard:Burst[],index:number){
  if(port===home||port.id==='home')return standard
  const pair=pairedShells[port.id]
  return standard.map((base,i)=>{
    const k=base.cue
    if(k.second<29||k.second>31)return base
    const [tint,kind]=pair[k.x<0?0:1]
    const seed=441+index*31+i
    if(kind==='chrysanthemum'||kind==='peony'||kind==='willow'||kind==='fan'||kind==='ring'){
      return prepare({...k,color:tint,style:kind},seed)
    }
    const shell=prepare({...k,color:tint},seed)
    const rand=rnd(53747+seed*478)
    const particles=shell.particles
    const side=k.x<0?-1:1
    for(let j=0;j<particles.length;j++){
      const p=particles[j]
      const t=(j+.371)/particles.length
      const phase=TAU*t
      let theta=phase
      let speed=1
      let lift=.376
      let z=(rand()-.5)*.146
      let light=tint
      if(kind==='pinwheel'){
        speed=.191+.883*t
        theta=j*TAU/8+t*1.262+(rand()-.5)*.057
        light=j%2?0xffed86:tint
      }else if(kind==='chime'){
        speed=j%3===0?.536:1.001
        light=j%3===0?0xffd575:tint
        z=.311*sin(phase)
      }else if(kind==='dianthus'){
        // A notched, five-petal carnation with a paler outer edge.
        const petal=cos((phase-TAU*.25)*5)
        speed=.675+.313*petal-.119*cos((phase-TAU*.25)*10)
        if(j%6===0){speed=.183+.054*rand(); light=0xffdb78}
        else if(petal>.501)light=0xffacc6
      }else if(kind==='spout'){
        theta=TAU*.25+(t-.5)*2.62
        speed=.741+.388*rand()
        lift=.133
        z=.418*sin(phase*2)
        if(j%3===0)light=0x71bcff
      }else if(kind==='orbit'){
        theta=j%2?.516:-.516
        speed=.935
        light=j%2?0x6ebdff:tint
      }else if(kind==='compass'){
        speed=.327+.662*(.5+.5*cos(phase*8))**2
        light=speed>.604?0xffffbc:tint
      }else{
        speed=j%3===0?.167+.857*rand():.876+rand()*.122
        theta=j%3===0?Math.floor(phase*2.442)*TAU/16:phase
        if(j%3===0)light=0xffde76
      }
      const scale=k.radius*1.563*speed
      const axis=kind==='orbit'
      const x=axis?cos(phase)*cos(theta)-sin(phase)*.472*sin(theta):cos(theta)
      const y=axis?cos(phase)*sin(theta)+sin(phase)*.472*cos(theta):sin(theta)
      p.vx=x*scale
      p.vy=y*scale+lift*k.radius*.211
      p.vz=scale*(axis?.273*sin(phase)*side:z)
      p.size*=1.069
      p.drag=.914+.064*rand()
      p.delay=.023*rand()
      p.gravity=kind==='spout'?11.795:6.864
      p.life*=1.053
      p.color=rand()<.071?white:light
    }
    // Preserve the shapes at lower detail levels.
    for(let j=particles.length-1;j>0;j--){
      const n=Math.floor(rand()*(j+1)),p=particles[j]
      particles[j]=particles[n];particles[n]=p
    }
    return shell
  })
}

const tmp=new THREE.Vector3(),tail=new THREE.Vector3(),origin=new THREE.Vector3(),apex=new THREE.Vector3()
const eye=new THREE.Vector3(),current=new THREE.Vector3(),past=new THREE.Vector3()

function rocket(t:number,flight:number,noise:number,v:V){
  const s=cap((t+flight)/flight)
  const yaw=noise+s*11.77
  const bloom=sin(Math.PI*s)
  return v.set(
    mix(origin.x,apex.x,s)+cos(yaw)*bloom*.664,
    mix(origin.y,apex.y,s)+7.454*bloom,
    mix(origin.z,apex.z,s)+sin(yaw)*bloom*.665,
  )
}

function fire(sparks:SparkBatch,b:Burst,port:Harbor,t:number,amount:number,q:number,camera:THREE.PerspectiveCamera,clarity:number){
  const {cue:k,particles,noise}=b
  const age=t-k.second
  if(age< -k.flight||age>4.132)return
  site(port,k.x,k.y,k.z,apex)
  site(port,k.x*.71+sin(noise)*5.4,.739,k.z*.846-7.164,origin)
  if(!inFrame(camera,apex.x,apex.y,apex.z,k.radius*1.954)&&!inFrame(camera,origin.x,origin.y,origin.z,26))return
  const a=amount*fade(-k.flight,-k.flight+.144,age)
  if(age<.748){
    const strength=a*(1-fade(-.02,.667,age))
    const phase=min(age,0)
    rocket(phase,k.flight,noise,tmp)
    if(age<.092){
      sparks.dot(tmp,1.355,white,strength*1.941,3,3.063,phase)
      sparks.dot(tmp,3.917,orange,strength*1.127,1,6.471)
    }
    const segments=q===2?21:q===1?15:9
    for(let i=1;i<=segments;i++){
      const dt=i/segments*.724
      const time=phase-dt
      if(time< -k.flight)break
      rocket(time,k.flight,noise,tail)
      const f=1-i/segments
      sparks.line(tmp,tail,.186*f+.032,honey,strength*(.217+f),.948)
      const z=i*1.236+age*6.92
      sparks.shine(tail.x+.493*sin(z),tail.y+.326*cos(z),tail.z+.53*cos(2*z),.374*f,orange,strength*(f+.157),0,1.836)
      tmp.copy(tail)
    }
  }
  if(age<0)return
  const pulse=gate(age,0,.164,.227,.989)
  sparks.dot(apex,k.radius*.957,k.color,amount*pulse*.811,1,6)
  sparks.dot(apex,k.radius*.246,white,amount*pulse*1.488,3,4,noise)
  sparks.dot(apex,k.radius*1.874,k.color,amount*gate(age,.158,.553,.917,2.782)*.179,1,8)
  const willow=k.style==='willow'
  const count=Math.floor(particles.length*(q===2?1:q===1?.714:.461))
  const pieces=willow?4+q:2+q
  const fraction=.471+.529*clarity
  const theta=port.yaw,s=sin(theta),c=cos(theta)
  for(let i=0;i<count;i++){
    const p=particles[i]
    const weight=1-fade(fraction-.086,fraction,i/count)
    if(weight<.001)break
    const time=age-p.delay
    if(time<=0||time>p.life)continue
    const fadeOut=1-fade(p.life*.562,p.life,time)
    const on=a*fade(.021,.201,time)*fadeOut*weight
    const variation=.842+.158*cos(time*14.873+p.seed)
    const vx=p.vx*c+p.vz*s,vz=p.vz*c-p.vx*s
    const dx=-.397-.462*sin(p.seed)
    let travel=(1-exp(-time*p.drag))/p.drag
    let height=apex.y+p.vy*travel-p.gravity*(time-travel)/p.drag
    if(height<1.06)continue
    tmp.set(apex.x+vx*travel+dx*time,height,apex.z+vz*travel)
    const size=p.size*(1-.381*time/p.life)
    sparks.dot(tmp,size*.736,p.color,on*variation*1.386,i%13===0?3:0,2.276,p.seed+.719*time)
    if(i%3===0&&q>0)sparks.dot(tmp,size*1.941,p.color,on*.634,1,4.832)
    const trail=min(time,willow?1.398:.789)
    const light=(willow?.721:.581)*on*variation
    let strength=light
    for(let j=1;j<=pieces;j++){
      const f=j/pieces,at=max(0,time-trail*f)
      travel=(1-exp(-at*p.drag))/p.drag
      height=apex.y+p.vy*travel-p.gravity*(at-travel)/p.drag
      tail.set(apex.x+vx*travel+dx*at,height,apex.z+vz*travel)
      const next=light*(1-f)**1.764
      sparks.line(tmp,tail,.151*(1-.48*f)*p.size,p.color,strength,next/max(.0001,strength),q===0?.994:1.23)
      if((i+j)%3===0&&q>0){
        const flicker=.64+.354*sin(17.321*time+i*2.394+j*7)
        sparks.shine(tail.x+.196*sin(i+j),tail.y-.226*f,tail.z+.131*cos(j),.386*p.size,
          j%2?white:p.color,on*flicker*(1-.832*f),0,1.742)
      }
      tmp.copy(tail);strength=next
    }
    if(time>p.life*.422&&p.spark<.243&&q===2){
      const branch=time-p.life*.422
      const k=branch*(1.363+p.spark*3.594)
      const hot=on*(.552+.407*sin(time*20.218+p.seed))
      for(let j=0;j<3;j++){
        const phi=j*TAU/3+p.seed
        const x=tmp.x+k*sin(phi),y=tmp.y+k*cos(phi)-branch*branch*1.733
        sparks.shine(x,y,tmp.z+k*.458,.413,white,hot,0,1.64)
      }
    }
  }
}

const sigilColors=[0xffc15e,0x8ff2db,0xff91be,0x88d4ff,0xc7b1ff,0xff945a,0xffd778]
/** A continuous, hand-drawn flight postmark in the plane above the lighthouse.
 * The folded corners and offset wax seal stay legible as sparse points at low quality. */
function drawSeal(){
  const dots:Pin[]=[]
  const random=rnd(2683593)
  const line=(pts:Pair[],tint:number,step=.58,thick=1,delay=0)=>{
    for(let j=1;j<pts.length;j++){
      const [x,y]=pts[j-1],[u,v]=pts[j]
      const n=Math.ceil(Math.hypot(x-u,y-v)/step)
      for(let i=j===1?0:1;i<=n;i++){
        const t=i/n
        const px=mix(x,u,t),py=mix(y,v,t)
        dots.push({x:px,y:py,z:(random()-.5)*.736,delay:delay+abs(px)*.017+random()*.383,
          seed:TAU*random(),tint,size:thick*(.924+.281*random()),line:i!==0})
      }
    }
  }
  line([[-15.1,9.38],[15.1,9.38],[15.1,-9.127],[-15.1,-9.127],[-15.1,9.38]],honey,.47,1.117)
  line([[-14.93,9.175],[0,-1.793],[14.93,9.175]],0xfff1b1,.447,1.126,.113)
  for(const side of [-1,1]){
    const draw=(pts:Pair[],tint:number,step:number,size:number,delay:number)=>{
      line(pts.map(p=>[p[0]*side,p[1]]),tint,step,size,delay)
    }
    draw([[14.887,-8.867],[5.438,1.882]],0xffd67b,.516,.986,.27)
    // Three distinct pinions with wind-swept tips.
    draw([[15.821,6.587],[22.381,7.338],[29.576,10.416],[38.488,15.134],[37.195,11.411],[34.794,8.597],[29.98,5.831],[21.391,3.39],[16.048,3.147]],white,.513,.974,.27)
    draw([[16.091,2.471],[24.332,2.958],[33.667,5.649],[31.381,2.021],[27.443,-.131],[21.424,-.967],[16.211,-.971]],0xffc471,.546,.933,.362)
    draw([[16.159,-1.728],[22.047,-1.813],[28.671,-1.012],[26.287,-3.732],[22.139,-5.097],[16.178,-5.374]],0xff9756,.533,.846,.419)
  }
  const ring=Array.from({length:29},(_,i)=>[2.746*cos(i/28*TAU),-1.481+2.746*sin(i/28*TAU)] as Pair)
  line(ring,red,.416,1.413,.683)
  line([[-1.684,-1.246],[-1.36,-.534],[-.61,-.446],[0,-.962],[.61,-.446],[1.36,-.534],[1.684,-1.246],[0,-2.93],[-1.684,-1.246]],0xff7460,.432,1.162,.754)
  for(let i=0;i<7;i++){
    const f=i/6
    dots.push({x:(f-.5)*33.75,y:13.413+5.728*sin(Math.PI*f),z:.894,
      delay:.773+i*.063,seed:4.442*i,tint:sigilColors[i],size:2.258,line:false})
  }
  return dots
}

function signature(points:Pin[],sparks:SparkBatch,port:Harbor,t:number,strength:number,q:number){
  if(t<23.636||t>38.581||strength<.005)return
  const turn=port.yaw,s=sin(turn),c=cos(turn)
  const pitch=sin(t*.78)*.512
  const turnSails=(t-29.036)*.334
  const turnBell=.242*sin(3.274*t)
  const turnStar=.232*sin((t-29.374)*.856)
  let alpha=0
  for(let j=0;j<points.length;j++){
    const p=points[j]
    const rise=fade(23.731+p.delay,26.617+p.delay,t)
    const fall=fade(33.147+p.delay*.65,36.869+p.delay*.721,t)
    const a=fade(.115,.936,rise)*(1-fade(.14,.976,fall))*strength
    if(a<.002){alpha=0;continue}
    const scatter=fall*(4.241+4.891*sin(p.seed))
    const f=1-rise
    let px=p.x,py=p.y
    if(p.joint==='sails'||p.joint==='bell'||p.joint==='star'){
      const turn=p.joint==='sails'?turnSails:p.joint==='bell'?turnBell:turnStar
      const pivot=p.joint==='sails'?2.16:p.joint==='bell'?-9.638:0
      px=p.x*cos(turn)-(p.y-pivot)*sin(turn)
      py=pivot+p.x*sin(turn)+(p.y-pivot)*cos(turn)
    }else if(p.joint==='petal'){
      const swell=1+.034*cos(2.671*t)
      px*=swell;py=3.312+(py-3.312)*swell
    }else if(p.joint==='tail'){
      py+=.511*sin(t*2.318+.051*px)
    }else if(p.joint==='sun'){
      py+=.374*sin(t*1.122)
    }
    const x=px*(.385+.615*rise)+f*(3.332*sin(p.seed+8.34*rise)+4.163*cos(p.seed*3.671))+scatter*cos(p.seed)-1.938*fall
    const y=22.451+(39.549+py)*rise+pitch-31.231*fall+scatter*sin(p.seed)+f*(5.47*cos(p.seed)+3.984*sin(p.seed*2.723))
    const z=-40+p.z+f*(26.831+4.313*sin(p.seed))+4.132*fall*cos(p.seed*3.627)
    current.set(port.x+x*c+z*s,y,port.z-x*s+z*c)
    const twinkle=.833+.176*sin(3.023*t+p.seed)
    const large=p.size>2
    const r=(large?1.427:.822)*p.size*(.784+.212*twinkle)
    sparks.dot(current,r,p.tint,a*twinkle*(large?1.362:.839),large||j%12===0?3:0,
      large?5.633:2.11,p.seed+t*.141)
    if(p.line&&alpha>.03&&rise>.908&&fall<.318){
      sparks.line(current,past,.162,p.tint,min(alpha,a)*.363*fade(.908,1,rise)*(1-fade(.034,.318,fall)),.982,1.364)
    }
    if(j%3===0||large){
      sparks.dot(current,large?5.42:2.756,p.tint,a*(large?.672:.277),1,4.84)
    }
    if(q&&j%2===0){
      const theta=p.seed+t*1.367
      sparks.shine(current.x+1.346*sin(theta),current.y+1.533*cos(theta),current.z+.497,
        .584,p.tint,a*(.378+.234*sin(8.381*t+p.seed)),0,1.767)
    }
    alpha=a
    past.copy(current)
  }
}

export class Salutes {
  private source=FESTIVAL_BURSTS.map(prepare)
  private localShows=ports.map((p,i)=>display(p,this.source,i))
  private pins=ports.map(p=>p.id==='home'?drawSeal():skyGlyph(p.id))
  update(clock:Clock,sparks:SparkBatch){
    const {scene,t,story,strength,q}=clock
    eye.copy(scene.camera.position)
    for(let i=0;i<ports.length;i++){
      const p=ports[i]
      if(story&&p!==home)continue
      const dist=planarDistance(eye,p)
      const centre=site(p,0,48,-40,apex)
      if(!story&&!inFrame(scene.camera,centre.x,centre.y,centre.z,111))continue
      const postcard=attention(scene.camera,centre)
      const zoom=postcard*cap((.772-scene.camera.aspect)/.361)
      const alpha=strength*(story?1:1-fade(133+zoom*103,247+zoom*88,dist))
      if(alpha<.003)continue
      const local=story?t:festivalLocalTime(p,t)
      const clarity=story?1:postcard*fade(.077,.781,alpha)
      if(inFrame(scene.camera,centre.x,centre.y,centre.z,62))signature(this.pins[i],sparks,p,local,alpha,q)
      for(const shot of this.localShows[i])fire(sparks,shot,p,local,alpha,q,scene.camera,clarity)
    }
  }
}
