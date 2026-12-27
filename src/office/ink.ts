import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Euler, Group, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshPhongMaterial, SRGBColorSpace, Vector3,
} from 'three'
import { ports } from '../content/world'
import { strokes } from '../ui/icons'
import { O, randomStream, TAU, type V } from '../vessel/model'
type Brush=CanvasRenderingContext2D
type Rect=[number,number,number,number]
interface Batch{pos:number[];uv:number[];idx:number[]}
const serif='TideSerif,"Noto Serif SC",SimSun,serif'
const brush='TideBrush,KaiTi,STKaiti,serif'
const roman='TideRoman,Georgia,serif'
const red='#b04129',green='#19443e',paper='#fff0c3',gold='#ffe3a4'
function text(g:Brush,word:string,x:number,y:number,size:number,color:string,font=serif) {
  g.font=size+'px '+font
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(word,x,y)
}
function line(g:Brush,x:number,y:number,x1:number,y1:number,stroke:string,width=2){
  g.strokeStyle=stroke;g.lineWidth=width
  g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke()
}
function circle(g:Brush,x:number,y:number,r:number,ink:string,fill=false,w=2) {
  g.beginPath();g.arc(x,y,r,0,TAU);g.lineWidth=w
  if(fill){g.fillStyle=ink;g.fill()}else{g.strokeStyle=ink;g.stroke()}
}
function icon(g:Brush,name:string,x:number,y:number,r:number,color:string){
  const k=r/12
  g.save();g.translate(x-r,y-r);g.scale(k,k);g.lineWidth=1.2
  g.strokeStyle=color;g.lineCap='round';g.lineJoin='round'
  g.stroke(new Path2D(strokes[name]??strokes.star))
  g.restore()
}
function mark(g:Brush,index:number,x:number,y:number,r:number){
  const place=ports[index]
  g.save();g.translate(x,y);g.rotate(-.238+.071*(index%4))
  circle(g,0,0,r,place.ink,false,r*.043)
  circle(g,0,0,r*.916,place.ink,false,r*.019)
  text(g,place.name,0,-.566*r,.321*r,place.ink)
  text(g,'TP  ·  0'+(index+1),0,.59*r,.212*r,place.ink,roman)
  icon(g,place.id,0,0,r*.362,place.ink)
  for(const s of [-1,1])icon(g,'star',s*.656*r,0,.118*r,place.ink)
  g.restore()
}
function flecks(g:Brush,w:number,h:number,n:number) {
  const rand=randomStream(42684+n)
  for(let i=0;i<n;i++) {
    g.fillStyle=i%3?'rgba(117,59,25,.123)':'rgba(255,225,160,.176)'
    g.fillRect(rand()*w,rand()*h,rand()*2.63+.63,rand()*2.19+.58)
  }
}
function border(g:Brush,w:number,h:number,pad:number,c:string,lw=2){
  g.strokeStyle=c;g.lineWidth=lw;g.strokeRect(pad,pad,w-2*pad,h-2*pad)
}

