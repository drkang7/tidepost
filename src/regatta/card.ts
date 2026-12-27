import { distance, rng, TAU } from '../core/math'
import { ports } from '../content/world'
import { reefs } from '../content/shoals'
import { exactTime } from './duel'
import { num, RouteChart } from './graphics'
import { medal, metal, tracks } from './tracks'
import type { RunRecord } from './race'

type Ink=string|CanvasGradient
type Context=CanvasRenderingContext2D
const paper='#fff5d9',navy='#103d4b',red='#b8402c',teal='#1f6970'
const face='TideSerif,"Noto Serif SC",SimSun,serif'
const english='TideRoman,Georgia,serif'
const digits='TideMono,Consolas,monospace'
const body='"Microsoft YaHei","PingFang SC",sans-serif'
const scenes=[
  ['#249bc7','#90d8db','#ffedc6','#3bafae','#145e84','#467f82','#4c8860'],
  ['#59689e','#e8938a','#ffdb97','#92779a','#244367','#845475','#944863'],
  ['#081a43','#203d7a','#598ebe','#216080','#0d2b4a','#263961','#224a58'],
  ['#725788','#e7856e','#ffdf9a','#5998a2','#21455e','#644758','#4d7765']
] as const

class Paint {
  readonly c:Context
  constructor(c:Context) {this.c=c;c.lineCap='round';c.lineJoin='round'}
  path(path:string,fill?:Ink,stroke?:Ink,width=1){
    const c=this.c,p=new Path2D(path)
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  }
  box(x:number,y:number,w:number,h:number,fill:Ink){
    this.c.fillStyle=fill;this.c.fillRect(x,y,w,h)
  }
  ellipse(x:number,y:number,r:number,ry:number,fill:Ink,stroke?:Ink,width=1){
    const c=this.c
    c.beginPath();c.ellipse(x,y,r,ry,0,0,TAU)
    c.fillStyle=fill;c.fill()
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  dot(x:number,y:number,r:number,colour:Ink,stroke?:Ink,width=1){
    this.ellipse(x,y,r,r,colour,stroke,width)
  }
  ramp(y:number,h:number,...inks:string[]){
    const g=this.c.createLinearGradient(0,y,0,y+h)
    inks.forEach((t,i)=>g.addColorStop(i/(inks.length-1),t))
    return g
  }
  text(x:number,y:number,txt:string,size:number,font:string,ink:Ink,align:CanvasTextAlign='left',weight=400,max?:number){
    const c=this.c
    c.textAlign=align;c.textBaseline='alphabetic'
    c.font=weight+' '+size+'px '+font;c.fillStyle=ink
    if(max)c.fillText(txt,x,y,max)
    else c.fillText(txt,x,y)
  }
  at(x:number,y:number,k:number,draw:()=>void,angle=0){
    const c=this.c
    c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);draw();c.restore()
  }
  star(x:number,y:number,r:number,ink:Ink){
    this.at(x,y,r,()=>this.path('M0-1 Q.07-.11 .82 0 Q.08.07 0 1 Q-.07.08-.82 0 Q-.09-.09 0-1Z',ink))
  }
}

