import {dateText,numeral} from '../ui/dom'
import {strokes} from '../ui/icons'
import {ports,home,type Harbor} from '../content/world'
import {type Save,tier} from '../core/archive'
import {clockText,meters,rng,TAU} from '../core/math'
import type {Print} from './album'

export type Paper='plain'|'ivory'|'airmail'|'cinema'
export type Look='natural'|'rose'|'indigo'|'silver'
export const filters:Record<Look,string>={
  natural:'none',rose:'sepia(.22) saturate(1.13) contrast(1.045) brightness(1.025)',
  indigo:'hue-rotate(13deg) saturate(.83) contrast(1.14)',silver:'grayscale(1) sepia(.08) contrast(1.11)'
}
export type Crop='screen'|'wide'|'square'|'tall'
export const crops:Record<Crop,number>={screen:0,wide:16/9,square:1,tall:3/4}
export const sizes=[1440,2160,3200] as const
const ink='#163d44',red='#b44935',paper='#fbf2de',gold='#c49b5b'
const serif='TideSerif, "Noto Serif SC", STSong, SimSun, serif'
const script='TideBrush, KaiTi, serif'
const mono='TideMono, Consolas, monospace'
type G=CanvasRenderingContext2D
const rgb=(g:G,color:string)=>{g.strokeStyle=g.fillStyle=color}
export function canvas(w:number,h:number){
  const el=document.createElement('canvas')
  el.width=Math.round(w);el.height=Math.round(h)
  return el
}
function words(g:G,txt:string,x:number,y:number,size:number,family=serif,color=ink,align:CanvasTextAlign='left',bold=true){
  g.fillStyle=color;g.font=(bold?'700 ':'400 ')+size+'px '+family;g.textAlign=align;g.textBaseline='middle';g.fillText(txt,x,y)
}
function wrap(g:G,text:string,maxWidth:number) {
  const all:string[]=[]
  let line=''
  for(const char of text){
    if(char==='\n'||g.measureText(line+char).width>maxWidth){all.push(line);line=char==='\n'?'':char}
    else line+=char
  }
  if(line)all.push(line)
  return all
}
function stroke(g:G,x:number,y:number,toX:number,toY:number,col:string,w=1){
  g.strokeStyle=col;g.lineWidth=w
  g.beginPath();g.moveTo(x,y);g.lineTo(toX,toY);g.stroke()
}
export function stamp(g:G,x:number,y:number,rad:number,p:Harbor,angle=-.2,darken=true){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(rad/100,rad/100)
  if(darken)g.globalCompositeOperation='multiply'
  const c=p.ink
  g.globalAlpha=.91;rgb(g,c)
  g.lineJoin='round';g.lineCap='round'
  for(const [r,w] of [[98,4.3],[90,1.9],[70,1.35]]){
    g.beginPath();g.lineWidth=w;g.arc(0,0,r,0,TAU);g.stroke()
  }
  const n=ports.indexOf(p)
  words(g,p.name.split('').join(' '),0,-48,24,serif,c,'center')
  words(g,'TP • '+numeral(n+1),0,53,19,mono,c,'center',false)
  g.save()
  g.scale(2.7,2.7);g.translate(-12,-12);g.lineWidth=1.7;g.stroke(new Path2D(strokes[p.id]));g.restore()
  for(let sign of [-1,1]){stroke(g,sign*45,0,sign*80,0,c,3);stroke(g,sign*60,-7,sign*60,7,c,2)}
  g.restore()
}
function texture(g:G,w:number,h:number,pattern:boolean){
  g.fillStyle=paper;g.fillRect(0,0,w,h)
  const roll=rng(4823)
  for(let i=0;i<.018*w*h;i++){
    g.fillStyle=i%4?'#824d0510':'#ffffff4a'
    g.fillRect(roll()*w,roll()*h,1.6,1)
  }
  if(pattern){
    const stripe=(length:number)=>{
      for(let i=0;i<length+20;i+=32){
        g.fillStyle=i%64===0?'#c65b44':'#3b6873'
        g.beginPath();g.moveTo(i,0);g.lineTo(i+20,0);g.lineTo(i+13,10);g.lineTo(i-7,10);g.closePath();g.fill()
      }
    }
    g.save();stripe(w);g.translate(w,0);g.rotate(Math.PI/2);stripe(h)
    g.translate(h,0);g.rotate(Math.PI/2);stripe(w)
    g.translate(w,0);g.rotate(Math.PI/2);stripe(h);g.restore()
  }
}
export function toBlob(c:HTMLCanvasElement,fmt='image/png',q=.955){
  return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),fmt,q))
}

