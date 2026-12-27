import {clamp} from '../core/math'
import {chartStars,edgeIndex,edgesUsed,type Mechanism} from './logic'

type XY={x:number;y:number}
type Finger={pointer:number;mode:'stars'|'ring'|'dial'|'wind';slot:number;old:XY;start:XY;center:XY;degrees:number;value:number;hit:number;moved:boolean}
const pos=(e:PointerEvent)=>({x:e.clientX,y:e.clientY})
const midpoint=(r:DOMRect)=>({x:r.x+r.width*.5,y:r.y+r.height*.5})
const angle=(o:XY,p:XY)=>Math.atan2(p.y-o.y,p.x-o.x)
const gap=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y)
const delta=(rad:number)=>Math.atan2(Math.sin(rad),Math.cos(rad))

export function tappedRing(r:number){
  if(r<31||r>129)return -1
  return r>=93.5?0:r>=62.5?1:2
}
/** Hit every star crossed between pointer samples, including touch events
 * coalesced by the browser when a vast wave scene is rendering underneath. */
export function crossStars(a:XY,b:XY,radius:number){
  const dx=b.x-a.x,dy=b.y-a.y
  const list:{i:number;t:number}[]=[]
  for(const [i,[x,y]] of chartStars.entries()){
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1))
    const d=Math.hypot(a.x+t*dx-x,a.y+t*dy-y)
    if(d<radius)list.push({i,t})
  }
  return list.sort((u,v)=>u.t-v.t).map(k=>k.i)
}
function keyboard(holder:HTMLElement,e:KeyboardEvent){
  const active=e.target instanceof Element?e.target.closest<HTMLButtonElement>('.move'):null
  if(!active)return
  const axes:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
  const arrow=axes[e.code]
  if(!arrow)return
  e.preventDefault()
  const [ux,uy]=arrow
  const p=midpoint(active.getBoundingClientRect())
  let weight=Infinity,goal=active
  for(const b of holder.querySelectorAll<HTMLButtonElement>('.move:enabled')){
    if(b===active)continue
    const v=midpoint(b.getBoundingClientRect())
    const x=v.x-p.x,y=v.y-p.y
    const forward=x*ux+y*uy,lateral=Math.abs(y*ux-x*uy)
    if(forward<1)continue
    const w=forward+lateral*2.89
    if(w<weight){weight=w;goal=b}
  }
  goal.focus({preventScroll:true})
}
/** The housing survives a move. Capture here while the mechanical parts
 * are replaced, keeping real click, keyboard and drag on a single FSM. */