/** A miniature travel poster, drawn from its own paths for each postal route. */
function landscape(p:Paint,index:number){
  const c=p.c,random=rng(194763+index)
  const [top,sky,base,blue,deep,far,leaves]=scenes[index]
  const night=index===2,dusk=index===1||index===3
  const sunX=index===0?711:index===1?245:index===2?712:693
  const sunY=index===0?181:index===1?294:index===2?170:303
  c.save()
  c.beginPath();c.rect(0,0,1040,846);c.clip()
  p.box(0,0,1040,443,p.ramp(0,437,top,sky,base))
  if(night){
    for(let i=0;i<178;i++)p.dot(random()*1040,random()*370,random()*1.83+.58,'#fffbe6dc')
    for(let i=0;i<22;i++)p.star(random()*1040,random()*342,3+random()*10,'#fffbde')
    for(let i=0;i<4;i++){
      const x=331+random()*500,y=36+random()*166
      p.path('M'+x+' '+y+'l125-53',undefined,'#c2ecffc9',1.81)
      p.star(x,y,8,'#d9ffff')
    }
    const light=p.ramp(0,240,'#72ffe100','#57ffe15c')
    p.path('M-90 28Q150-78 400 73T1110 8V122Q766 305 403 153T-90 203Z',light)
  }
  const nimbus=c.createRadialGradient(sunX,sunY,40,sunX,sunY,274)
  nimbus.addColorStop(0,night?'#85d8ff72':'#fffec5d4');nimbus.addColorStop(1,'#fff4c000')
  p.dot(sunX,sunY,274,nimbus)
  p.dot(sunX,sunY,night?61:dusk?88:71,night?'#f1f9e6':'#fff6d5')
  if(night){
    for(let i=0;i<16;i++){
      const a=random()*TAU,d=random()*44
      p.dot(sunX+Math.cos(a)*d,sunY+Math.sin(a)*d,3+random()*11,'#8eb8bf44')
    }
  }
  for(const [x,y,r] of [[42,164,1.24],[286,261,.66],[920,239,1.57],[587,348,1.32],[96,358,.77]]){
    if((night||dusk)&&x===286)continue
    p.at(x,y,r,()=>{
      p.path('M-223 9Q-209-8-180-6Q-157-48-120-26Q-91-111-30-69Q34-145 92-51Q130-56 135-20Q165-29 191 2L228 9Q111 27-75 22Z',
        night?'#406692':dusk?'#f2c1a7':'#fff9e1')
      p.path('M-181 10Q-151-19-111-1Q-89-54-43-28Q-6-85 49-34Q111-57 134-1L188 8Q68 20-45 21Z',
        night?'#274779':dusk?'#c98b94':'#9bcbd2')
    })
  }
  for(let i=0;i<3;i++){
    c.globalAlpha=.38+.14*i
    let silhouette='M-35 447'
    for(let j=-1;j<=41;j++){
      const h=20+Math.abs(Math.sin(j*.217+i*.77)*63)+(2-i)*19+random()*28
      silhouette+=' L'+j*27+' '+(455-h).toFixed(2)
    }
    p.path(silhouette+'L1120 450Z',far)
  }
  c.globalAlpha=1
  p.box(0,432,1040,417,p.ramp(432,410,blue,deep))
  for(let i=0;i<392;i++){
    const x=random()*1110-37,y=436+random()*427
    const r=6+random()*53+(y-435)*.12
    const glint=Math.abs(x-sunX)<(y-433)*.64+42&&random()>.25
    p.at(x,y,r,()=>p.path('M-1 0Q-.54-.067-.11-.042T1 0Q.36.022-.32.014Z',
      glint?(night?'#83f9f5b8':'#fff4afbe'):i%4?'#bcf7e847':'#113b5775'))
  }
  const island=index===1?765:251
  p.at(island,444,index===1?.93:1,()=>{
    p.path('M-298 2L-243-18L-208-45L-160-52L-89-83L12-67L69-91L149-60L215-32L247-27L276 4L150 13L-173 17Z',far)
    p.path('M-281-2Q-144-78 39-66T254 2Q193-27 26-12T-281-2Z',leaves)
    const branches=()=>{
      for(let i=0;i<34;i++){
        const x=-205+random()*394,y=-32-Math.sin(Math.PI*(x+205)/394)*34
        const size=11+18*random()
        p.box(x-3,y-20,6,29,'#51483f')
        const bloom=index===1
        p.dot(x,y-20,size,bloom?'#bd5474':night?'#16344e':'#367758')
        p.dot(x-5,y-27,size*.8,bloom?'#f2979d':night?'#286177':'#65a073')
        p.dot(x+6,y-34,size*.51,bloom?'#ffcbab':night?'#34707a':'#aec978')
      }
    }
    branches()
    if(index===0){
      p.path('M-69-45L-43-200H41L70-45Z','#f4d692',navy,4)
      p.path('M4-45L1-203H41L69-45Z','#cd8751')
      p.path('M-65-197L0-251 65-197Z','#ae482e',navy,4)
      p.box(-69,-105,135,11,'#7a442d')
      p.path('M-17-45V-72Q0-97 17-72V-45Z',navy)
      for(let j=0;j<4;j++)p.at(0,-174,1,()=>{
        p.path('M-4 3V-133H16V-48H5V3Z','#fff4c4',navy,3)
        for(let k=0;k<5;k++)p.box(-3,-124+k*16,19,2,'#9f6d4c')
      },j*Math.PI/2+.49)
      p.dot(0,-174,13,red,navy,3)
    }else if(index===1){
      p.path('M-144-35V-112L-74-165L-31-134L0-200L39-142L79-168L148-116V-35Z','#ffe6a6',navy,5)
      p.path('M-42-35V-139L0-201L41-139V-35Z','#fff5cb',navy,4)
      p.path('M-147-111H-42M42-111H148M-42-139H41M0-199V-111M-144-79H148',undefined,'#99524b',5)
      for(let i=-4;i<=4;i++)p.box(i*32-2,-113,4,77,'#915749')
      p.path('M-20-35V-89Q0-128 20-89V-35Z','#8c4146')
      p.dot(0,-139,16,'#ffd07c','#a06342',4)
      for(let i=0;i<37;i++)p.ellipse(random()*507-295,random()*164-227,5,2.65,'#ffe7cd')
    }else if(index===2){
      p.path('M-96-47V-151A96 96 0 0 1 96-151V-47Z','#183957','#092539',5)
      p.path('M-91-153A91 91 0 0 1 91-153Z','#34769b')
      p.path('M-24-154Q-19-246 3-246Q30-243 35-154Z','#102a4a')
      p.at(8,-182,1,()=>{
        p.box(0,-17,162,34,'#ecb563');p.box(0,-8,147,16,'#395c7c')
        p.box(127,-24,26,48,navy);p.box(137,-24,7,48,paper)
      },-.59)
      p.box(-105,-155,210,9,'#dfae6f')
      for(let i=-3;i<=3;i++)p.box(i*26-7,-128,14,43,i%2?'#ffcf7a':'#ffe9ac')
      p.box(-103,-77,206,8,'#956e49')
      p.star(151,-277,18,'#fff7c8')
    }else{
      p.path('M-94-18A119 119 0 1 1 94-18L68-29A87 87 0 1 0-68-29Z','#c88646',navy,4)
      p.path('M-83-24A102 102 0 1 1 83-24',undefined,'#ffcd72',7)
      for(let j=0;j<9;j++)p.at(0,-95,1,()=>p.star(0,-101,10,paper),-1.56+j*.39)
      p.path('M-26-20L-12-95H12L26-20Z',paper,navy,3)
      p.box(-17,-110,34,22,'#ffd96d')
      p.path('M-25-113L0-133 25-113Z',red)
      p.box(-21,-60,42,13,red)
    }
    for(let i=0;i<15;i++){
      const x=random()*500-250
      p.ellipse(x,random()*14+13,20+random()*61,2.1,'#eeebd293')
    }
  })
  for(const [x,y,k] of [[492,103,1],[537,132,.7],[467,162,.58]]){
    p.at(x,y,k,()=>p.path('M-31-9Q-6-8 0 5Q13-11 30-8Q12-6 0 12Q-11-3-31-9Z',night?'#cbe4ed':navy))
  }
  for(let i=0;i<44;i++)p.star(random()*1040,450+random()*402,2.6+random()*10,night?'#98ffef':'#fff5ab')
  p.at(502,656,.994,()=>boat(p,night),-.046)
  for(let i=0;i<9;i++){
    const x=120*i-10
    p.at(x,792+(i%4)*19,.86+random()*.61,()=>p.path('M-123 27Q-62-13-6 8T127-11Q87 26 15 22T-123 27Z',
      night?'#46b9c88a':'#95e0dcbb'))
  }
  c.restore()
}