/** Prepare a silent film sheet exactly once. The moving image is blitted
 * through the central aperture. Keep the ink in the margin so no part of
 * the cancellation mark needs to be drawn over every encoded frame. */
export function motionPaper(w:number,h:number,style:Paper,look:Look,region:string,caption:string,p:Harbor,day:number,date:number){
  const movie=style==='cinema',plain=style==='plain'
  const scale=Math.max(w,h)/1600
  const left=movie||plain?0:Math.round(46*scale)
  const footer=plain?0:Math.round((movie?72:174)*scale)
  const top=movie?footer:left
  const sheet=canvas(w+2*left,h+top+footer+(top+footer)%2)
  const g=sheet.getContext('2d',{alpha:false})
  if(!g)throw Error('Canvas unavailable')
  const W=sheet.width/scale,H=sheet.height/scale
  if(!plain){
    g.save();g.scale(scale,scale)
    const fit=(txt:string,x:number,y:number,size:number,width:number,font:string,color:string,align:CanvasTextAlign='left',bold=true)=>{
      g.font=(bold?'700 ':'400 ')+size+'px '+font;g.textAlign=align;g.textBaseline='middle';g.fillStyle=color
      g.fillText(txt,x,y,Math.max(20,width))
    }
    const place=caption.trim()||region
    const tiny=W<1040
    if(movie){
      g.fillStyle='#0b171c';g.fillRect(0,0,W,H)
      fit('T I D E P O S T',37,37,23,W*.36,mono,paper,'left',false)
      fit(clockText(day)+'   /   '+dateText(date),W-37,37,21,W*.48,mono,paper,'right',false)
      fit(place,W/2,H-37,tiny?22:27,W-72,serif,paper,'center')
    }else{
      texture(g,W,H,style==='airmail')
      fit('T I D E P O S T   /   '+dateText(date)+'   ·   '+clockText(day),49,H-136,18,W-291,mono,'#426368','left',false)
      fit(place,47,H-70,tiny?38:46,W-(tiny?291:363),serif,ink)
      if(!tiny)words(g,'潮 汐 邮 局',W-251,H-69,28,serif,red,'right')
      stamp(g,W-134,H-85,72,p,-.23)
      for(let j=0;j<3;j++){
        g.strokeStyle='#984b33bb';g.lineWidth=1.82;g.beginPath()
        for(let k=0;k<=120;k++){
          const x=W-276+k,y=H-121+j*11+Math.sin(.087*k)*4.5
          k?g.lineTo(x,y):g.moveTo(x,y)
        }
        g.stroke()
      }
    }
    g.restore()
  }
  g.imageSmoothingEnabled=true
  g.imageSmoothingQuality='medium'
  g.filter=filters[look]
  return {sheet,draw(source:HTMLCanvasElement,crop:{x:number;y:number;w:number;h:number}){
    g.drawImage(source,crop.x,crop.y,crop.w,crop.h,left,top,w,h)
  }}
}
async function output(c:HTMLCanvasElement):Promise<Print>{
  const scale=480/Math.max(c.width,c.height)
  const small=canvas(c.width*scale,c.height*scale)
  const thumb=small.getContext('2d')!;thumb.imageSmoothingQuality='high'
  thumb.drawImage(c,0,0,small.width,small.height)
  const [image,tiny]=await Promise.all([toBlob(c),toBlob(small,'image/jpeg',.85)])
  const w=c.width,h=c.height
  c.width=small.width=1
  return {image,thumb:tiny,width:w,height:h}
}

