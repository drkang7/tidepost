import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,canonical,inline,parseLetter,pack,limits,postboat,islandView,climates} from '../src/mail/letter'
import {ports} from '../src/content/world'
import {clearance} from '../src/core/navigation'
import {distance} from '../src/core/math'

test('a portable letter round trips literal punctuation, markup and emoji without embedding executable tags',()=>{
  const x={...blank(),words:'小船 🚢\n</script><p>岸上 & 船上 3 > 2 <!-- \u2028 \u2029 “晚安”',to:'猫猫',from:'外婆'}
  const s=inline(pack({...x,extra:'private'} as typeof x))
  assert.doesNotMatch(s,/[<>&\u2028\u2029]|private/)
  assert.deepEqual(parseLetter(s),x)
  assert.deepEqual(parseLetter('\uFEFF'+pack(x)),x)
  assert.equal(parseLetter(''),null)
  assert.equal(parseLetter(JSON.stringify(x)),null)
  assert.equal(parseLetter(' '.repeat(limits.bytes)+pack(x)),null)
  assert.equal(parseLetter('{"format":"TIDEPOST","version":1}'),null)
})
test('only a bounded printable message and palette can enter the reader',()=>{
  const valid={...blank(),words:'月亮'}
  assert.deepEqual(canonical(valid),{...valid,to:'小船长',from:'海的另一边'})
  for(const patch of [{port:8},{port:1.5},{port:-1},{hue:undefined},{sky:'2'},{sky:4},{words:{}},
     {words:'a\u0000b'},{words:'\uD809'},{words:'\u202Eabc'},{words:'  '},{words:'a'.repeat(421)},{words:'a\n'.repeat(24)},
     {from:'波\n浪'},{to:'海'.repeat(19)}]){
    assert.equal(canonical({...valid,...patch}),null,JSON.stringify(patch))
  }
  const keep='猫'.repeat(420)
  assert.equal(parseLetter(pack({...valid,words:keep}))?.words,keep)
})
test('all twenty-eight invitation voyages reach the selected pier without a collision or campaign object',()=>{
  let longest=0
  for(const [port,p] of ports.entries()) for(const [sky,vista] of climates.entries()){
    const mail={...blank(),words:'一切顺风！',port,sky,hue:sky}
    const v=postboat(mail)
    assert.ok(clearance(v.boat)>6)
    let impacts=0
    v.emit=e=>{if(e.type==='bump')impacts++}
    for(let t=0;t<3600&&v.course;t++)v.update(1/60)
    assert.equal(impacts,0)
    assert.equal(v.near,p)
    assert.ok(distance(v.boat,p.dock)<11)
    assert.ok(Math.abs(v.day-vista.day)<.0001)
    longest=Math.max(longest,v.clock)
    for(const aspect of [.46,.82,1.13,16/9,2.26]){
      const pose=islandView(mail,aspect,1.38).pose!
      assert.ok(Number.isFinite(pose.fov)&&Number.isFinite(pose.eye.x)&&pose.eye.y>0)
    }
  }
  assert.ok(longest<25)
})