export function tactile(holder:HTMLElement,m:Mechanism,send:(id:string)=>void){
  let finger:Finger|null=null
  let suppress=-Infinity
  const fire=(n:number)=>{if(!m.done)send('part-'+n)}
  const locate=(p:XY)=>{
    const r=holder.getBoundingClientRect()
    return {x:(p.x-r.left)*520/r.width,y:(p.y-r.top)*288/r.height}
  }
  const setTrace=(p:XY|null)=>{
    const path=holder.querySelector<SVGPathElement>('.loose-thread')
    const top=m.board.at(-1)
    if(!path)return
    if(!p||top===undefined||m.done){path.setAttribute('d','');return}
    const [x,y]=chartStars[top]
    path.setAttribute('d',`M${x} ${y}L${p.x} ${p.y}`)
  }
  const through=(id:number,drag:boolean)=>{
    if(m.done||!finger||finger.hit===id)return
    finger.hit=id
    if(m.board.at(-1)===id)return
    if(drag&&m.board.length>=2&&id===m.board.at(-2)){
      send('undo');return
    }
    // A pointer which crosses an unrelated vertex on its way to a chosen
    // turn should not inadvertently announce a new error.
    if(drag&&m.board.length){
      const edge=edgeIndex(m.board.at(-1)!,id)
      if(edge<0||edgesUsed(m.board).includes(edge))return
    }
    fire(id)
  }
  const capture=(e:PointerEvent,mode:Finger['mode'],slot:number,rect:DOMRect)=>{
    if(e.cancelable)e.preventDefault()
    const p=pos(e)
    finger={pointer:e.pointerId,slot,mode,old:p,start:p,center:midpoint(rect),degrees:0,value:m.board[slot]??0,hit:-1,moved:false}
    try{holder.setPointerCapture(e.pointerId)}catch{/* synthetic pointing device */}
  }
  holder.addEventListener('pointerdown',e=>{
    if(finger||e.button!==0||!e.isPrimary||m.done)return
    const n=e.target as Element
    const b=n.closest<HTMLElement>('[data-n]')
    if(m.id==='stars'&&b){
      const i=Number(b.dataset.n)
      capture(e,'stars',i,b.getBoundingClientRect())
      through(i,false);setTrace(locate(pos(e)))
    }else if(m.id==='dawn'&&n.closest('.lock-face')){
      const r=n.closest('.lock-face')!.getBoundingClientRect()
      const k=tappedRing(gap(pos(e),midpoint(r))*280/r.width)
      if(k>=0)capture(e,'ring',k,r)
    }else if(m.id==='whale'&&n.closest('[data-knob]')){
      const knob=n.closest<SVGElement>('[data-knob]')!
      capture(e,'dial',Number(knob.dataset.knob),knob.getBoundingClientRect())
    }else if(m.id==='mill'&&b){
      capture(e,'wind',Number(b.dataset.n),b.querySelector('svg')!.getBoundingClientRect())
    }
  })
  // Chromium can treat a quick dial rotation as the start of a fling even
  // with touch-action:none. The next tap then only cancels that fling.
  // Cancel the native movement solely during a captured control gesture.
  holder.addEventListener('touchmove',e=>{
    if(finger&&e.cancelable)e.preventDefault()
  },{passive:false})
  holder.addEventListener('pointermove',e=>{
    const f=finger
    if(!f||f.pointer!==e.pointerId||m.done)return
    const p=pos(e),old=f.old;f.old=p
    if(!f.moved&&gap(f.start,p)<4)return
    f.moved=true
    if(f.mode==='stars'){
      const q=locate(p),hits=crossStars(locate(old),q,e.pointerType==='touch'?27.8:22.7)
      for(const k of hits)through(k,true)
      if(!hits.length)f.hit=-1
      setTrace(q)
    }else if(f.mode==='dial'){
      const step=clamp(holder.clientWidth*.046,11,29)
      const target=clamp(f.value+Math.round(((f.start.y-p.y)+(p.x-f.start.x)*.58)/step),0,4)
      const n=target-m.board[f.slot]
      for(let j=0;j<Math.abs(n)&&!m.done;j++)fire(2*f.slot+Number(n>0))
    }else {
      if(gap(f.center,p)<6)return
      f.degrees=clamp(f.degrees+delta(angle(f.center,p)-angle(f.center,old)),-.14,Math.PI)
      while(f.degrees>Math.PI*.222&&!m.done){
        f.degrees-=Math.PI*.25
        fire(f.slot);f.hit=f.slot
      }
    }
  })
  function end(e:PointerEvent){
    if(!finger||e.pointerId!==finger.pointer)return
    const f=finger
    suppress=performance.now()+320
    finger=null
    if(f.mode==='stars')setTrace(null)
    if(e.type==='pointerup'&&!f.moved&&(f.mode==='wind'||f.mode==='ring'))fire(f.slot)
    holder.classList.remove('dragging')
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)holder.addEventListener(ev,end)
  holder.addEventListener('click',e=>{
    if(e.detail&&performance.now()<suppress&&(m.id==='stars'||m.id==='mill')){
      e.stopPropagation();e.preventDefault()
    }
  },true)
  holder.addEventListener('wheel',e=>{
    const n=(e.target as Element).closest<SVGElement>('[data-knob]')
    if(n&&e.deltaY&&m.id==='whale'){
      e.preventDefault()
      const i=Number(n.dataset.knob)
      const up=e.deltaY<0
      if(m.board[i]!==Number(up)*4)fire(2*i+Number(up))
    }
  },{passive:false})
  holder.addEventListener('keydown',e=>keyboard(holder,e))
}
