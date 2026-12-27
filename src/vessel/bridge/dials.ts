import {
  CanvasTexture, Color, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from 'three'
import { ports, EDGE } from '../../content/world'
import type { Quality } from '../../contracts'
import { strokes } from '../../ui/icons'
import { randomStream, TAU, type V } from '../model'
import { speedAngle } from './motion'

type Pen=CanvasRenderingContext2D
const font='TideRoman,Georgia,serif',zh='TideSerif,SimSun,serif',kai='TideBrush,KaiTi,serif'
const dark='#153836',gold='#b68647',red='#b13a23',milk='#ffebbf'
type Rect=[number,number,number,number]
const source:Record<string,Rect>={
  speed:[8,8,488,488],rose:[512,8,488,488],lever:[1016,8,512,362],
  name:[1021,393,502,173],chart:[8,519,714,481],mail:[747,595,468,304],brass:[1234,597,288,304],
}
export const chartWidth=.327,chartHeight=.213
export function chartUV(x:number,z:number) {
  return [.498+x/(2*EDGE)*.866*chartHeight/chartWidth,.5+z/(2*EDGE)*.866] as const
}
function line(g:Pen,x:number,y:number,endX:number,endY:number,color:string,width=2){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(endX,endY);g.stroke()
}
function word(g:Pen,text:string,x:number,y:number,size:number,c:string,f=font){
  g.font=size+'px '+f;g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,y)
}
function circle(g:Pen,x:number,y:number,r:number,c:string,stroke=0){
  g.beginPath();g.arc(x,y,r,0,TAU)
  if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.stroke()}else{g.fillStyle=c;g.fill()}
}
function icon(g:Pen,id:string,x:number,y:number,size:number,c:string){
  g.save();g.translate(x-size*.5,y-size*.5);g.scale(size/24,size/24)
  g.strokeStyle=c;g.lineWidth=1.5;g.lineCap='round';g.lineJoin='round'
  g.stroke(new Path2D(strokes[id]??strokes.star));g.restore()
}
function age(g:Pen,w:number,h:number,count=2601){
  const rand=randomStream(1284)
  for(let i=0;i<count;i++){
    g.fillStyle=i%2?'rgba(65,37,18,.088)':'rgba(255,240,176,.167)'
    g.fillRect(rand()*w,rand()*h,.46+3.24*rand(),.47+2.07*rand())
  }
}
function cancel(g:Pen,x:number,y:number,r:number){
  g.save();g.translate(x,y);g.rotate(-.271)
  circle(g,0,0,r,red,r*.051);circle(g,0,0,r*.891,red,r*.017)
  word(g,'灯塔港',0,-r*.571,r*.319,red,zh);word(g,'T P  ·  0 7',0,r*.539,r*.213,red)
  icon(g,'home',0,0,r*.621,red)
  for(const s of [-1,1])icon(g,'star',s*.597*r,0,r*.243,red)
  g.restore()
}

