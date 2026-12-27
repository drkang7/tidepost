import {canvas,stamp,toBlob} from '../gallery/press'
import {type Letter,islandView,climates,address} from './letter'
import type {Stage} from '../view/stage'
import {ports} from '../content/world'
import type {Settings} from '../core/archive'
import {colors} from '../office/paper/types'
import {rng} from '../core/math'

const copy='"Microsoft YaHei","Noto Sans SC",sans-serif'
const pen='"KaiTi","STKaiti","Kaiti SC",TideSerif,"Noto Serif SC",SimSun,serif'
type Pen=CanvasRenderingContext2D
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'grapheme'}):null
export function lines(g:Pen,words:string,width:number){
  const rows:string[]=[]
  const marks='，。、；：？！）》】”’…—,!.?:;)]'
  const opening='（《【“‘(['
  for(const block of words.split('\n')){
    let row=''
    const clusters=segmenter?Array.from(segmenter.segment(block),p=>p.segment):Array.from(block)
    for(const c of clusters){
      if(row&&g.measureText(row+c).width>width){
        if(marks.includes(c)&&g.measureText(row+c).width<width*1.06){rows.push(row+c);row='';continue}
        if(opening.includes(row.slice(-1))&&row.length>1){
          rows.push(row.slice(0,-1));row=row.slice(-1)
        }else{rows.push(row);row=''}
      }
      row+=c
    }
    if(row||!block)rows.push(row)
  }
  return rows
}

function ephemera(g:Pen,w:number,h:number){
  const tint=g.createLinearGradient(0,0,w*.4,h)
  tint.addColorStop(0,'#fff2d1');tint.addColorStop(.7,'#fff7e3');tint.addColorStop(1,'#f5e5bd')
  g.fillStyle=tint;g.fillRect(0,0,w,h)
  const random=rng(10909)
  for(let i=0;i<w*h*.017;i++){
    g.fillStyle=i%2?'#b4774023':'#fffcda8c'
    g.fillRect(random()*w,random()*h,1.5*random()+.2,1.6*random()+.3)
  }
  for(const y of [32,h-50]){
    g.save()
    g.beginPath();g.rect(33,y,w-66,18);g.clip()
    for(let i=-1;i<w/96+1;i++){
      g.fillStyle=i%2?'#357280':'#c0523d'
      const x=i*96
      g.beginPath();g.moveTo(x,y+18);g.lineTo(x+15,y);g.lineTo(x+75,y);g.lineTo(x+60,y+18);g.closePath();g.fill()
    }
    g.restore()
  }
  g.strokeStyle='#9e713b7a';g.lineWidth=1.8
  g.strokeRect(33,63,w-66,h-126)
}

export async function letterPNG(stage:Stage,s:Settings,d:Letter){
  const width=1560,head=669
  const region=ports[d.port],climate=climates[d.sky],ink=colors[d.hue].ink
  const photo=canvas(width-156,head)
  const tmp=photo.getContext('2d')!
  try{
    stage.resolution(photo.width,head)
    stage.cut()
    stage.draw(0,{game:null,settings:s,shot:islandView(d,photo.width/head,1.96,true)})
    tmp.drawImage(stage.canvas,0,0,photo.width,head)
  }finally{stage.resolution();stage.cut()}
  let size=47
  let rows:string[]=[]
  do{
    tmp.font=`${size}px ${pen}`
    rows=lines(tmp,d.words,width-306)
    if(rows.length*size*1.73<2550)break
    size-=1
  }while(size>=26)
  const rowHeight=Math.ceil(size*1.74)
  const height=Math.min(4052,Math.max(1960,1457+rows.length*rowHeight))
  const page=canvas(width,height),g=page.getContext('2d')!
  ephemera(g,width,height)
  const label=(x:number,y:number,f:string,msg:string,color:string,align:CanvasTextAlign='left',max=width-254)=>{
    g.fillStyle=color;g.textAlign=align;g.font=f;g.textBaseline='middle'
    g.fillText(msg,x,y,max)
  }
  g.drawImage(photo,78,106)
  g.strokeStyle='#7a7151';g.lineWidth=2;g.strokeRect(78,106,photo.width,head)
  label(91,835,'500 38px TideRoman','T I D E P O S T     /     '+region.en,ink)
  label(width-91,835,'700 32px TideSerif',region.name+'  ·  '+climate.name+'    '+String(d.port+1).padStart(2,'0')+'   /   07',ink,'right')
  g.fillStyle='#8764459c';g.fillRect(85,884,width-170,2)
  label(131,1009,'400 59px '+pen,'致  '+d.to,ink,'left',width-318)
  let y=1140
  for(const row of rows){
    g.fillStyle='#b792633f';g.fillRect(132,y+size*.686,width-264,1.75)
    label(138,y,size+'px '+pen,row,'#283f44','left',width-276)
    y+=rowHeight
  }
  stamp(g,259,height-248,117,region,-.196)
  label(width-138,height-262,'400 53px '+pen,d.from,ink,'right',width-574)
  label(width-140,height-159,'400 24px TideMono','SEA MAIL    /    M.S. LU SI    ·    07',ink,'right')
  return toBlob(page)
}

/** Ink is transferred as a transparent image to the 3D paper. Long
 * paragraphs continue on the reading panel and on the full-size print. */
export function paintInk(surface:HTMLCanvasElement,d:Letter) {
  const g=surface.getContext('2d')!
  g.clearRect(0,0,960,1344)
  if(!d.words&&!d.to&&!d.from)return null
  g.save()
  const color=colors[d.hue].ink
  g.textBaseline='alphabetic';g.fillStyle=color;g.textAlign='left'
  g.font='43px '+pen
  g.fillText(address(d.to,'小船长')+'：',95,338,748)
  let size=43
  let body:string[]=[]
  for(;size>=29;size-=2){
    g.font=size+'px '+pen
    body=lines(g,d.words,739)
    if(body.length<=11)break
  }
  g.fillStyle='#223c48'
  for(let i=0;i<Math.min(11,body.length);i++){
    const tail=body.length>11&&i===10
    g.fillText(tail?body[i]+'……':body[i],95,401+i*63,761)
  }
  g.fillStyle=color;g.textAlign='right';g.font='41px '+pen
  g.fillText(address(d.from,'海的另一边'),796,1094,693)
  g.restore()
  return surface
}
