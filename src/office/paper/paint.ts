import {
  CanvasTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter,
  MeshPhongMaterial, SRGBColorSpace,
} from 'three'
import { ports } from '../../content/world'
import { strokes } from '../../ui/icons'
import { randomStream, TAU } from '../../vessel/model'
import type { Beat } from './types'

type Pen=CanvasRenderingContext2D
const song='TideSerif,"Noto Serif SC",SimSun,serif'
const script='TideBrush,KaiTi,STKaiti,serif'
const roman='TideRoman,Georgia,serif'
const green='#224943',gold='#a57c42',cream='#fff0c9'
function label(g:Pen,text:string,x:number,y:number,size:number,c:string,font=song) {
  g.fillStyle=c;g.font=size+'px '+font;g.textAlign='center';g.textBaseline='middle'
  g.fillText(text,x,y)
}
function line(g:Pen,x:number,y:number,u:number,v:number,c:string,width=2){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=c;g.stroke()
}
function circle(g:Pen,x:number,y:number,r:number,c:string,width=0) {
  g.beginPath();g.arc(x,y,r,0,TAU)
  if(width){g.strokeStyle=c;g.lineWidth=width;g.stroke()}
  else{g.fillStyle=c;g.fill()}
}
function icon(g:Pen,name:string,x:number,y:number,r:number,c:string,width=1.27){
  g.save();g.translate(x-r,y-r);g.scale(r/12,r/12);g.lineJoin='round';g.lineCap='round'
  g.strokeStyle=c;g.lineWidth=width;g.stroke(new Path2D(strokes[name]??strokes.star));g.restore()
}
function pulp(g:Pen,w:number,h:number,off:number){
  const rng=randomStream(off)
  const c=g.createRadialGradient(w*.43,h*.359,0,w*.48,h*.474,Math.hypot(w,h)*.53)
  c.addColorStop(0,'#fff6dc');c.addColorStop(.81,'#f9ebc9');c.addColorStop(1,'#e5c494')
  g.fillStyle=c;g.fillRect(0,0,w,h)
  for(let i=0;i<w*h*.018;i++){
    const x=rng()*w,y=rng()*h
    g.fillStyle=i%5?'rgba(114,73,39,.064)':'rgba(255,255,244,.212)'
    g.fillRect(x,y,.37+rng()*3.04,.547+rng()*2.24)
  }
  for(let i=0;i<w*h*.000831;i++){
    const x=rng()*w,y=rng()*h
    line(g,x,y,x+rng()*8-4,y+rng()*6-3,'rgba(156,96,53,.118)',.931)
  }
}
function waves(g:Pen,x:number,y:number,w:number,r:number,c:string,lw=1.26) {
  g.beginPath()
  for(let j=0;j<=w;j+=2)g.lineTo(x+j,y+r*Math.sin(j*.041)+.344*r*Math.sin(.084*j+.627))
  g.strokeStyle=c;g.lineWidth=lw;g.stroke()
}
function seal(g:Pen,x:number,y:number,r:number,stamp:number,c:string) {
  const port=ports[stamp]
  circle(g,x,y,r,c,r*.044);circle(g,x,y,r*.911,c,r*.016)
  label(g,port.name,x,y-r*.581,r*.297,c)
  label(g,'T P  ·  0'+(stamp+1),x,y+r*.594,r*.206,c,roman)
  icon(g,port.id,x,y,r*.359,c,1.17)
  for(const s of [-1,1])icon(g,'star',x+s*r*.657,y,r*.11,c,1.31)
}
function letter(g:Pen,w:number,h:number,beat:Beat) {
  pulp(g,w,h,7931)
  const cx=w*.5,c=beat.tint.ink
  g.lineWidth=1.71;g.strokeStyle='#c8a679';g.strokeRect(31,31,w-62,h-62)
  g.save();g.translate(cx,h*.537);g.rotate(-.176);g.globalAlpha=.107
  seal(g,0,0,211,beat.stamp,c);g.restore()
  icon(g,'open',cx,101,41,c,1.12)
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=cx+s*(54+i*3),y=92+i*10
    line(g,x,y,x+s*(64-13*i),y,c,3)
  }
  label(g,'海 上 来 信',cx,197,72,c,script)
  label(g,'T I D E P O S T    ·    L E T T E R    B Y    S E A',cx,258,20,green,roman)
  for(let i=0;i<13;i++){
    const y=348+i*63
    line(g,88,y,w-88,y,'rgba(45,97,104,.38)',1.91)
    circle(g,74,y,2.45,'rgba(93,128,126,.63)')
  }
  for(const x of [71,w-71])for(const y of [79,h-79])icon(g,'star',x,y,18,gold,1.23)
  for(let i=0;i<4;i++)waves(g,78,h-157+i*13,w-156,7,'rgba(164,115,69,.56)',2.1)
  const cx2=w*.5
  label(g,'潮 汐 邮 局    ·    灯 塔 港',cx2,h-69,27,c)
  g.save();g.translate(w-112,h-227);g.rotate(.317)
  for(const s of [-1,1]){
    g.globalAlpha=.277
    const xx=s*31,yy=s*27
    circle(g,xx,yy,15,c)
    for(let i=0;i<4;i++){
      const a=(i-1.5)*.591
      circle(g,xx+26*Math.sin(a),yy-24*Math.cos(a),6.7,c)
    }
  }
  g.restore()
}
function envelope(g:Pen,w:number,h:number,b:Beat) {
  pulp(g,w,h,10436)
  const c=b.tint.ink
  for(let j=0;j<21;j++){
    const x=19+j*(w-38)/20
    for(const y of [20,h-20])line(g,x-12,y+9,x+12,y-9,j%2?c:'#29667a',10)
  }
  for(let j=0;j<11;j++){
    const y=55+j*(h-110)/10
    for(const x of [16,w-16])line(g,x-7,y-11,x+7,y+11,j%2?c:'#29667a',10)
  }
  g.lineWidth=1.77;g.strokeStyle='#c6a579';g.strokeRect(35,40,w-70,h-80)
  g.save();g.globalAlpha=.83;icon(g,'anchor',w*.5,h*.739,24,c,1.19);g.restore()
  for(const s of [-1,1]) {
    const x=w*.5+s*41
    for(let i=0;i<3;i++)waves(g,s<0?x-133:x,h*.724+i*9,133,3,c,1.57)
    icon(g,'star',x+s*159,h*.738,9,c,1.42)
  }
  label(g,'灯 塔 港    ·    潮 汐 邮 局',w*.5,h*.839,22,c)
  label(g,'S E V E N   I S L A N D S    ·    T I D E P O S T',w*.5,h*.887,13,green,roman)
}
function lining(g:Pen,w:number,h:number,b:Beat){
  const grad=g.createLinearGradient(0,0,w,h)
  grad.addColorStop(0,b.tint.bright);grad.addColorStop(.88,b.tint.ink)
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  g.save();g.globalAlpha=.24
  for(let i=-1;i<9;i++){
    for(let j=-1;j<10;j++) {
      const cx=(j+(i%2)*.5)*63,cy=53*i
      for(const r of [22,26,30]) {
        g.beginPath();g.arc(cx,cy,r,Math.PI,TAU)
        g.lineWidth=1.21;g.strokeStyle=cream;g.stroke()
      }
      icon(g,'star',cx,cy-9,7.1,cream)
    }
  }
  g.restore()
}
function stamp(g:Pen,w:number,h:number,b:Beat){
  const p=ports[b.stamp],c=p.ink
  const rng=randomStream(3219+b.stamp)
  pulp(g,w,h,24568)
  g.fillStyle=c;g.fillRect(22,22,w-44,h-44)
  g.strokeStyle='#ffeac6';g.lineWidth=1.87;g.strokeRect(27,27,w-54,h-54)
  g.save();g.beginPath();g.rect(33,33,w-66,h-129);g.clip()
  const sky=g.createLinearGradient(0,33,0,h*.719)
  sky.addColorStop(0,c);sky.addColorStop(.923,p.light)
  g.fillStyle=sky;g.fillRect(32,32,w-64,h-121)
  circle(g,w*.5,163,109,cream)
  for(let j=0;j<18;j++){
    const x=rng()*w
    line(g,x,45+j*9.7,x+23+rng()*97,45+j*9.7,'rgba(255,236,198,.357)',1.77)
  }
  for(let j=0;j<3;j++){
    g.fillStyle=['#798684','#406163','#244b50'][j]
    g.beginPath();g.moveTo(0,h)
    for(let i=0;i<w;i+=3){
      const y=185+31*j+23*Math.sin(.026*i+1.031*j)+15*Math.cos(.061*i+1.871*j)
      g.lineTo(i,y)
    }
    g.lineTo(w,h);g.closePath();g.fill()
  }
  icon(g,p.id,w*.5,134,55,c,1.733)
  for(let i=0;i<5;i++)waves(g,36,258+i*11,w-72,6,'rgba(255,242,213,.69)',1.62)
  g.restore()
  label(g,p.name,w*.5,h-72,30,cream)
  label(g,'T I D E P O S T     ·     0'+(b.stamp+1),w*.5,h-44,13,cream,roman)
  for(const x of [60,w-60])icon(g,'star',x,h-66,11,cream)
  g.save();g.globalAlpha=.121
  for(let j=0;j<513;j++){
    g.fillStyle=j%2===0?'#fdf8ef':'#843d22';g.fillRect(29+rng()*(w-59),27+rng()*(h-56),1.86,3.14)
  }
  g.restore()
}
function cancellation(g:Pen,w:number,h:number,b:Beat) {
  const c='#703427'
  g.save();g.translate(149,h*.5);g.rotate(-.163)
  seal(g,0,0,126,b.stamp,c)
  for(let i=0;i<4;i++)waves(g,136,-43+27*i,w-292,9,c,5.87)
  g.restore()
  const rng=randomStream(913)
  g.globalCompositeOperation='destination-out'
  for(let i=0;i<1638;i++){
    g.fillStyle='rgba(1,1,1,.863)'
    g.fillRect(rng()*w,rng()*h,1+3*rng(),1+2*rng())
  }
  g.globalCompositeOperation='source-over'
}

