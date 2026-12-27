import type {Quality} from '../contracts'

export type FrameBudget = { quality:Quality; pixels:number }
// Only the 3D layer changes resolution. CSS type, controls, photos and print exports
// have their own sizes. Adjacent levels overlap so a lighting transition doesn't
// need to change pixel density at the same time.
const steps:readonly FrameBudget[]=[
  {quality:'low',pixels:640*360},
  {quality:'low',pixels:800*450},
  {quality:'low',pixels:960*540},
  {quality:'low',pixels:1040*585},
  {quality:'medium',pixels:1120*630},
  {quality:'medium',pixels:1280*720},
  {quality:'medium',pixels:1536*864},
  {quality:'medium',pixels:1920*1080},
  {quality:'high',pixels:1920*1080},
  {quality:'high',pixels:2560*1440},
  {quality:'high',pixels:3200*1800},
  {quality:'high',pixels:3840*2160}
]
export function preferredStep(name:string,compact:boolean){
  const n=name.toLowerCase()
  if(/swiftshader|llvmpipe|software rasterizer|microsoft basic render/.test(n))return 0
  if(compact)return 4
  if(/intel.*(uhd|hd graphics|iris)|radeon\(tm\) (?:vega |r?\d{3}m )?graphics/.test(n))return 5
  if(/geforce (?:rtx|gtx 1[678])|radeon (?:rx|pro) |nvidia rtx/.test(n))return 11
  return 7
}

export function adapterName(context:WebGLRenderingContext){
  // Optional, local-only hint. Missing or masked device names are fully supported.
  try{
    const ext=context.getExtension('WEBGL_debug_renderer_info')
    if(ext)return String(context.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'')
  }catch{}
  return ''
}

export function adapterLabel(name:string){
  return name.replace(/^ANGLE \([^,]+,\s*/i,'').replace(/\s*(?:\(0x[\da-f]+\)|Direct3D\d*|, (?:D3D|OpenGL|Vulkan)).*$/i,'').replace(/\(R\)|\(TM\)/gi,'').trim().slice(0,52)
}

export function manualBudget(quality:Quality):FrameBudget{
  return {quality,pixels:quality==='high'?3840*2160:quality==='medium'?1920*1080:1180*690}
}

export class FramePacer{
  private level=0
  private good=0
  private cooldown=0
  private samples=0
  private duration=0
  private slow=0
  private verySlow=0
  private lock=0
  private demotions=0
  private sinceRaise=Infinity
  // Most recent complete, foreground sample. Reading it never queries the GPU.
  fps=0
  get budget(){return steps[this.level]}
  constructor(private readonly initial:number){this.reset()}
  reset(){
    this.level=this.initial
    this.sinceRaise=Infinity
    this.demotions=this.lock=this.fps=0
    this.pause(.35)
    return this.budget
  }
  private clear(){
    this.samples=this.duration=this.slow=this.verySlow=0
  }
  pause(cooldown=.4){
    this.good=0
    this.cooldown=cooldown
    this.clear()
  }
  private move(delta:number){
    const old=this.level
    this.level=Math.max(0,Math.min(steps.length-1,old+delta))
    if(old===this.level)return
    if(delta<0){
      if(this.sinceRaise<10)this.demotions=Math.min(4,this.demotions+1)
      this.sinceRaise=Infinity
      // Back off repeated failed attempts at a higher setting on 60 Hz displays.
      this.lock=10*2**this.demotions
    }else this.sinceRaise=0
    this.pause(delta<0?.45:.85)
    return this.budget
  }
  sample(seconds:number,viewportPixels:number):FrameBudget|undefined{
    if(!(seconds>0)||!Number.isFinite(seconds))return
    const dt=Math.min(seconds,.125)
    this.lock=Math.max(0,this.lock-dt)
    this.sinceRaise+=dt
    if(this.cooldown>0){this.cooldown-=dt;return}
    this.samples++
    this.duration+=dt
    if(dt>1/40)this.slow++
    if(dt>1/27)this.verySlow++
    // No single shader compilation, system hiccup or dropped frame can trigger a switch.
    if(this.duration<.65||this.samples<6)return
    const fps=this.samples/this.duration
    const stalled=this.verySlow*2>=this.samples
    if(!stalled&&this.duration<1.5)return
    const slow=this.slow/this.samples
    const elapsed=this.duration
    this.fps=Math.round(fps)
    this.clear()
    if(stalled||fps<42&&slow>.33){
      this.good=0
      let next=this.level
      while(next>0&&steps[next-1].quality===this.budget.quality&&steps[next-1].pixels>=viewportPixels)next--
      return this.move(next-this.level-(fps<19?3:fps<28?2:1))
    }
    if(this.lock>0||fps<58||slow>.095){this.good=0;return}
    this.good+=elapsed
    if(this.good<5.8||this.level===steps.length-1)return
    // Skip steps which cannot add detail to the current viewport.
    let next=this.level+1
    while(next<steps.length-1&&steps[next].quality===this.budget.quality&&this.budget.pixels>=viewportPixels)next++
    if(steps[next].quality===this.budget.quality&&this.budget.pixels>=viewportPixels)return
    return this.move(next-this.level)
  }
}