export class Letterpress {
  private readonly canvas=document.createElement('canvas')
  private readonly glyphs=new Map<string,Rect>()
  private readonly labels=new Map<Group,Batch>()
  private readonly texture:CanvasTexture
  private readonly material:MeshPhongMaterial
  private x=4;private y=4;private row=0
  constructor(){
    const size=2048
    this.canvas.width=this.canvas.height=size
    this.artwork()
    this.texture=new CanvasTexture(this.canvas)
    this.texture.name='外婆的邮局 · 印刷与题字'
    this.texture.colorSpace=SRGBColorSpace
    this.texture.anisotropy=4
    this.texture.magFilter=LinearFilter
    this.texture.minFilter=LinearMipmapLinearFilter
    this.material=new MeshPhongMaterial({
      map:this.texture,side:DoubleSide,specular:0x292219,shininess:13,
      emissiveMap:this.texture,emissive:0xffffff,emissiveIntensity:.137,
      alphaTest:.42,polygonOffset:true,polygonOffsetFactor:-.47,polygonOffsetUnits:-.56,
    })
  }
  private add(id:string,w:number,h:number,draw:(g:Brush,w:number,h:number)=>void) {
    if(this.x+w+5>this.canvas.width){this.x=4;this.y+=this.row+8;this.row=0}
    if(this.y+h+5>this.canvas.height)throw Error('Letterpress atlas is full')
    const g=this.canvas.getContext('2d')!
    g.save();g.translate(this.x,this.y);g.beginPath();g.rect(0,0,w,h);g.clip()
    draw(g,w,h);g.restore()
    this.glyphs.set(id,[this.x,this.y,w,h])
    this.x+=w+8;this.row=Math.max(this.row,h)
  }
  private artwork() {
    this.add('clock',376,376,(g,w,h)=>{
      const c=w/2
      circle(g,c,c,c-1,'#f6deb0',true)
      circle(g,c,c,c-8,'#825835',false,4)
      circle(g,c,c,153,'#8c6e44')
      circle(g,c,c,112,'#c59b63',false,1.5)
      for(let i=0;i<60;i++){
        const a=i*TAU/60,dx=Math.sin(a),dy=-Math.cos(a)
        const major=i%5===0,r=major?154:164
        line(g,c+dx*r,c+dy*r,c+dx*172,c+dy*172,green,major?4:2)
        if(major)text(g,String(i===0?12:i/5),c+dx*133,c+dy*133,34,green,roman)
      }
      icon(g,'anchor',c,118,23,'#aa6941')
      text(g,'灯 塔 港',c,237,19,'#835336')
      text(g,'TIDEPOST',c,262,13,'#835336',roman)
      flecks(g,w,h,917)
    })
    this.add('ledger',457,553,(g,w,h)=>{
      g.fillStyle='#164f47';g.fillRect(0,0,w,h)
      border(g,w,h,17,'#d8b16d',3.2);border(g,w,h,26,'#b49554',1.4)
      for(const x of [43,w-43])for(const y of [43,h-43])icon(g,'star',x,y,11,gold)
      text(g,'T I D E P O S T',w*.5,87,24,'#ebc789',roman)
      line(g,149,114,w-149,114,'#efcc89',1.7)
      text(g,'海上邮册',w*.5,194,83,gold,brush)
      circle(g,w*.5,335,65,gold);circle(g,w*.5,335,72,'#bc9e65',false,1.6)
      icon(g,'open',w*.5,338,38,gold)
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const r=w*.5+s*(80+j*3)
        line(g,r,316+j*15,r+s*(69-14*j),314+j*15,gold,5.7)
      }
      text(g,'灯 塔 港  ·  海 邮 班',w*.5,459,25,'#ebc789')
      text(g,'S E V E N   I S L A N D S',w*.5,494,15,'#dcb878',roman)
      flecks(g,w,h,2925)
    })
    this.add('card',619,364,(g,w,h)=>{
      g.fillStyle='#ffefc8';g.fillRect(0,0,w,h)
      for(let j=0;j<19;j++){
        const x=11+j*33.3
        line(g,x-6,18,x+7,7,j%2?red:'#346b86',7)
        line(g,x-6,h-7,x+7,h-18,j%2?red:'#346b86',7)
      }
      for(let i=0;i<6;i++) {
        g.strokeStyle=red;g.lineWidth=2.1;g.strokeRect(32+34*i,42,25,32)
      }
      text(g,'明 信 片',335,58,27,red)
      text(g,'P O S T   C A R D',335,85,14,red,roman)
      g.strokeStyle=red;g.lineWidth=3.13;g.setLineDash([3.5,3.5]);g.strokeRect(496,32,91,106);g.setLineDash([])
      icon(g,'home',541,77,33,red);text(g,'灯塔港',541,119,15,red)
      text(g,'给未来的我',239,185,67,green,brush)
      for(let j=0;j<3;j++)line(g,72,223+j*44,w-62,223+j*44,'#b1835d',1.64)
      mark(g,6,461,109,49);flecks(g,w,h,2182)
    })
    this.add('harbour',497,156,(g,w,h)=>{
      g.fillStyle='#1b4842';g.fillRect(0,0,w,h)
      border(g,w,h,8,'#d7ac63',3.2)
      text(g,'灯 塔 港',w*.5,68,71,gold,brush)
      text(g,'L I G H T H O U S E    P O S T',w*.5,122,18,gold,roman)
      for(const x of [52,w-52])icon(g,'star',x,79,14,gold)
      flecks(g,w,h,1347)
    })
    this.add('dial',508,123,(g,w,h)=>{
      g.fillStyle='#eab061';g.fillRect(0,0,w,h)
      border(g,w,h,6,'#774f24',3.1)
      for(let j=0;j<41;j++) {
        const x=18+j*11.78
        line(g,x,74,x,j%5===0?43:57,'#382921',j%5===0?3:1.7)
        if(j%5===0)text(g,String(88+j/2),x+(j===0?8:j===40?-13:0),28,18,'#402e24',roman)
      }
      line(g,16,78,490,78,'#704220',2)
      text(g,'M W    ·    T I D E P O S T    ·    F M',w*.5,99,17,green,roman)
      flecks(g,w,h,418)
    })
    this.add('bag',384,119,(g,w,h)=>{
      g.fillStyle='#ecd3a1';g.fillRect(0,0,w,h);border(g,w,h,6,'#846034',2.5)
      icon(g,'letter',50,58,32,green)
      text(g,'海 邮  ·  0 7',228,61,43,green)
      flecks(g,w,h,530)
    })
    for(let i=0;i<ports.length;i++) {
      this.add('post'+i,188,188,(g,w,h)=>{
        circle(g,w*.5,h*.5,89,'#ffedbd',true)
        mark(g,i,w*.5,h*.5,87)
        flecks(g,w,h,91)
      })
    }
    for(let i=0;i<ports.length;i++)this.add('port'+i,225,61,(g,w,h)=>{
      g.fillStyle='#f9dfa6';g.fillRect(0,0,w,h)
      text(g,'0'+(i+1),26,31,28,'#99522c',roman)
      text(g,ports[i].name,132,31,37,green)
      flecks(g,w,h,128)
    })
    for(let i=0;i<4;i++)this.add('snapshot'+i,249,262,(g,w,h)=>{
      g.fillStyle='#fff4d9';g.fillRect(0,0,w,h)
      g.save();g.beginPath();g.rect(13,13,w-26,h-61);g.clip()
      const sky=g.createLinearGradient(0,14,0,145)
      sky.addColorStop(0,['#71adc1','#5d658a','#68afaa','#58488e'][i]);sky.addColorStop(1,['#ffe2ab','#f6a48a','#ffcc9e','#86b7d8'][i])
      g.fillStyle=sky;g.fillRect(0,0,w,146)
      circle(g,158,72,27,'#ffedb4',true)
      g.fillStyle='#35747a';g.fillRect(0,143,w,81)
      for(let j=0;j<4;j++) {
        g.fillStyle=j%2?'#355d63':'#568488';g.beginPath();g.moveTo(0,159)
        for(let x=0;x<260;x+=3)g.lineTo(x,119+j*8+17*Math.cos(x*.035+j*.91)+6*Math.sin(x*.093))
        g.lineTo(260,163);g.closePath();g.fill()
      }
      for(let j=0;j<7;j++)line(g,156-j*3,165+6*j,182-j*1.31,165+6*j,'#ecc68b',2)
      g.fillStyle='#244d53';g.beginPath();g.ellipse(59,189,82,35,-.214,0,TAU);g.fill()
      for(let k=0;k<5;k++){g.fillStyle=k%2?red:paper;g.fillRect(65+k*1.3,157-k*18,32-k*2.6,19)}
      g.fillStyle=red;g.fillRect(59,78,43,8);g.fillRect(61,57,38,9)
      g.fillStyle=gold;g.fillRect(67,66,26,12)
      g.restore();text(g,ports[[6,2,0,4][i]].name,w*.51,235,27,green,brush)
      flecks(g,w,h,1247)
    })
    this.add('wallprint',354,421,(g,w,h)=>{
      g.fillStyle='#f2deaf';g.fillRect(0,0,w,h)
      border(g,w,h,9,'#79593b',2.2)
      text(g,'群 岛 潮 汐 表',w*.5,39,29,green)
      line(g,19,66,w-19,66,red,2.5)
      for(let i=0;i<11;i++)line(g,23,102+26*i,w-23,102+26*i,'#9c9063',1.31)
      for(let i=0;i<13;i++)line(g,27+25*i,89,27+25*i,365,'#9c9063',.82)
      for(let j=0;j<2;j++){
        g.beginPath()
        for(let i=0;i<310;i++)g.lineTo(23+i,223+82*Math.sin(i*.051+j*1.68)+39*Math.sin(i*.026))
        g.lineWidth=4;g.strokeStyle=j?red:'#326779';g.stroke()
      }
      text(g,'T I D A L   T A B L E',w*.5,388,17,green,roman)
      flecks(g,w,h,1277)
    })
  }
  addTo(root:Group,id:string,at:V,w:number,h:number,rotation:V=O) {
    const rect=this.glyphs.get(id)
    if(!rect)throw Error('Unknown printed object '+id)
    const [x,y,cw,ch]=rect
    const batch=this.labels.get(root)??{pos:[],uv:[],idx:[]}
    this.labels.set(root,batch)
    const offset=batch.pos.length/3
    const rot=new Euler(...rotation,'YXZ')
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const p=new Vector3((u-.5)*w,(v-.5)*h,0).applyEuler(rot)
      batch.pos.push(at[0]+p.x,at[1]+p.y,at[2]+p.z)
      batch.uv.push((x+.5+(cw-1)*u)/2048,1-(y+.5+(ch-1)*(1-v))/2048)
    }
    batch.idx.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
  }
  flush(){
    for(const [root,batch] of this.labels) {
      const g=new BufferGeometry()
      g.setAttribute('position',new BufferAttribute(new Float32Array(batch.pos),3))
      g.setAttribute('uv',new BufferAttribute(new Float32Array(batch.uv),2))
      g.setIndex(batch.idx);g.computeVertexNormals();g.computeBoundingSphere()
      const paint=new Mesh(g,this.material)
      paint.name='铜版印刷'
      paint.receiveShadow=true
      root.add(paint)
    }
    this.labels.clear()
  }
  dispose(){this.texture.dispose();this.canvas.width=1;this.canvas.height=1;this.labels.clear()}
}
