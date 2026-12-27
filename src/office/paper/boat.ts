import { Group, Vector3 } from 'three'
import { mix, step } from '../../vessel/model'
import { between, Facets, hinge, squash, v, type Point } from './hinges'
import { contact, holder } from './stock'
import type { Studio } from './studio'
import type { Beat } from './types'

const pi=Math.PI,a=.672,b=.9408,extra=b-a
const diamond=a/Math.SQRT2,X=v(1,0),Y=v(0,1)
const signs=[-1,1],milk=0xfffff7,pale=0xf9e7c9,crease=0xe0bc81

/** Fold one printed sheet in half, tuck its corners, then raise and turn
 * the two cuffs. The UVs remain on the same fibres throughout. */
function hat(m:Facets,t:number) {
  const first=step(.018,.174,t)
  const corner=step(.159,.271,t)
  const cuff=step(.238,.31,t)
  const tuck=step(.299,.347,t)
  const transform=(p:Point,front:number)=>{
    const q=p.clone().applyAxisAngle(X,front===1?pi*first:0)
    q.y+=first*a
    q.z+=front*.0019*first
    return q
  }
  type Pin={at:Point;uv:Point}
  const pin=(x:number,y:number,side:number):Pin=>{
    const p=v(x,side*y)
    return {at:transform(p,side),uv:v(.5+x/(2*a),.5+side*y/(2*b))}
  }
  function tri(l:Pin,r:Pin,c:Pin,reverse:boolean){
    const det=(r.uv.x-l.uv.x)*(c.uv.y-l.uv.y)-(r.uv.y-l.uv.y)*(c.uv.x-l.uv.x)
    if((det<0)!==reverse){const temp=l;l=r;r=temp}
    m.face(l.at,r.at,c.at,0xffffff,1,.00087,l.uv,r.uv,c.uv)
  }
  for(const reverse of [false,true]){
    if(reverse)m.reverse()
    for(const side of signs)for(const sign of signs){
      const t=pin(0,0,side),l=pin(sign*a,a,side),f=pin(0,a,side),q=pin(sign*a,0,side)
      const e=pin(sign*a,b,side),mid=pin(sign*(a-extra),b,side),inner=pin(0,b,side)
      const dir=sign*side
      q.at=hinge(q.at,t.at,l.at,(pi-.012)*corner*dir)
      for(const vertex of [e,mid,inner])vertex.at=hinge(vertex.at,f.at,l.at,-(pi-.043)*cuff*dir)
      e.at=hinge(e.at,l.at,mid.at,(pi-.033)*dir*tuck)
      tri(t,l,f,reverse);tri(t,l,q,reverse)
      tri(f,l,mid,reverse);tri(f,mid,inner,reverse);tri(l,e,mid,reverse)
      if(!reverse&&side>0){
        m.edge(t.at,q.at,l.at,e.at,mid.at,inner.at)
        if(cuff>.21)m.edge(l.at,f.at)
      }
    }
  }
}

function pinch(m:Facets,size:number,k:number,tint:number) {
  const {tip,corner,rim}=squash(size,k*pi*.25)
  for(const side of signs)for(const sign of signs) {
    const outer=corner(sign),base=rim(side)
    m.face(tip,outer,base,milk,.969+.029*side)
    const width=.119*size/a
    const off=side*sign*.0016
    const p=between(base,tip,width/size),q=between(outer,tip,width/size)
    m.quad(outer,base,p,q,pale,.996,off)
    const c=between(p,base,.154),d=between(q,outer,.154)
    m.quad(p,c,d,q,tint,.91,off*1.53)
    m.edge(tip,outer,base,tip)
  }
}
function triangle(m:Facets,t:number,tint:number) {
  const angle=(pi-.009)*t
  const q=diamond
  const top=v(0,q)
  for(const side of signs) {
    const centre=v(0,0,.0019*side)
    const flap=v(0,-q*Math.cos(angle),side*(q*Math.sin(angle)+.0013))
    for(const sign of signs) {
      const corner=v(sign*q,0)
      m.face(top,centre,corner,milk,.893)
      m.face(centre,flap,corner,milk,.993)
      const band=between(flap,centre,.174),edge=between(corner,centre,.174)
      m.quad(flap,corner,edge,band,pale,1,.0012*side)
      m.quad(band,edge,between(edge,corner,.157),between(band,flap,.157),tint,.931,.002*side)
      m.edge(top,corner,flap,centre)
    }
  }
}

/** Split the winged letter at the centre crease. Each half lies exactly on
 * its triangular panel and follows that panel as the pocket opens out. */
function blazon(m:Facets,tip:Point,keel:Point,corner:Point,amount:number,tint:number){
  const scale=.169*amount
  for(const side of signs){
    const dot=(x:number,y:number)=>{
      const u=side*x*scale,v1=.126+y*scale
      const v2=(tip.y*(1-Math.abs(u/corner.x))-v1)/(tip.y-keel.y)
      return v(u,v1,v2*keel.z+.0037)
    }
    const stroke=(x:number,y:number,u:number,v:number,w:number)=>{
      const r=Math.hypot(u-x,v-y),dx=(y-v)*w/r,dy=(u-x)*w/r
      m.quad(dot(x-dx,y-dy),dot(x+dx,y+dy),dot(u+dx,v+dy),dot(u-dx,v-dy),tint,1.137)
    }
    stroke(0,.233,.369,.233,.022)
    stroke(.368,.247,.368,-.239,.022)
    stroke(0,-.226,.371,-.226,.022)
    stroke(.368,.218,0,-.023,.021)
    for(let i=0;i<3;i++)stroke(.473,.091-i*.106,.814-i*.094,.11-i*.106,.024)
  }
}

