import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ports,relics,departure,EDGE} from '../src/content/world'
import {reefs,wonders} from '../src/content/shoals'
import {advanceBoat,hornTarget,clearance,clearLine,constrain,createBoatState,makeCourse,portCourse,route,steerAuto,within} from '../src/core/navigation'
import {type Point,TAU,bearing,distance,local,rng,shift} from '../src/core/math'

test('the horn respects headlands, range and the inventory',()=>{
  for(const r of relics){
    const other=relics.filter(q=>q!==r).map(q=>q.index)
    assert.equal(hornTarget(r,other),undefined)
    assert.equal(hornTarget(shift(r,0,12),other),r)
    assert.equal(hornTarget(shift(r,0,12),[]),r)
    assert.equal(hornTarget(shift(r,0,12),[r.index,...other]),undefined)
    assert.equal(hornTarget(shift(r,0,136),other),undefined)
  }
  const r=relics[13],p=ports[6]
  const from=shift(r,bearing(r,p),134)
  assert.equal(clearLine(from,r),false)
  assert.equal(hornTarget(from,relics.filter(q=>q!==r).map(q=>q.index)),undefined)
  assert.equal(hornTarget({x:-110,z:250},[]),relics[0])
  assert.equal(hornTarget({x:-110,z:250},[0]),relics[1])
})
test('all placed objects have clearance and the sea lane is navigable',()=>{
  for (const p of [...relics,...wonders]) assert.ok(clearance(p)>15,'object near land '+p.name)
  for (const [i,p] of ports.entries()){
    assert.ok(clearance(p.dock)>1.3,p.name)
    assert.ok(within(p.dock,p))
    assert.ok(clearance(departure(i))>9)
    assert.ok(clearLine(p.approach,p.dock,1))
    assert.ok(!within(local(p,p.yaw,0,-p.radius-5),p))
  }
})
test('chart resolves all port, reef and blue-water paths into safe segments',()=>{
  const r=rng(7283)
  const positions:Point[]=[...ports.map(p=>p.dock),...wonders,...relics]
  for(let i=0;i<240;i++){
    const p=shift({x:0,z:0},r()*TAU,r()*EDGE)
    constrain(p)
    positions.push(p)
  }
  for(const start of positions){
    for (const end of [...ports.map(p=>p.dock),positions[Math.floor(r()*positions.length)]]){
      const stops=route(start,end)
      let at=start
      for(const stop of stops){
        assert.ok(clearLine(at,stop),JSON.stringify({start,end,at,stop}))
        at=stop
      }
      assert.ok(distance(end,at)<.5)
    }
  }
})
test('helm can sail every mail leg and every pair of docks under power',()=>{
  const startTime=Date.now()
  let longest=0
  for(const [k,p] of ports.entries())for(const [j,q] of ports.entries()){
    if(p.id===q.id)continue
    const start=local(p,p.yaw,0,p.radius+19)
    const boat=createBoatState(start,p.yaw+Math.PI)
    const c=portCourse(boat,q)
    const trace=[]
    for(let step=0;step<60*140&&!within(boat,q);step++){
      advanceBoat(boat,steerAuto(boat,c),1/60,(j+k)%2)
      assert.ok(clearance(boat)>-.001)
      if(step%120===0)trace.push([c.index,Math.round(boat.x),Math.round(boat.z)])
      longest=Math.max(longest,step)
    }
    assert.ok(within(boat,q),p.name+' to '+q.name+' '+JSON.stringify(trace))
  }
  console.log('Longest automatic crossing',Math.ceil(longest/60),'s. Verification took',Date.now()-startTime,'ms')
})
test('navigator gets off a rock even when aimed directly into it',()=>{
  for(const p of [...ports,...reefs])for(let j=0;j<16;j++){
    const start=shift(p,TAU*j/16,p.radius+5)
    constrain(start)
    const b=createBoatState(start,bearing(start,p))
    for(let i=0;i<120;i++)advanceBoat(b,{throttle:1,brake:false,steer:0,boost:true},1/60)
    const c=makeCourse(b,{x:0,z:0})
    for(let t=0;t<110*60 && distance(b,c.target)>3;t++)advanceBoat(b,steerAuto(b,c),1/60)
    assert.ok(distance(b,c.target)<3,JSON.stringify({p,j,b,c}))
  }
})
