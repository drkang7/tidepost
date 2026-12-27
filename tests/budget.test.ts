import test from 'node:test'
import assert from 'node:assert/strict'
import {FramePacer,adapterLabel,adapterName,preferredStep,manualBudget} from '../src/view/budget'

const hd=1920*1080
const uhd='ANGLE (Intel, Intel(R) UHD Graphics (0x0000A78B) Direct3D11 vs_5_0 ps_5_0, D3D11)'
const rtx='ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x1234) Direct3D11 vs_5_0, D3D11)'
function run(p:FramePacer,fps:number,seconds:number,area=hd){
  let changes=0
  for(let i=0;i<Math.round(fps*seconds);i++)if(p.sample(1/fps,area))changes++
  return changes
}

test('Adapter hints select an initial budget without storing hardware identifiers',()=>{
  assert.equal(adapterLabel(uhd),'Intel UHD Graphics')
  assert.equal(adapterLabel(rtx),'NVIDIA GeForce RTX 4060 Laptop GPU')
  assert.equal(adapterName({getExtension(){throw Error('privacy')}} as unknown as WebGLRenderingContext),'')
  assert.equal(new FramePacer(preferredStep(rtx,false)).budget.quality,'high')
  assert.equal(new FramePacer(preferredStep(uhd,false)).budget.pixels,1280*720)
  assert.equal(new FramePacer(preferredStep('',false)).budget.quality,'medium')
  assert.ok(new FramePacer(preferredStep('',true)).budget.pixels<800000)
  assert.equal(new FramePacer(preferredStep('Google SwiftShader',false)).budget.quality,'low')
})

test('Slow hardware reacts in seconds, skipping quality levels above display resolution',()=>{
  const p=new FramePacer(preferredStep(rtx,false))
  assert.equal(run(p,16,1.35),1)
  assert.ok(p.budget.pixels<hd)
  assert.equal(p.budget.quality,'medium')
  run(p,13,8)
  assert.equal(p.budget.quality,'low')
  assert.equal(p.budget.pixels,640*360)
  assert.equal(run(p,12,7),0)
})

test('Short stalls and background returns do not permanently lower quality',()=>{
  const p=new FramePacer(7)
  run(p,60,1);p.sample(3,hd)
  run(p,60,2)
  assert.equal(p.budget.pixels,hd)
  const before=p.budget
  for(let k=0;k<24;k++){p.pause();p.sample(.7,hd)}
  for(const n of [NaN,Infinity,0,-1])assert.equal(p.sample(n,hd),undefined)
  assert.equal(p.budget,before)
})

test('Steady headroom restores detail, failed upgrades back off, reset is immediate',()=>{
  const p=new FramePacer(5)
  const first=p.budget
  assert.equal(run(p,60,7),1)
  assert.ok(p.budget.pixels>first.pixels)
  run(p,32,3)
  assert.ok(p.budget.pixels<=first.pixels)
  assert.equal(run(p,60,12),0)
  assert.ok(run(p,60,24)>0)
  assert.equal(p.reset(),first)
  assert.equal(p.fps,0)
  assert.equal(manualBudget('high').pixels,3840*2160)
})

test('Stable high-refresh playback uses full resolution without resize churn',()=>{
  const p=new FramePacer(11)
  assert.equal(run(p,165,60,3840*2160),0)
  assert.equal(p.fps,165)
  assert.deepEqual(p.budget,manualBudget('high'))
})