export function develop(image:HTMLCanvasElement,style:Paper,filter:Look,region:string,caption:string,p:Harbor,day:number,date:number){
  const plain=style==='plain',movie=style==='cinema'
  const w=image.width,h=image.height
  const long=Math.max(w,h)
  const scale=long/1600
  const pad=plain||movie?0:Math.round(46*scale)
  const footer=Math.round((plain?0:movie?72:174)*scale)
  const top=movie?footer:pad
  const sheet=canvas(w+pad*2,h+top+footer)
  const g=sheet.getContext('2d',{alpha:false})!
  const W=sheet.width/scale,H=sheet.height/scale
  g.save();g.scale(scale,scale)
  if(movie){g.fillStyle='#0b171c';g.fillRect(0,0,W,H)}
  else if(!plain)texture(g,W,H,style==='airmail')
  g.restore()
  g.save();g.filter=filters[filter];g.drawImage(image,pad,top,w,h);g.restore()
  g.scale(scale,scale)
  if(!plain){
    const tiny=W<1040
    const tracking=(txt:string)=>[...txt].join(' ')
    const place=caption.trim()||region
    if(movie){
      words(g,tracking('TIDEPOST'),37,37,23,mono,paper,'left',false)
      words(g,clockText(day)+'     /     '+dateText(date),W-37,37,21,mono,paper,'right',false)
      words(g,place,W/2,H-37,tiny?22:27,serif,paper,'center')
    }else{
      const lineY=H-136
      words(g,tracking('TIDEPOST')+'   /   '+dateText(date)+'   ·   '+clockText(day),49,lineY+4,18,mono,'#537371','left',false)
      const room=W-320
      let font=tiny?38:46
      g.font='700 '+font+'px '+serif
      while(g.measureText(place).width>room&&font>19){font--;g.font='700 '+font+'px '+serif}
      words(g,place,47,H-70,font,serif,ink)
      if(!tiny)words(g,'潮 汐 邮 局',W-251,H-69,28,serif,red,'right')
      stamp(g,W-134,H-105,79,p,-.23)
      for(let j=0;j<3;j++){
        g.strokeStyle='#984b33bb';g.lineWidth=1.82;g.beginPath()
        for(let k=0;k<=120;k++){
          const x=W-276+k,y=H-121+j*11+Math.sin(.087*k)*4.5
          k?g.lineTo(x,y):g.moveTo(x,y)
        }
        g.stroke()
      }
    }
  }
  return output(sheet)
}
export async function certificate(s:Save,image:HTMLCanvasElement) {
  const c=canvas(2200,1570),g=c.getContext('2d',{alpha:false})!
  texture(g,2200,1570,true)
  g.strokeStyle=gold;g.lineWidth=2;g.strokeRect(44,44,2112,1482)
  g.lineWidth=1;g.strokeRect(54,54,2092,1462)
  const x=98,y=104,w=2004,h=762
  const k=Math.max(w/image.width,h/image.height)
  const ww=w/k,hh=h/k
  g.drawImage(image,(image.width-ww)/2,(image.height-hh)*.45,ww,hh,x,y,w,h)
  const grad=g.createLinearGradient(x,485,x,y+h)
  grad.addColorStop(0,'#021c2b00');grad.addColorStop(1,'#0d2233b9')
  g.fillStyle=grad;g.fillRect(x,y,w,h)
  words(g,'潮汐邮局',160,735,117,script,paper,'left',false)
  words(g,'T I D E P O S T     /     S E V E N   I S L A N D S',2080,802,26,mono,paper,'right',false)
  words(g,'七 岛 邮 路  ·  完 航 纪 念',1100,958,46,serif,ink,'center')
  for(const [idx,p]of ports.entries())stamp(g,263+idx*279,1153,108,p,[.17,-.24,.06,-.26,.13,-.1,.23][idx])
  stroke(g,129,1314,2071,1314,'#a58c61',1.3)
  words(g,'鹭鸶号  ·  '+tier(s),144,1386,38,serif)
  words(g,'航程 '+meters(s.distance)+'     /     漂流物 '+s.relics.length+' 件     /     奇遇 '+s.wonders.length+' 处',1100,1386,28,serif,ink,'center')
  words(g,dateText(Date.now()),2054,1386,34,mono,red,'right',false)
  words(g,'第一次启航    '+dateText(s.started),145,1446,21,serif,'#526d6d')
  words(g,'T I D E   M A I L     •     0 7   /   0 7',2054,1446,20,mono,'#526d6d','right',false)
  return toBlob(c)
}