function speed(g:Pen,w:number,h:number){
  const c=w*.5
  circle(g,c,c,c-1,'#fff2d4')
  circle(g,c,c,232,'#9d774b',5)
  circle(g,c,c,222,'#b9975c',2)
  for(let i=0;i<=72;i++){
    const a=-speedAngle(i*.5/1.94384),x=Math.sin(a),y=-Math.cos(a)
    const major=i%12===0,medium=i%4===0,r=major?178:medium?193:204
    const color=i>=57?red:dark
    line(g,c+x*r,c+y*r,c+x*214,c+y*214,color,major?7:medium?4.5:2.72)
    if(major)word(g,String(i/2),c+x*148,c+y*148,43,color)
  }
  icon(g,'anchor',c,174,55,'#9b5b34')
  word(g,'航 速',c,331,29,dark,zh)
  word(g,'K N O T S',c,377,24,'#77522b')
  circle(g,c,412,6,red)
  age(g,w,h,892)
}
function compass(g:Pen,w:number,h:number) {
  const c=w*.5
  circle(g,c,c,c-1,'#103938')
  circle(g,c,c,226,'#e4bb73',4)
  circle(g,c,c,181,'#875b2a',2)
  circle(g,c,c,98,'#b8945e',2)
  for(let i=0;i<72;i++){
    const a=i*TAU/72,x=Math.sin(a),y=-Math.cos(a)
    const major=i%9===0,r=major?181:i%3?207:196
    line(g,c+x*r,c+y*r,c+x*219,c+y*219,major?'#ffbd62':milk,major?6:2.8)
    if(!major)continue
    const id=i/9
    g.save();g.translate(c,c);g.rotate(a)
    const ink=id===0?'#ff6941':milk
    word(g,['N','NE','E','SE','S','SW','W','NW'][id],0,-139,id%2?28:53,ink)
    const len=id%2?69:107
    for(const direction of [-1,1]){
      g.fillStyle=direction===1?ink:'#927445'
      g.beginPath();g.moveTo(0,-len);g.lineTo(direction*(id%2?12:18),0);g.lineTo(0,17);g.closePath();g.fill()
    }
    g.restore()
  }
  circle(g,c,c,24,'#b97934');circle(g,c,c,11,milk);age(g,w,h,1371)
}
function chart(g:Pen,w:number,h:number){
  g.fillStyle='#f5deb0';g.fillRect(0,0,w,h)
  g.fillStyle='#c0d4bf';g.fillRect(25,23,w-50,h-46)
  g.strokeStyle='#6a7d6b';g.lineWidth=2.47;g.strokeRect(19,17,w-38,h-34)
  for(let j=0;j<12;j++){
    const x=36+j*58
    line(g,x,22,x,h-22,'#859b86',1.12)
    if(j<8)line(g,25,35+j*58,w-25,35+j*58,'#859b86',1.12)
  }
  for(let j=0;j<20;j++) {
    g.strokeStyle='rgba(36,108,109,.178)';g.lineWidth=1.81;g.beginPath()
    for(let x=26;x<w-26;x+=6)g.lineTo(x,60+17*j+19*Math.sin(x*.018+j*.371)+7*Math.cos(x*.03+j*.981))
    g.stroke()
  }
  const point=(i:number)=>{
    const p=ports[i],[u,v]=chartUV(p.x,p.z);return [u*w,v*h]
  }
  g.setLineDash([8,8])
  for(let i=0;i<7;i++){
    const [x,y]=point(i),[a,b]=point((i+1)%7)
    line(g,x,y,a,b,'#a7432c',3.14)
  }
  g.setLineDash([])
  for(let i=0;i<7;i++){
    const [x,y]=point(i)
    circle(g,x,y,32,'#85bdb3');circle(g,x,y,29,'#ffefbb');circle(g,x,y,22,'#5e8c65')
    icon(g,ports[i].id,x,y,34,milk)
    word(g,ports[i].name,x,y+46,22,dark,zh)
  }
  g.fillStyle='#f9e6bd';g.fillRect(34,35,183,68)
  word(g,'群岛航图',125,63,35,dark,kai)
  word(g,'T I D E P O S T',125,89,14,red)
  g.save();g.translate(w-94,143)
  circle(g,0,0,43,dark,2)
  for(let j=0;j<8;j++){
    g.rotate(Math.PI*.25);line(g,0,0,0,j%2?-58:-32,dark,j%2?5:3)
  }
  g.restore();word(g,'N',w-94,78,23,red)
  cancel(g,108,h-96,61)
  // The creases alternate in direction. Mark only their fine fibres in
  // the print; the raised surfaces below give real parallax at the edges.
  for(const center of [w/3,w*2/3]){
    const fold=g.createLinearGradient(center-28,0,center+41,0)
    fold.addColorStop(0,'rgba(63,31,12,0)')
    fold.addColorStop(.37,'rgba(63,31,12,.12)')
    fold.addColorStop(.43,'rgba(255,250,207,.46)')
    fold.addColorStop(.49,'rgba(63,31,12,.16)')
    fold.addColorStop(1,'rgba(63,31,12,0)')
    g.fillStyle=fold;g.fillRect(center-28,0,69,h)
  }
  const pressure=g.createLinearGradient(0,0,0,h)
  pressure.addColorStop(0,'rgba(63,31,12,.22)')
  pressure.addColorStop(.133,'rgba(63,31,12,0)')
  pressure.addColorStop(.907,'rgba(63,31,12,0)')
  pressure.addColorStop(1,'rgba(63,31,12,.127)')
  g.fillStyle=pressure;g.fillRect(0,0,w,h)
  age(g,w,h,5268)
}
function lever(g:Pen,w:number,h:number){
  g.fillStyle=dark;g.fillRect(0,0,w,h)
  g.strokeStyle='#b68f4e';g.lineWidth=3.5;g.strokeRect(11,11,w-22,h-22)
  for(let i=-6;i<=12;i++){
    const a=i*.071-.212,x=Math.sin(a),y=-Math.cos(a)
    const major=i===-6||i===0||i===7||i===12,c=i===0?'#ffc46c':i===12?'#ff7654':milk
    line(g,w*.5+x*(major?193:206),h*.921+y*(major?193:206),w*.5+x*223,h*.921+y*223,c,major?7:3)
    if(major)word(g,i===-6?'倒':i===0?'停':i===7?'进':'全',w*.5+x*267,h*.921+y*267,36,c,zh)
  }
  age(g,w,h,1725)
}
function plate(g:Pen,w:number,h:number){
  g.fillStyle='#153b35';g.fillRect(0,0,w,h)
  g.strokeStyle=gold;g.lineWidth=5;g.strokeRect(8,8,w-16,h-16)
  for(const x of [51,w-51])icon(g,'star',x,h*.5,28,'#f2bd68')
  word(g,'鹭 鸶 号',w*.5,69,79,milk,kai)
  word(g,'T I D E P O S T    ·    0 7',w*.5,131,24,'#ebc57c')
  age(g,w,h,721)
}
function mail(g:Pen,w:number,h:number){
  g.fillStyle='#fff3cf';g.fillRect(0,0,w,h)
  for(let i=0;i<15;i++){
    const x=i*31+16,c=i%2?red:'#35607b'
    line(g,x-7,18,x+7,6,c,8);line(g,x-7,h-6,x+7,h-18,c,8)
  }
  for(let j=0;j<3;j++)line(g,41,138+j*36,w-87,138+j*36,'#b9946b',2.1)
  icon(g,'letter',89,79,62,dark)
  word(g,'海 邮 班',194,79,35,dark,kai)
  cancel(g,361,95,61)
  age(g,w,h,1427)
}
function paw(g:Pen,w:number,h:number){
  circle(g,w*.5,h*.5,141,'#92311f')
  circle(g,w*.5,h*.5,123,'#f0a562',5)
  circle(g,w*.5,h*.588,46,milk)
  for(let i=0;i<4;i++){
    const a=(i-1.5)*.613
    circle(g,w*.5+Math.sin(a)*81,h*.571-Math.cos(a)*84,18,milk)
  }
}

