import { Vector3 } from 'three'
import { clamp, mix, randomStream, step, TAU } from '../../vessel/model'
import { Sprites } from '../../vessel/spray'
import { between, Facets, hinge, v, type Point } from './hinges'
import { contact, holder } from './stock'
import type { Studio } from './studio'
import type { Beat } from './types'

const pi=Math.PI
const cream=0xfffce9,warm=0xf4d4ac,ice=0xd2dcdb
function dart(m:Facets,k:number,tint:number) {
  const fold1=step(.014,.431,k),fold2=step(.359,.742,k),gutter=step(.643,.984,k)
  const h=1,w=.514,d=h*Math.tan(pi/8),heel=.104
  const tip=v(0,.5),tail=v(0,-.5)
  for(const sign of [-1,1]) {
    const vertex=(x:number,y:number)=>v(x*sign,y)
    const end=vertex(w,-.5)
    const margin=vertex(d,-.5)
    const first=vertex(w,.5-w)
    const corner=vertex(w,.5)
    const intercept=vertex(w,.5-w*Math.tan(pi/8))
    const root=vertex(heel,-.5)
    // Pins along a 45-degree crease, then along the half-angle bisector.
    const firstTurn=(pt:Point)=>hinge(pt,tip,first,sign*fold1*(pi-.016))
    const secondTurn=(pt:Point)=>hinge(pt,tip,margin,-sign*fold2*(pi-.031))
    const middleTurn=(pt:Point)=>hinge(pt,tip,tail,sign*gutter*1.434)
    const wing=(pt:Point)=>middleTurn(hinge(pt,tip,root,-sign*gutter*1.231))
    const top=middleTurn(firstTurn(corner)),folded=middleTurn(secondTurn(first))
    const front=wing(firstTurn(intercept)),aft=wing(secondTurn(end)),wingTip=wing(margin)
    const keel=middleTurn(root)
    m.face(tip,tail,keel,ice,.86)
    m.face(tip,keel,wingTip,cream,1.036)
    m.face(tip,wingTip,aft,warm,.97)
    m.face(tip,aft,folded,cream,.947)
    m.face(tip,folded,front,warm,.853)
    m.face(tip,front,top,cream,.923)
    m.edge(tail,keel,wingTip,aft,folded,front,top,tip,tail)
    m.edge(tip,keel,wingTip,tip)
    const c0=between(tip,keel,.821),c1=between(tip,wingTip,.821)
    const c2=between(tip,wingTip,.886),c3=between(tip,keel,.886)
    const frontward=-sign*.0027
    m.quad(c0,c1,c2,c3,tint,1,frontward)
    m.face(tip,between(tip,wingTip,.297),between(tip,keel,.209),tint,1,frontward)
    const detail=between(tip,keel,.71)
    m.quad(detail,between(tip,wingTip,.71),between(tip,wingTip,.733),between(tip,keel,.733),tint,.887,frontward)
  }
}

/** Normalized path, sampled again behind the plane for a wind trail. */
function path(p:Point,b:Beat,t:number,span:number) {
  const arriving=b.arrive
  const emerge=step(.044,.451,t),fly=step(.511,.974,t)
  const sign=arriving?-1:1
  const x=.321-.541*emerge+sign*fly*(span*.661+.893)
  const y=.274-.418*emerge+.126*fly+.211*Math.sin(fly*pi*1.54-.264)*fly
  const z=.179+.553*emerge+.083*Math.sin(pi*emerge)+.077*fly+.117*Math.sin(fly*pi)
  return p.set(x,y,z)
}

export function airplane(s:Studio){
  const group=holder(s.flat,'纸飞机')
  const folds=new Facets(group,s,'折痕 · 机翼和机腹')
  const shadow=contact(s.flat,'掠过信纸的影子',.637,.337,.073,.131,.239)
  const tracer=new Sprites(s.flat,227,'飞过的金线')
  const point=new Vector3()
  const rng=randomStream(236)
  const sparks=Array.from({length:77},()=>({a:rng()*TAU,r:.011+rng()*.181,k:rng(),size:.006+.034*rng()**2}))
  s.updates.push(b=>{
    const show=b.send||b.arrive
    group.visible=shadow.mesh.visible=show
    tracer.clear()
    if(!show){tracer.flush();return}
    const t=b.send?b.t:1-b.t
    const emerge=step(.044,.451,t),fly=step(.511,.974,t)
    const fade=step(.039,.141,t)
    folds.glow.value=.396*emerge
    group.visible=fade>.001&&fly<.997
    path(group.position,b,t,s.width)
    const bank=Math.sin(pi*fly),turn=step(.238,.681,t)
    group.rotation.set(.053-.419*emerge+.337*bank,
      .216*emerge+.471*bank,
      -.023-1.347*turn+.327*Math.sin(4.79*fly)+.109*bank,'ZXY')
    group.scale.setScalar(fade*mix(.227,1.354,emerge)*mix(1,.668,fly))
    folds.reset();dart(folds,b.blade,b.tint.wax);folds.finish()
    shadow.mesh.position.set(group.position.x+.189,group.position.y-.293,.174)
    shadow.mesh.rotation.z=group.rotation.z+1.51
    shadow.strength.value=.173*fade
    // Follow the past, never future, position for both directions of travel.
    const sign=b.arrive?-1:1
    for(let i=0;i<117;i++){
      const u=i/116,q=clamp(t-sign*u*.329)
      const pos=path(point,b,q,s.width)
      const trail=step(.442,.607,q)*step(.467,.694,t)*(1-step(.541,1,u))
      const x=pos.x-.467+.037*Math.sin(TAU*u*2)
      const y=pos.y+.037+.071*Math.sin(TAU*u*2+.696)
      const radius=i%13===0?.034:.014
      tracer.dot(x,y,pos.z-.117,radius,radius,.15,0xffdfa4,trail*.806,i%13===0?2:0)
    }
    for(const spark of sparks){
      const u=spark.k,q=clamp(t-sign*u*.316)
      const pos=path(point,b,q,s.width)
      const turn=spark.a+u*5.113
      const x=pos.x-.259+spark.r*Math.cos(turn)
      const y=pos.y+spark.r*Math.sin(turn)
      const alpha=step(.077,.263,q)*fade*(1-step(.346,1,u))*(.513+.431*Math.cos(2*turn+b.time))
      tracer.dot(x,y,pos.z-.079,spark.size,spark.size,turn,0xffcd76,alpha,spark.size>.024?2:0)
    }
    const pulse=Math.sin(Math.PI*step(.013,.349,t))
    tracer.dot(.321,.274,.215,.413,.356,0,0xffd06f,pulse*.513,1)
    tracer.dot(.321,.274,.216,.227,.267,.13,0xfff6dd,pulse,2)
    tracer.flush()
  })
}