function boat(p:Paint,night:boolean){
  const foam=night?'#85f9eb':'#f5ffed'
  const outline='#102f47'
  p.ellipse(12,87,338,47,'#103752b8')
  p.path('M-632 29Q-510-4-383 24Q-269 39-174 8L-149 67Q-263 96-369 55Q-419 42-512 51Z',foam)
  p.path('M-241 47Q-361 81-569 57Q-497 87-339 87L-195 69Z',foam)
  p.path('M-277-17L86-25Q242-26 326-68L305-15Q285 39 215 70Q86 108-199 78Q-243 76-263 42Z',red,outline,6)
  p.path('M-267 31Q4 56 293 1L262 39Q126 111-204 80Q-246 78-267 31Z','#133955')
  p.path('M-270 3Q51 27 314-32L305-14Q77 37-269 19Z','#ffd296')
  p.path('M-182-39H92V-176H-148Z',paper,outline,6)
  p.box(-133,-157,207,69,'#a05c35')
  for(let i=0;i<4;i++){
    p.box(-125+i*50,-150,40,56,night?'#ffd47a':'#246374')
    p.path('M'+(-124+i*50)+'-147l37 0-37 32Z',night?'#ffefaa':'#568c96')
  }
  p.box(-162,-75,250,33,'#e4a25c')
  p.path('M-174-172L-140-201H94L134-174Z','#db502f',outline,6)
  p.box(-88,-265,37,60,outline)
  p.box(-93,-272,47,13,red)
  p.box(-88,-251,37,13,'#ecb569')
  p.path('M-75-281Q-106-305-182-298Q-228-309-236-306Q-206-281-155-284T-75-281Z','#fff2d7ab')
  p.box(54,-306,7,106,outline)
  p.dot(57,-301,10,'#ffc460',outline,3)
  p.path('M62-299Q105-309 163-278L146-265L160-242Q99-265 62-251Z','#ca3b2e',outline,3)
  p.path('M83-285L129-278L126-256L80-264Z',paper)
  p.path('M83-285L102-268L129-278',undefined,red,2.5)
  p.box(136,-112,7,67,outline);p.box(233,-105,7,49,outline)
  p.path('M95-116Q198-99 290-133V-63',undefined,outline,6)
  p.dot(133,-68,32,red,outline,4)
  p.dot(133,-68,16,paper)
  p.dot(133,-68,8,outline)
  for(let i=0;i<3;i++)p.dot(184+i*34,-24-i*6,11,'#22526a','#ffca70',4)
  p.path('M-268-24V-89L-177-84L-157-35Z','#c28243',outline,4)
  p.box(-221,-86,10,45,'#ffda87')
  p.at(-202,-82,.95,()=>{
    p.path('M-38-19L-41-64L-17-51Q0-59 17-50L43-69L40-18Q26 11 1 10Q-28 9-38-19Z',paper,outline,4)
    p.path('M-39-23L-40-61L-17-48L-11-15Z','#d8843f')
    p.path('M42-65L38-27L18-32L16-49Z',outline)
    p.path('M-25-23Q-20-30-13-22M13-23Q18-31 25-22M-6-13Q0-4 7-13',undefined,outline,3)
    p.dot(0,-16,3,red)
  })
  p.path('M-277-33L77-39Q227-42 327-78L324-57Q207-25 90-22L-278-17Z','#e4a055',outline,5)
  p.path('M7 108Q178 101 305 40Q363 0 403 16Q355 27 326 56Q299 83 243 90Q107 116 7 108Z',foam)
  for(let i=0;i<12;i++)p.ellipse(300+Math.sin(i*2.61)*58+i*6,18-i*3,9-i*.35,4+i%4,foam)
  p.path('M-331 75Q-169 89-69 104Q-187 96-273 104Z',foam)
}

