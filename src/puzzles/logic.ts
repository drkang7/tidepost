import type {IslandId} from '../contracts'
import {ports} from '../content/world'
import {clamp,wrap} from '../core/math'

type Note={name:string;intro:string;instruction:string;result:string;verb:string}
export const puzzleNotes:Record<IslandId,Note>={
 mill:{name:'借一阵风',intro:'老麦把邮戳锁进了磨坊。风车重新转起来，门栓才会抬起。',instruction:'轻点或顺时针转动风车，让红色叶尖指向外圈的金色缺口。',result:'风穿过麦田，磨盘又转了。',verb:'校准风车'},
 bell:{name:'给海定的闹钟',intro:'守钟人摊开五块旧潮牌。牌上留下了潮水爬高时的印子。',instruction:'按潮痕从低到高，看图案依次敲钟。可以重复敲同一口钟。',result:'石桥下传来了第五声回响。',verb:'敲响潮钟'},
 garden:{name:'借道花房',intro:'海石竹要开花了。温室顶上存的那桶雨水，还差最后一段路。',instruction:'转动铜管，让左侧的水流到右侧三朵花。',result:'第一滴水到达了花房尽头。',verb:'接通水管'},
 whale:{name:'巨鲸的回声',intro:'老鲁叔给鲸装了一块听音板。他说，一模一样的回声能把老朋友唤来。',instruction:'上下拨动旋钮或点按加减号，让实线与虚线完全重合。',result:'两条声纹重叠在了一起。',verb:'调校听音板'},
 stars:{name:'那颗歪掉的星',intro:'老星官把星盘翻到背面。一条细线，连着海图上的每一颗星。',instruction:'从金星出发，点选或拖动连线。星星可以重访，每条虚线只走一次。',result:'歪了半寸的北极星回到了原位。',verb:'连成星图'},
 dawn:{name:'黎明的钥匙',intro:'铜锁里卡了细沙。转一圈钥匙，隔壁的齿轮也会跟着走。',instruction:'轻点铜环，把三道缺口转到正上方。相邻的内环会反转。',result:'铜锁咔哒一声开了。',verb:'解开铜锁'},
 home:{name:'闭合的邮路',intro:'红白灯塔的控制台上，压着一张蜡笔画的海图。',instruction:'按送信的先后点亮六座岛，最后回到灯塔港。',result:'七束灯光连成了一条回家的路。',verb:'点亮归途'}
}
export const rotorTargets=[1,6,3]
export const bellLabels=['星','浪','月']
export const bellSymbols=['star','wave','moon']
export const bellTide=[3,1,5,4,2]
export const bellPhrase=[1,0,2,1,2]
export const noteTarget=[3,1,4]
export function waveHeight(nums:readonly number[],u:number){
  const amp=nums[0]*9+16,freq=3.6-nums[1]*.5,phase=nums[2]*Math.PI*.372
  return amp*Math.sin(u*Math.PI*2*freq+phase)*Math.pow(Math.max(0,Math.sin(Math.PI*u)),.54)
}
export const chartStars:[[number,number],...[number,number][]]=[[62,172],[151,80],[209,199],[303,76],[400,150],[458,62],[314,233]]
export const starEdges:[number,number][]=[[0,1],[0,2],[1,2],[1,3],[2,3],[3,4],[2,6],[6,4],[4,5],[5,3],[1,6]]
// Vertices 4 and 6 are odd. The golden star at 4 opens the trail.
export const startStar=4
export const archiveSlots=[4,2,0,5,1,3,6]
export const storyOrder=ports.map((_,i)=>archiveSlots.indexOf(i))
export const directions=['正上','右上','右边','右下','正下','左下','左边','左上']
export const pipes=[6,10,14,10, 13,6,13,6, 3,9,3,9]
// Connector bits are N=1 E=2 S=4 W=8. Restore a 4 x 3 branching manifold.
export const copper=[6,10,14,10, 13,6,9,6, 3,11,10,11]
export const solution=[6,14,10,10, 13,7,10,10, 3,11,10,10]
export const pipeStart=[12,7,5,10, 11,14,10,5, 12,7,5,10]
export const rotatePipe=(m:number)=>((m<<1)&15)|(m>>3)
export function irrigation(board:number[]){
  const wet=new Set<number>()
  const queue:number[]=board[4]&8?[4]:[]
  const step=[-4,1,4,-1]
  while(queue.length){
    const i=queue.shift()!
    if(wet.has(i))continue
    wet.add(i)
    for(let d=0;d<4;d++){
      if(!(board[i]&(1<<d))) continue
      const n=i+step[d]
      if(n<0||n>=12||Math.abs(n%4-i%4)>1)continue
      if((board[n]&(1<<((d+2)%4)))&&!wet.has(n))queue.push(n)
    }
  }
  const roots=[3,7,11].map(i=>wet.has(i)&&!!(board[i]&2))
  return {wet,roots}
}

