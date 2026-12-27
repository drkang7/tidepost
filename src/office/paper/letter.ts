import type { Group } from 'three'
import { mix, step } from '../../vessel/model'
import { Bend, contact, grid, holder, rect } from './stock'
import type { Studio } from './studio'

const w=1.344,h=w*1.4,leaf=h/3
/** Three physical sheets hinged on two creases. Different hinge heights
 * leave enough room for the bottom fold to close over the top one. */
export function letter(s:Studio,pack:Group){
  const page=holder(pack,'三折信纸')
  const hinges=[holder(page,'下折痕',[0,-leaf*.5,.0057]),page,holder(page,'上折痕',[0,leaf*.5,.0023])]
  const panels:Bend[]=[]
  for(let i=-1;i<=1;i++){
    const sheet=grid('洒金信笺',w,leaf,[24,12],s.paint.letter,s.paint.plain,rect(w,h,0,-leaf*i))
    sheet.position.set(0,i*leaf*.5,-hinges[i+1].position.z)
    hinges[i+1].add(sheet)
    panels.push(new Bend(sheet))
  }
  const shadow=contact(pack,'信纸的底影',w+.014,h+.023,.024,.063,.47)
  s.updates.push(b=>{
    const phase=b.tuck,start=b.write?1-b.unfurl:0
    const top=step(.024,.272,phase)
    const bottom=step(.209,.451,phase)
    // Both printed folds face inwards once pressed. Stop submitting the
    // front ink pass as well, including any subpixel samples along a seam.
    s.paint.letter.visible=bottom<1
    const line=step(.281,.579,phase)
    const up=step(.267,.557,phase),insert=step(.624,.927,phase)
    const raise=Math.sin(step(.265,.637,phase)*Math.PI)
    const lower=step(.521,.624,phase)
    const folded=step(.023,.451,phase)
    const flight=b.sail?step(.086,.37,b.t):0
    page.position.set(-.073*(1-line)+start*.314,-.078*(1-up)+.923*(up-insert)-.009*insert-.206*start,
      mix(.089,.0112,lower)+.168*raise+.162*start+.058*flight)
    page.rotation.set(-.071*raise,.041*raise,.224*(1-line)+.346*start)
    page.scale.setScalar(1-.123*start)
    hinges[2].rotation.x=Math.PI*top+.021*Math.sin(top*Math.PI)
    hinges[0].rotation.x=-Math.PI*bottom-.024*Math.sin(bottom*Math.PI)
    for(let i=0;i<3;i++) {
      const section=i-1
      const breeze=1.06+Math.sin(b.time*.91)*.073*Math.sin(b.t*Math.PI)
      const amount=(1-step(.016,.204,phase))*(.012*breeze+.052*start+.051*flight)
      panels[i].deform(amount,(x,y,z,k,a)=>{
        const u=2*x/w,v=2*(y+section*leaf)/h
        const corner=Math.pow(Math.abs(u*v),3)*.704
        const fiber=.113*Math.sin(u*3.751+v*1.671)+.069*Math.cos(v*12.56)
        const height=.24*u*u+.184*v*v+corner+fiber
        const distance=section===0?leaf*.5-Math.abs(y):leaf*.5+y*section
        const joined=step(0,.196,distance)
        const free=section===0?joined:joined*joined
        a.setXYZ(k,x,y,z+amount*height*free)
      })
    }
    shadow.mesh.position.set(page.position.x+.026,page.position.y-.019,.066)
    shadow.mesh.rotation.z=page.rotation.z
    shadow.mesh.scale.y=1-.637*folded
    shadow.strength.value=(s.cast?.256:.54)*(1-step(.32,.56,phase))*(1-flight)
  })
  return page
}
