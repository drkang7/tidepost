import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Archive, completed, decodeSave,decodeSettings,defaultSettings,encodeBackup,maxBackup,newSave,parseBackup,saveKey, type Save} from '../src/core/archive'
import {Voyage,destination,type SailEvent} from '../src/core/voyage'
import {ports, relics, liveries} from '../src/content/world'
import {reefs,wonders} from '../src/content/shoals'
import {type Point, rng, distance} from '../src/core/math'
import {clearance} from '../src/core/navigation'
import story from '../src/content/story.json'
const reload=(v:Voyage)=>new Voyage(decodeSave(JSON.parse(JSON.stringify(v.sync())))!)
const openSea=()=>new Voyage({...newSave(),leg:7,day:.3})
const go=(v:Voyage,seconds=120,dt=1/24)=>{
  for(let j=0;j<seconds/dt&&v.course;j++)v.update(dt)
  assert.equal(v.course,null,JSON.stringify({pos:v.boat,dest:v.guide,course:v.course}))
}
test('choosing a sky in free sailing overrides a passing encounter',()=>{
  const v=openSea()
  v.tides='fixed';v.effect='rainbow';v.wonder=0
  for(const n of [0,.1,.5,.7,1]){
    v.wonderStrength=n
    assert.equal(v.phenomenon,'rainbow')
    assert.equal(v.phenomenonStrength,1)
  }
  v.tides='cycle';v.effect='none';v.wonder=1;v.wonderStrength=.31
  assert.equal(v.phenomenon,'rainbow')
  assert.equal(v.phenomenonStrength,.31)
})
test('full campaign with an application restart after every crossing, light, postmark and letter',()=>{
  let v=new Voyage(newSave())
  for(const [i,p] of ports.entries()){
    assert.equal(story.letters[i].id,p.id)
    assert.equal(v.target,p)
    v.togglePilot()
    go(v)
    v=reload(v)
    assert.equal(v.near?.id,p.id)
    assert.ok(v.dock(p))
    v.startPuzzle()
    assert.equal(String(v.phase),'puzzle')
    v.quitPuzzle()
    assert.equal(String(v.phase),'berth')
    v.startPuzzle()
    v.solved(i%2===0)
    assert.equal(String(v.phase),'kindle')
    v=reload(v)
    assert.equal(v.phase,'stamp')
    v.stamp();v.stamp()
    assert.equal(completed(v.data),i+1)
    v=reload(v)
    assert.equal(v.phase,'letter')
    v.read()
    if(i===3){
      assert.equal(String(v.phase),'whale')
      for(let n=0;n<520;n++)v.update(1/60)
    }
    assert.equal(String(v.phase),'receipt')
    v=reload(v)
    assert.equal(v.phase,'receipt')
    v.depart()
    assert.equal(v.data.leg,i+1)
    assert.equal(completed(v.data),i+1)
    assert.ok(clearance(v.boat)>1)
  }
  assert.equal(String(v.phase),'ending')
  v=reload(v); assert.equal(v.phase,'ending')
  v.depart()
  assert.ok(v.isOpen);assert.equal(v.target,null)
  assert.equal(String(v.phase),'sail')
  assert.deepEqual(v.data.assisted,[0,2,4,6])
  assert.deepEqual(v.data.solved,[1,3,5])
  assert.ok(v.data.distance>1100)
})
test('out of order docking cannot advance the story',()=>{
  const v=new Voyage(newSave())
  v.setCourse(destination('port',4),true);go(v)
  assert.ok(v.dock(ports[4]));assert.equal(v.startPuzzle(),false)
  v.solved(false);v.stamp();v.read();v.receipt();v.depart()
  assert.equal(v.data.leg,0)
  assert.equal(v.target,ports[0])
})
test('free exploration can unlock all paintwork, reef signals, sightings and photos',()=>{
  const v=openSea()
  const events:SailEvent[]=[]
  v.emit=e=>events.push(e)
  assert.equal(v.paint(1),false)
  for(const r of relics){
    v.setCourse(destination('relic',r.index),true)
    go(v)
    assert.ok(v.data.relics.includes(r.index))
  }
  for(let i=0;i<liveries.length;i++)assert.ok(v.paint(i))
  for(let i=0;i<reefs.length;i++){
    v.setCourse(destination('reef',i),true)
    go(v)
    v.horn();v.horn()
    assert.ok(v.data.reefs.includes(i))
  }
  for(let i=0;i<wonders.length;i++){
    v.setCourse(destination('wonder',i),true)
    go(v)
    v.takePicture(i)
    assert.ok(v.data.photos.includes(i))
  }
  assert.equal(v.data.wonders.length,7)
  assert.equal(events.filter(e=>e.type==='livery').length,3)
  assert.equal(events.filter(e=>e.type==='find').length,15)
  assert.equal(events.filter(e=>e.type==='reef').length,6)
})
test('manual helm overrides the pilot and emergency recall is a legal open position',()=>{
  for(let j=0;j<=7;j++){
    const v=new Voyage({...newSave(),leg:j})
    v.setCourse(destination('port',j%7),true)
    v.update(.02,{throttle:1,steer:-1,boost:true,brake:false})
    assert.equal(v.course,null)
    v.recall()
    assert.ok(clearance(v.boat)>3)
  }
})
test('local backup handles missing or malformed data without accepting invalid states',()=>{
  const m=new Map<string,string>()
  const shelf={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}
  const a=new Archive(shelf)
  assert.equal(a.current(),null)
  const s=newSave()
  a.store(s);a.checkpoint();s.leg=1;a.store(s)
  assert.equal(a.current()?.leg,1);assert.equal(a.previous()?.leg,0)
  m.set(saveKey,'{');assert.equal(new Archive(shelf).current()?.leg,0)
  assert.equal(a.current()?.leg,1)
  const sample={written:100000,opens:130000,message:'写给我自己。'}
  a.putCapsule(sample)
  assert.deepEqual(a.capsule(),sample)
  assert.deepEqual(parseBackup(encodeBackup(s,sample))?.capsule,sample)
  a.removeCapsule();assert.equal(a.capsule(),null)
  const corrupt=decodeSave({...s,livery:-5,relics:[0,0,21,'a'],boat:{x:32,y:Infinity,z:210},stage:'wrong'})
  assert.ok(corrupt);assert.equal(corrupt.livery,0);assert.ok(clearance(corrupt.boat)>0);assert.equal(corrupt.stage,'sailing')
  assert.deepEqual(corrupt.relics,[0])
  assert.equal(decodeSave({version:1,leg:10,boat:{}}),null)
  assert.equal(parseBackup('<script>alert(1)</script>'),null)
  assert.equal(parseBackup(encodeBackup(s,null).padEnd(maxBackup+1,' ')),null)
  assert.equal(decodeSettings({quality:'turbo'}).quality,defaultSettings.quality)
  assert.equal(decodeSettings({volume:999}).volume,1)
  const b=new Archive({getItem:()=>null,setItem(){throw Error()},removeItem(){throw Error()}})
  b.store(s);assert.equal(b.canPersist,false);assert.equal(b.current()?.leg,1)
})
