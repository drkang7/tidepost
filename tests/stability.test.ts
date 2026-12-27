import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Voyage} from '../src/core/voyage'
import {type Save,decodeSave,newSave,encodeBackup,parseBackup} from '../src/core/archive'
import {daylight,departure,ports} from '../src/content/world'
import {clearance,safePoint} from '../src/core/navigation'
import {local,rng,smooth} from '../src/core/math'
import {emptyBook} from '../src/regatta/archive'

test('restoring a partial delivery cannot advance time during a storm',()=>{
  for(let i=0;i<ports.length;i++)for(let j=0;j<=32;j++){
    const p=departure(i),t=smooth(j/32)
    const day=daylight[i]+(daylight[i+1]-daylight[i])*t
    let s:Save={...newSave(),leg:i,day,boat:{...p,yaw:0}}
    for(let n=0;n<12;n++){
      const v=new Voyage(decodeSave(s)!)
      v.update(.03)
      s=v.sync()
      assert.ok(Math.abs(day-s.day)<1e-8,JSON.stringify({i,j,day,now:s.day}))
    }
  }
})
test('typed-in positions in intersecting quay, piling and land have a clear exit',()=>{
  const r=rng(729)
  for(const port of ports){
    for(let n=0;n<1700;n++){
      const p=local(port,port.yaw,r()*22-11,port.radius+13*r()-7)
      const pad=[.025,.35,2.1,4,5.5][n%5]
      assert.ok(clearance(safePoint(p,pad))>=pad-.002)
    }
  }
})
test('a capsule and a racing record can be backed up before the first sail',()=>{
  const a={message:'预留的席位',written:1000,opens:2000}
  const raw=encodeBackup(null,a,emptyBook())
  assert.deepEqual(parseBackup(raw),{save:null,capsule:a,races:emptyBook()})
  const tampered=JSON.parse(raw)
  tampered.races.records[1]={id:'garden',time:-1}
  assert.equal(parseBackup(JSON.stringify(tampered)),null)
})