export class DialSheet {
  readonly map:CanvasTexture
  readonly paper:MeshBasicMaterial
  readonly gauge:MeshBasicMaterial
  private readonly canvas=document.createElement('canvas')
  private readonly ivory=new Color(0xfff6df)
  private readonly warm=new Color(0xffcf87)
  constructor(quality:Quality){
    // Match the render budgets. Source coordinates and all tick angles
    // stay identical, including when the player changes quality at sea.
    const k=quality==='high'?1:quality==='medium'?.75:.5
    this.canvas.width=1536*k;this.canvas.height=1024*k
    const g=this.canvas.getContext('2d')!
    g.scale(k,k)
    const paint={speed,rose:compass,lever,name:plate,chart,mail,brass:paw}
    for(const [name,draw] of Object.entries(paint)){
      const [x,y,w,h]=source[name]
      g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()
      draw(g,w,h);g.restore()
    }
    this.map=new CanvasTexture(this.canvas)
    this.map.name='驾驶台 · 手绘海图与仪表'
    this.map.colorSpace=SRGBColorSpace
    this.map.anisotropy=quality==='low'?2:4
    this.map.minFilter=LinearMipmapLinearFilter;this.map.magFilter=LinearFilter
    this.paper=new MeshBasicMaterial({map:this.map,side:DoubleSide,alphaTest:.594,toneMapped:false})
    this.gauge=this.paper.clone()
  }
  put(parent:Group,id:keyof typeof source,at:V,w:number,h:number,paper=false){
    const [x,y,tw,th]=source[id]
    const folded=id==='chart'
    const geometry=folded?new PlaneGeometry(w,h,18,5):new PlaneGeometry(w,h)
    const uv=geometry.getAttribute('uv')
    const points=geometry.getAttribute('position')
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      if(folded){
        const creases=.0031*Math.max(0,1-11*Math.abs(u-1/3))+.0027*Math.max(0,1-12*Math.abs(u-2/3))
        const turn=.0018*(1-v)**4*(1.03+Math.cos(u*TAU*1.6))
        points.setZ(i,creases+turn)
      }
      uv.setXY(i,(x+.53+u*(tw-1.06))/1536,1-(y+.53+(1-v)*(th-1.06))/1024)
    }
    const mesh=new Mesh(geometry,paper?this.paper:this.gauge)
    mesh.position.set(...at);mesh.name='版面 · '+id
    parent.add(mesh)
    return mesh
  }
  update(night:number,storm:number){
    this.gauge.color.copy(this.ivory).lerp(this.warm,night*.861).multiplyScalar(.901+.109*night)
    this.paper.color.copy(this.ivory).lerp(this.warm,night*.58).multiplyScalar(.757-.43*night-.042*storm)
  }
  dispose(){this.map.dispose();this.canvas.width=this.canvas.height=1}
}