function cartography(p:Paint,index:number,r:RunRecord){
  const track=tracks[index],chart=new RouteChart(track),c=p.c
  p.box(0,0,232,172,'#d0e2d6')
  c.save();c.beginPath();c.rect(0,0,232,172);c.clip()
  for(let j=0;j<11;j++){
    p.path('M'+(j*23+2)+' 0v172 M0 '+(j*23+2)+'h232',undefined,'#44767542',.66)
  }
  for(const a of [...ports,...reefs]){
    const pt=chart.point(a),edge=chart.point({x:a.x+a.radius,z:a.z})
    const radius=edge.x-pt.x
    p.dot(pt.x,pt.z,radius,'#91b699','#547e6d',.81)
    p.dot(pt.x,pt.z,radius*.64,'#759778')
  }
  p.path('M'+track.line.map(chart.pair).join('L'),undefined,'#fff7d9',4.7)
  let route='',prev
  for(let i=0;i<r.trace.length;i+=3){
    const sample={x:r.trace[i]/16,z:r.trace[i+1]/16}
    const jump=prev&&distance(prev,sample)>r.stride*.021+.31
    route+=(jump||i===0?'M':'L')+chart.pair(sample)
    prev=sample
  }
  p.path(route,undefined,track.ink,2.24)
  for(const g of track.gates){
    const pos=chart.point(g)
    p.dot(pos.x,pos.z,2.26,paper,track.ink,1.45)
  }
  const finish=chart.point(track.line.at(-1)!),start=chart.point(track.start)
  p.at(start.x,start.z,1,()=>p.path('M0-7L5 6 0 3-5 6Z',navy,paper,1.1),-track.yaw)
  p.at(finish.x,finish.z,1,()=>{p.path('M0 2V-13L10-11 0-6Z',red,navy,1.13);p.dot(0,0,2.8,red,paper,1)})
  p.text(218,15,'N',8,english,teal,'center',700)
  p.path('M218 17l3 9-3-2-3 2Z',teal)
  c.restore();c.strokeStyle='#739184';c.lineWidth=.92;c.strokeRect(0,0,232,172)
}