function bow(m:Facets,t:number,tint:number) {
  const pull=step(.591,.676,t),pop=step(.675,.763,t)
  const hollow=step(.678,.811,t)*.0216
  const angle=pi*.25-hollow
  const {tip,rim,corner}=squash(diamond,angle)
  const spread=step(.696,.779,t)
  for(const side of signs){
    const keel=corner(side).applyAxisAngle(Y,-.5*pi)
    for(const sign of signs){
      const creasePoint=rim(sign).applyAxisAngle(Y,.5*pi)
      const outer=pull<1?hinge(tip,creasePoint,keel,-sign*pi*pull):
        v(2*creasePoint.x,-tip.y)
      const fold=between(creasePoint,outer,.5)
      const turned=hinge(outer,fold,keel,sign*side*pi*.914*pop)
      m.face(tip,creasePoint,keel,milk,.946+.047*sign)
      m.face(creasePoint,fold,keel,pale,.977)
      m.face(fold,turned,keel,milk,.964)
      m.edge(tip,creasePoint,fold,turned,keel,tip)
      if(spread>0) {
        const hood=between(keel,turned,.203)
        const eye=between(hood,v(0,keel.y+.256,.281*side),spread)
        const end=between(turned,v(.754*sign,.113,.012*side),spread)
        const foot=between(fold,v(.456*sign,-.284,.118*side),spread)
        const mid=between(eye,end,.5)
        mid.y-=.024*spread
        m.face(turned,fold,end,pale,.883)
        m.face(foot,fold,end,milk,.948)
        m.face(foot,keel,fold,pale,.881)
        m.face(foot,keel,mid,milk,.981)
        m.face(keel,eye,mid,milk,.938)
        m.face(foot,mid,end,milk,1.027)
        m.face(eye,keel,between(keel,tip,.44*spread),pale,.744)
        const stripe=(start:Point,finish:Point,low1:Point,low2:Point)=>{
          const a=between(start,low1,.069),b=between(finish,low2,.069)
          const c=between(finish,low2,.163),d=between(start,low1,.163)
          for(const v of [a,b,c,d])v.z+=side*.0037
          m.quad(a,b,c,d,tint,.951)
          const e=between(a,d,.504),f=between(b,c,.504)
          m.edge(e,f)
        }
        stripe(eye,mid,keel,foot);stripe(mid,end,foot,foot)
        m.edge(end,mid,eye,keel,foot,end)
        if(side>0){
          const a=between(keel,mid,.217),b=between(keel,mid,.763)
          m.edge(a,b)
        }
      }
    }
  }
  if(pop>.003){
    const front=corner(1).applyAxisAngle(Y,-.5*pi),back=corner(-1).applyAxisAngle(Y,-.5*pi)
    const left=rim(-1).applyAxisAngle(Y,.5*pi),right=rim(1).applyAxisAngle(Y,.5*pi)
    m.face(left,front,back,crease,.734);m.face(right,back,front,crease,.734)
    if(spread>.005)blazon(m,tip,front,right,spread,tint)
  }
}
export function foldBoat(s:Studio,page:Group){
  const carrier=holder(s.flat,'折纸船 · 起风')
  const body=holder(carrier,'船身')
  const printed=new Facets(body,s,'折纸船 · 对折和押角',true)
  const plain=new Facets(body,s,'折纸船 · 撑起与展舟')
  const shadow=contact(s.flat,'纸船下的倒影',1.442,.628,.251,.217,.367)
  const shift=new Vector3()
  s.updates.push((b:Beat)=>{
    const t=b.t,show=b.sail&&t>.002
    carrier.visible=shadow.mesh.visible=show
    // The hidden sheet cannot accidentally show through a closed envelope
    // when the incoming packet is briefly edge-on to the camera.
    page.visible=!show&&b.close<.995
    if(!show)return
    const first=step(.018,.174,t),lift=step(.024,.217,t)
    const squash1=step(.348,.432,t),reverse=step(.43,.514,t),squash2=step(.514,.594,t)
    const open=step(.591,.775,t),flight=step(.731,.978,t)
    const float=b.still?0:Math.sin(b.time*1.983)
    const tint=b.tint.wax
    plain.glow.value=step(.681,.883,t)*(.946+.049*float)
    printed.node.visible=false;printed.lines.visible=false;plain.node.visible=false;plain.lines.visible=false
    let turn=0
    if(t<.348){
      printed.reset();hat(printed,t);printed.finish()
    }else{
      plain.reset()
      if(t<.432){
        pinch(plain,a,squash1,tint);turn=pi*.5*squash1
      }else if(t<.514)triangle(plain,reverse,tint)
      else if(t<.594){
        pinch(plain,diamond,squash2,tint);turn=-pi*.5*squash2
      }else bow(plain,t,tint)
      plain.finish()
    }
    body.rotation.y=turn
    const bob=.021*float*flight
    const keel=step(.579,.859,t)
    shift.set(.006+.082*Math.sin(pi*lift)+.037*flight,.031-.334*(first-squash1)
      -.229*(reverse-squash2)-.348*keel,.194+.388*lift+.114*first-.169*squash1+.326*keel+.089*flight+bob)
    carrier.position.copy(shift)
    carrier.rotation.set(.051*lift+1.086*keel,.126*lift+.071*open+.124*flight,
      .055+.087*lift-.183*open+.094*flight+.033*float*flight,'YXZ')
    const size=1+.181*squash1+.193*squash2-.107*open+.189*flight
    carrier.scale.setScalar(size)
    shadow.mesh.position.set(shift.x+.079,shift.y-.196,.17)
    shadow.mesh.scale.set(mix(1,.813,squash1)+.319*open,.87+.26*lift,1)
    shadow.strength.value=.24*lift*(1-.447*flight)
  })
}