export function edgeIndex(i:number,j:number){
  return starEdges.findIndex(([a,b])=>(a===i&&b===j)||(a===j&&b===i))
}
export function edgesUsed(state:number[]){
  return state.slice(1).map((v,i)=>edgeIndex(state[i],v))
}
export function starContinuation(path:number[]):number[]|null{
  const used=new Set(edgesUsed(path))
  if(!path.length)return [startStar,...(starContinuation([startStar])??[])]
  function visit(at:number):number[]|null {
    if(used.size===starEdges.length)return []
    for(let i=0;i<starEdges.length;i++){
      if(used.has(i))continue
      const [a,b]=starEdges[i]
      if(a!==at&&b!==at)continue
      const next=a===at?b:a
      used.add(i)
      const tail=visit(next)
      if(tail)return [next,...tail]
      used.delete(i)
    }
    return null
  }
  return visit(path.at(-1)!)
}

export interface Hint {move:number;message:string}
export interface Outcome {ok:boolean;solved:boolean;message?:string;note?:number}
export function initial(id:IslandId){
  switch(id){
    case 'mill':return [7,5,0]
    case 'bell':return []
    case 'garden':return [...pipeStart]
    case 'whale':return [1,4,2]
    case 'stars':return []
    case 'dawn':return [6,1,7]
    case 'home':return []
  }
}
export function complete(id:IslandId,state:number[]){
  switch(id){
    case 'mill':return rotorTargets.every((x,i)=>x===state[i])
    case 'bell':return bellPhrase.every((x,i)=>x===state[i])
    case 'garden':return irrigation(state).roots.every(Boolean)
    case 'whale':return noteTarget.every((x,i)=>x===state[i])
    case 'stars':return state.length===starEdges.length+1&&new Set(edgesUsed(state)).size===starEdges.length
    case 'dawn':return state.every(x=>x===0)
    case 'home':return storyOrder.every((x,i)=>x===state[i])
  }
}
export const maxItem:Record<IslandId,number>={mill:3,bell:3,garden:12,whale:6,stars:7,dawn:3,home:7}
export function hint(id:IslandId,q:number[]):Hint {
  if(complete(id,q))return {move:-1,message:'机关已经打开'}
  switch(id) {
    case 'mill':{
      const i=q.findIndex((n,j)=>n!==rotorTargets[j])
      return {move:i,message:`第 ${i+1} 架风车还要转 ${wrap(rotorTargets[i]-q[i],8)} 格，红叶就指向${directions[rotorTargets[i]]}了。`}
    }
    case 'bell':{
      const n=bellPhrase[q.length]
      return {move:n,message:`找第 ${q.length+1} 道潮痕。它对应“${bellLabels[n]}”字钟。`}
    }
    case 'garden':{
      const order=[4,0,8,1,9,5,2,6,10,3,7,11]
      const i=order.find(k=>solution[k]!==q[k])!
      let count=0,m=q[i]
      for(;m!==solution[i]&&count<4;count++)m=rotatePipe(m)
      return {move:i,message:`第 ${Math.floor(i/4)+1} 行、第 ${i%4+1} 列的管子，顺时针转 ${count} 次。`}
    }
    case 'whale':{
      const i=q.findIndex((n,j)=>n!==noteTarget[j])
      return {move:2*i+Number(q[i]<noteTarget[i]),message:`“${['波高','间距','偏移'][i]}”的刻度应当调到 ${noteTarget[i]+1}。`}
    }
    case 'stars':{
      const path=starContinuation(q)
      return path?{move:path[0],message:`下一步连到 ${path[0]+1} 号星。`}:{move:-2,message:'这里已经没有通路。请撤销一步，再看看别的分岔。'}
    }
    case 'dawn':{
      const i=q.findIndex(x=>x!==0)
      return {move:i,message:`先对齐${['外','中','内'][i]}环。再转 ${8-q[i]} 格。`}
    }
    case 'home':{
      return {move:storyOrder[q.length],message:`下一站是${ports[q.length].name}。`}
    }
  }
}
export class Mechanism {
  board:number[]
  undoStack:number[][]=[]
  steps=0
  hints=0
  assisted=false
  constructor(public id:IslandId){this.board=initial(id)}
  get note(){return puzzleNotes[this.id]}
  get done(){return complete(this.id,this.board)}
  reset(){this.undoStack=[];this.board=initial(this.id)}
  undo(){
    const last=this.undoStack.pop()
    if(last){this.board=last;return true}
    return false
  }
  hint(){this.hints++;return hint(this.id,this.board)}
  move(n:number):Outcome {
    const q=[...this.board]
    const fail=(message:string):Outcome=>({ok:false,solved:false,message})
    if(this.done)return {ok:false,solved:true}
    if(!Number.isInteger(n)||n<0||n>=maxItem[this.id])return fail('这里没有机关。')
    switch(this.id){
      case 'mill':q[n]=(q[n]+1)%8;break
      case 'bell':
        if(bellPhrase[q.length]!==n)return fail('潮痕没有对上，前面的钟声还在。再看一眼木牌。')
        q.push(n);break
      case 'garden':q[n]=rotatePipe(q[n]);break
      case 'whale':{
        const j=Math.floor(n/2)
        const v=clamp(q[j]+(n%2?1:-1),0,4)
        if(q[j]===v)return fail('旋钮已经到头了。')
        q[j]=v
        break
      }
      case 'stars':{
        if(q.length===0 && n!==startStar)return fail('从金色的 5 号星出发。')
        if(q.length){
          const k=edgeIndex(q.at(-1)!,n)
          if(k<0)return fail('这两颗星之间没有虚线。')
          if(edgesUsed(q).includes(k))return fail('这段已经走过了。试试旁边的虚线。')
        }
        q.push(n);break
      }
      case 'dawn':q[n]=(q[n]+1)%8;if(n!==2)q[n+1]=(q[n+1]+7)%8;break
      case 'home':
        if(n!==storyOrder[q.length])return fail('这枚邮戳的日子不对，再想想先送到了谁手里。')
        q.push(n);break
    }
    this.undoStack.push(this.board)
    if(this.undoStack.length>120)this.undoStack.shift()
    this.board=q
    this.steps++
    const stuck=this.id==='stars'&&!this.done&&starContinuation(q)===null
    return {ok:true,solved:this.done,message:stuck?'前面会走到死路。撤销几步，换个方向试试。':undefined,note:this.id==='bell'?n:undefined}
  }
  assistOne():Outcome {
    this.assisted=true
    const h=hint(this.id,this.board)
    if(h.move===-2){this.undo();return {ok:true,solved:false}}
    return this.move(h.move)
  }
}
