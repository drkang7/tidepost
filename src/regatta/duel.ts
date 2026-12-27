import type { RunRecord } from './race'

export function exactTime(ms:number){
  const d=Math.max(0,Math.round(ms))
  const min=String(Math.floor(d/60000)).padStart(2,'0')
  const sec=String(Math.floor(d/1000)%60).padStart(2,'0')
  return min+':'+sec+'.'+String(d%1000).padStart(3,'0')
}
export function gap(ms:number){
  return ms===0?'并肩抵达':(ms<0?'领先 ':'落后 ')+(Math.abs(ms)/1000).toFixed(3)+' 秒'
}
export function verdict(a:RunRecord,b:RunRecord){
  const diff=a.time-b.time
  const result=diff<0?'你先送达':diff>0?'对手先送达':'同时送达'
  const margin=diff===0?'分毫不差':gap(diff)
  const changes=a.splits.map((s,i)=>s-b.splits[i])
  let gains=0,best=0
  for(let i=0;i<changes.length;i++){
    const recovered=(i?changes[i-1]:0)-changes[i]
    if(recovered>gains){gains=recovered;best=i}
  }
  const decisive=gains>=90?'第 '+(best+1)+' 段快了 '+(gains/1000).toFixed(3)+' 秒':
    changes.every(v=>v<=0)&&diff<0?'每道门都没落后':changes.every(v=>v===0)&&diff===0?'每一道门的时间都相同':''
  return {diff,result,margin,decisive}
}