function award(p:Paint,tier:number){
  const ink=['#62958b','#b05e35','#688895','#bb7620'][tier]
  p.path('M-49 18L-68 97-37 83-18 108-8 47L30 99 47 76 78 82 47 10Z',red,navy,3)
  p.path('M-39 38L-50 86M38 37L56 69',undefined,'#fbd484',4)
  let points=''
  for(let i=0;i<72;i++){
    const d=i%2?70:77,a=i*TAU/72
    points+=(i?'L':'M')+(d*Math.cos(a))+' '+(d*Math.sin(a))
  }
  p.path(points+'Z',ink,navy,3)
  p.dot(0,0,61,paper)
  p.dot(0,0,52,ink)
  p.path('M0-42L11-15 40-14 18 6 24 36 0 20-24 36-18 6-40-14-11-15Z',paper)
}

/** A print contains the route, the player's run and its verified track.
 * Saving it never embeds the input file or a copy of the game archive. */
export function raceCard(index:number,r:RunRecord){
  const track=tracks[index]
  if(!track||r.id!==track.id)throw Error('course mismatch')
  const canvas=document.createElement('canvas')
  canvas.width=1800;canvas.height=1125
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx)throw Error('2D canvas unavailable')
  const p=new Paint(ctx)
  const rank=medal(track,r.time)
  p.box(0,0,1800,1125,p.ramp(0,1125,'#fff9e8','#f6e8cc'))
  ctx.save()
  ctx.beginPath();ctx.rect(15,15,1770,1095);ctx.clip()
  for(let i=0;i<28;i++)p.path('M'+(i*94)+' 8l-664 1110',undefined,i%2?teal:red,41)
  ctx.restore()
  p.box(34,34,1732,1057,'#fbf2d9')
  ctx.strokeStyle='#aa9065';ctx.lineWidth=2;ctx.strokeRect(46,46,1708,1033)
  const random=rng(301)
  for(let i=0;i<13000;i++)p.box(44+random()*1708,47+random()*1030,random()*4+.7,random()*2.5+.3,i%2?'#c69f5d13':'#fffdf42e')
  p.path('M68 145H1731M68 1016H1731',undefined,'#a7926979',2)
  p.at(113,94,1.22,()=>{
    p.path('M-29-18H29V19H-29ZM-29-18 0 4 29-18M-29 19-9-4M29 19 9-4',undefined,red,4)
  })
  p.text(171,112,'潮汐邮局',45,face,navy,'left',700)
  p.text(386,110,'T I D E P O S T    /    E X P R E S S',30,english,teal,'left',600)
  p.text(1717,110,'ROUTE    '+num(index+1)+'    /    04',33,digits,track.ink,'right')
  p.at(70,157,1,()=>landscape(p,index))
  ctx.strokeStyle='#334e57';ctx.lineWidth=4;ctx.strokeRect(70,157,1040,846)
  ctx.setLineDash([9,10]);p.path('M1139 163V998',undefined,'#987b54a4',2);ctx.setLineDash([])
  p.text(1172,210,track.english.toUpperCase(),27,english,track.ink,'left',700,380)
  p.text(1169,293,track.name,65,face,navy,'left',700,406)
  p.text(1175,343,metal[rank]+'   ·   '+Math.round(track.length)+' m   /   '+track.gates.length+' 道门',28,body,teal,'left',500,396)
  p.at(1647,245,.91,()=>award(p,rank),.11)
  p.path('M1170 370H1712M1170 557H1712',undefined,'#887d6266',2)
  p.text(1175,419,'我的约赛纪录',28,body,teal,'left',600)
  p.text(1171,521,exactTime(r.time),91,digits,track.ink,'left',400,538)
  p.at(1226,579,1.86,()=>cartography(p,index,r))
  const pairs=[['正中穿门',r.centres+'/'+track.gates.length],['连续正中',r.streak],['碰岸',r.bumps],['回位',r.returns]]
  for(const [i,[label,value]] of pairs.entries()){
    p.text(1228+i*143,938,String(label),24,body,teal,'center',500)
    p.text(1228+i*143,987,String(value),34,digits,navy,'center')
    if(i<3)p.path('M'+(1297+i*143)+' 922v66',undefined,'#887d6266',2)
  }
  p.text(73,1059,'鹭鸶号    ·    快邮挑战',26,face,teal,'left',700)
  p.text(1728,1058,'同一条航线，等你来破纪录。',25,body,track.ink,'right',600)
  return canvas
}

export function printCard(canvas:HTMLCanvasElement){
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(blob);else reject(new Error('card export'))
  },'image/png'))
}
