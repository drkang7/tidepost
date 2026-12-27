import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ports} from '../src/content/world'
import {rng} from '../src/core/math'
import {Mechanism,hint,maxItem,starEdges,starContinuation,irrigation,solution,edgesUsed} from '../src/puzzles/logic'
const r=rng(2026)
for(const {id} of ports) test(id+' has a path to completion from start and every sampled intermediate state',()=>{
  for(let i=0;i<160;i++){
    const m=new Mechanism(id)
    assert.equal(m.done,false)
    const first=m.board.slice()
    assert.equal(m.move(-1).ok,false)
    assert.deepEqual(m.board,first)
    for(let j=0;j<i%49&&!m.done;j++)m.move(Math.floor(r()*maxItem[id]))
    for(let n=0;n<80&&!m.done;n++){
      const result=m.assistOne()
      assert.ok(result.ok,id+' '+m.board+' '+JSON.stringify(hint(id,m.board)))
    }
    assert.ok(m.done)
    m.undo();assert.ok(!m.done)
    m.reset();assert.deepEqual(m.board,first)
  }
})
test('constellation solution uses each star line exactly once',()=>{
 const p=starContinuation([])!
 const used=edgesUsed(p)
 assert.equal(p.length,starEdges.length+1)
 assert.ok(!used.includes(-1))
 assert.equal(new Set(used).size,starEdges.length)
})
test('water travels through all twelve tiles',()=>{
  assert.equal(irrigation(solution).wet.size,12)
})
