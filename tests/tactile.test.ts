import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chartStars,starEdges,startStar,starContinuation,complete,irrigation} from '../src/puzzles/logic'
import {crossStars,tappedRing} from '../src/puzzles/gesture'
import {positions,waterSources} from '../src/puzzles/engraving'
import {rng} from '../src/core/math'

test('a continuous drag reaches the actual stars with no accidental vertex, even on a phone',()=>{
  const p=(i:number)=>({x:chartStars[i][0],y:chartStars[i][1]})
  for(const [i,j] of starEdges){
    assert.deepEqual(crossStars(p(i),p(j),28),[i,j])
    assert.deepEqual(crossStars(p(j),p(i),28),[j,i])
    assert.deepEqual(crossStars(p(i),p(j),39),[i,j])
  }
  const walk=starContinuation([])!
  assert.equal(walk[0],startStar)
  assert(complete('stars',walk))
})
test('the lock interprets hits on three bands and ignores its hub and case',()=>{
  assert.deepEqual([0,30,47,77,109,137].map(tappedRing),[-1,-1,2,1,0,-1])
})
test('the illuminated pipe inlets describe exactly the wetted tree',()=>{
  const r=rng(81942)
  for(let n=0;n<1000;n++){
    const board=Array.from({length:12},()=>Math.floor(r()*16))
    const {inlet,roots}=waterSources(board)
    const real=irrigation(board)
    assert.deepEqual(roots,real.roots)
    assert.deepEqual(new Set(inlet.keys()),real.wet)
    for(const [key,direction] of inlet){
      assert.ok((board[key] & (1<<direction))!==0)
      if(key===4)continue
      const a=key+[-4,1,4,-1][direction]
      assert.ok(real.wet.has(a))
      assert.ok(board[a]&(1<<((direction+2)%4)))
    }
  }
})
test('geographic order leaves room for every island button',()=>{
  for(const [i,[x,y]] of positions.entries()){
    assert(x>12&&x<88&&y>10&&y<90)
    for(const [u,v] of positions.slice(i+1))assert(Math.abs(u-x)>22.4||Math.abs(v-y)>19)
  }
})