interface Fabric{
  canvas:HTMLCanvasElement
  ctx:Pen
  texture:CanvasTexture
  material:MeshPhongMaterial
  paint:(g:Pen,w:number,h:number,b:Beat)=>void
}
export class Papeterie {
  private readonly fabrics:Fabric[]=[]
  private previous=-1
  private ink:HTMLCanvasElement|null=null
  private unmarked:HTMLCanvasElement|null=null
  private inkDirty=false
  readonly letter=this.make('信笺 · 空白笺线',960,1344,letter)
  readonly envelope=this.make('信封 · 海邮双色边',1024,584,envelope)
  readonly lining=this.make('信封 · 青海波内衬',512,412,lining)
  readonly stamp=this.make('邮票 · 岛屿版画',352,384,stamp)
  readonly cancel=this.make('盖销 · 圆戳',596,288,cancellation,true)
  readonly plain=this.make('纸背 · 棉浆纸',384,384,(g,w,h)=>pulp(g,w,h,961))
  private make(name:string,w:number,h:number,paint:Fabric['paint'],alpha=false){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d')!
    const texture=new CanvasTexture(canvas)
    texture.name=name;texture.colorSpace=SRGBColorSpace
    texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter
    texture.anisotropy=4
    const material=new MeshPhongMaterial({map:texture,side:alpha?DoubleSide:FrontSide,shininess:14,
      specular:0x211811,transparent:alpha,opacity:alpha?.847:1,depthWrite:!alpha,
      alphaTest:alpha?.026:0,forceSinglePass:true})
    material.name=name
    this.fabrics.push({canvas,ctx,texture,material,paint})
    return material
  }
  private copy(source:HTMLCanvasElement,target:HTMLCanvasElement|null){
    const to=target??document.createElement('canvas')
    if(!target){to.width=960;to.height=1344}
    const g=to.getContext('2d')!
    g.save()
    g.globalCompositeOperation='copy'
    g.drawImage(source,0,0,to.width,to.height)
    g.restore()
    return to
  }
  /** The caller may reuse or clear the same canvas immediately. Take a
   * local bitmap copy and coalesce multiple edits before the next draw. */
  setInk(source:HTMLCanvasElement|null){
    if(source&&source.width>0&&source.height>0)this.ink=this.copy(source,this.ink)
    else {
      if(!this.ink)return
      this.ink.width=this.ink.height=0
      this.ink=null
    }
    this.inkDirty=true
  }
  update(b:Beat){
    const id=b.stamp+8*b.hue
    const changed=id!==this.previous
    if(!changed&&!this.inkDirty)return
    for(const data of this.fabrics){
      if(data.material===this.plain&&this.previous>=0)continue
      const writing=data.material===this.letter
      if(!writing&&!changed)continue
      const {ctx,canvas,paint}=data,w=canvas.width,h=canvas.height
      if(changed){
        ctx.clearRect(0,0,w,h)
        ctx.save();paint(ctx,w,h,b);ctx.restore()
      }
      if(writing&&this.ink){
        if(changed||!this.unmarked)this.unmarked=this.copy(canvas,this.unmarked)
        else this.copy(this.unmarked,canvas)
        ctx.drawImage(this.ink,0,0)
      }else if(writing&&this.unmarked){
        if(!changed)this.copy(this.unmarked,canvas)
        this.unmarked.width=this.unmarked.height=0
        this.unmarked=null
      }
      data.texture.needsUpdate=true
    }
    this.previous=id
    this.inkDirty=false
  }
  dispose(){
    if(this.ink)this.ink.width=this.ink.height=0
    if(this.unmarked)this.unmarked.width=this.unmarked.height=0
    this.ink=this.unmarked=null
    // Studio.release owns all mesh materials, including the printed ones.
    for(const f of this.fabrics){
      f.texture.dispose();f.canvas.width=f.canvas.height=1
    }
    this.fabrics.length=0
  }
}
