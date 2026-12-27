import type { Helm } from '../core/navigation'
import { clamp } from '../core/math'

// TPR v1 is a bounded little-endian stream. Fourteen bits count physics
// ticks. The remaining two flags are boost and brake. A zero-duration word
// carries an accepted horn or a recovery, always with two zero axes.
// There are no strings, URLs, positions, medals or claimed scores in a file.
export const HEADER=16
export const PACKET=6
export const RUN_MASK=0x3fff
export const AXIS=32767
export const BOOST=0x4000
export const BRAKE=0x8000
export const HORN=BOOST
export const RECOVER=BRAKE
export const MAX_TICKS=10*60*120
export const MAX_PACKETS=MAX_TICKS+3072
export const MAX_TICKET=HEADER+PACKET*MAX_PACKETS
export const TICKET_VERSION=1

function axis(x:number){
  return Number.isFinite(x)?Math.round(clamp(x,-1,1)*AXIS):0
}

/** Resolve the controller once, before both physics and recording. The same
 * 16-bit analogue values drive the live boat and every subsequent replay. */
export function calibrated(input:Helm):Helm {
  return {steer:axis(input.steer)/AXIS,throttle:axis(input.throttle)/AXIS,
    brake:!!input.brake,boost:!!input.boost}
}

// Adler-32 detects a truncated or damaged transfer. Acceptance always depends
// on resimulating the entire input stream with the current course geometry.
export function tapeSum(bytes:Uint8Array){
  let a=1,b=0
  for(let i=0;i<bytes.byteLength;i++){
    if(i>=12&&i<16)continue
    a+=bytes[i]
    b+=a
    if((i&2047)===2047){a%=65521;b%=65521}
  }
  return ((b%65521)*65536+(a%65521))>>>0
}

export class HelmTape {
  private words:number[]=[]
  private total=0
  private full=false
  private close(){
    this.words=[]
    this.full=true
  }
  private word(code:number,steer:number,throttle:number){
    if(this.words.length>=3*MAX_PACKETS){this.close();return}
    this.words.push(code,steer,throttle)
  }
  push(input:Helm,ticks:number){
    if(this.full||ticks===0)return
    if(!Number.isSafeInteger(ticks)||ticks<0||ticks>MAX_TICKS-this.total){this.close();return}
    this.total+=ticks
    const steer=axis(input.steer),throttle=axis(input.throttle)
    const options=(input.boost?BOOST:0)|(input.brake?BRAKE:0)
    const i=this.words.length-3
    if(i>=0){
      const old=this.words[i],held=old&RUN_MASK
      if(held&&(old&~RUN_MASK)===options&&this.words[i+1]===steer&&this.words[i+2]===throttle){
        const add=Math.min(RUN_MASK-held,ticks)
        this.words[i]+=add
        ticks-=add
      }
    }
    while(ticks>0&&!this.full){
      const n=Math.min(ticks,RUN_MASK)
      this.word(n|options,steer,throttle)
      ticks-=n
    }
  }
  action(code:typeof HORN|typeof RECOVER){
    if(!this.full)this.word(code,0,0)
  }
  bytes(index:number):Uint8Array<ArrayBuffer>|null{
    if(this.full||!this.total||!Number.isInteger(index)||index<0||index>255)return null
    const bytes=new Uint8Array(HEADER+2*this.words.length)
    bytes.set([84,80,82,26,TICKET_VERSION,index,120,0])
    const view=new DataView(bytes.buffer)
    view.setUint32(8,this.total,true)
    for(let i=0;i<this.words.length;i++)view.setUint16(HEADER+2*i,this.words[i],true)
    view.setUint32(12,tapeSum(bytes),true)
    return bytes
  }
}
