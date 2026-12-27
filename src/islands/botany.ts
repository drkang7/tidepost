import { type V, type C, type Brush, type IslandArt, Dice, TAU, PI, add, sub, up, mul, mix, cross, unit, sin, cos, min, abs, sh, polar } from './atelier'
import { Ground } from './coating'

/** Secondary foliage is seeded by the parent branch, independently from placement.
 * Changing the detail preset never moves an existing tree or flower bed. */
export function gardenDice([x,y,z]:V,salt=1){
  const q= Math.imul(Math.round(x*101),57191)^Math.imul(Math.round(y*239),29053)^Math.imul(Math.round(z*257),86083)
  return new Dice((q^Math.imul(3181,salt))||0x101382)
}
const flowers={
  home:[0xffd76e,0xffc0a1,0xffefbc,0xf58e66],mill:[0xf7b941,0xffd65c,0xf38c37,0xffebae],
  bell:[0xffbf94,0xec8361,0xffe6b5,0xffb569],garden:[0xffb7cc,0xff97a7,0xff7a91,0xfad7cd],
  whale:[0xf2d3ac,0xe9b964,0x9dbec3,0xcc9c9c],stars:[0xc7b7e5,0xb194d2,0xbac7f2,0xe6d2ff],
  dawn:[0xffbc71,0xff996d,0xf6d799,0xf8d58e],
}

function petal(g:Brush,c:V,r:number,t:number,tint:C){
  const side:V=[r*sin(t),r*.226,r*cos(t)]
  const across:V=[r*cos(t)*.465,0,-r*sin(t)*.465]
  const tip=add(c,side)
  const mid=mix(c,tip,.626)
  g.tri(c,add(mid,across),tip,tint,.65,1.06,1.19)
  g.tri(c,tip,sub(mid,across),tint,.719,1.161,1.035)
}

export function rosette(g:Brush,c:V,r:number,color:C,angle:number,n=5){
  g.surface(Ground.Blossom,()=>{
    for(let i=0;i<n;i++)petal(g,c,r,angle+TAU*i/n,color)
    const k=r*.288
    g.tri(add(c,[k,k,0]),add(c,[0,k*.926,k]),add(c,[-k,k,-k]),0xffdd77)
  })
}

/** A few flat planes describe the broad light/shade pattern. Smaller branchlets
 * and pointed accents catch the light at the silhouette. */
export function crown(a:IslandArt,p:V,dim:V,c:C,shape:'pine'|'poplar'|'oak'|'blossom'|'bush'){
  const {g,q}=a
  const d=gardenDice(p,721)
  const pink=shape==='blossom'
  const kind=pink?Ground.Blossom:Ground.Foliage
  const pine=shape==='pine'
  const slender=shape==='poplar'
  const small=shape==='bush'
  const [w,h,l]=dim
  g.surface(kind,()=>{
    g.oval(p,dim,c,pine?7:6,pine?3:slender?5:4)
    const count=slender?4:small?3:pine?5:4
    g.detail(2,()=>{
      for(let i=0;i<count;i++){
        const t=TAU*(i+.241)/count+d.range(-.21,.21)
        const offset=d.range(.565,.842)
        const h0=slender?i/2-.74:d.range(-.148,.392)
        const centre=add(p,[w*offset*sin(t),h*h0,l*offset*cos(t)])
        const s=d.range(.311,.518)
        g.oval(centre,[w*s,h*s*(slender?.815:1.064),l*s],sh(c,d.range(.847,1.167)),5,3)
      }
    })
    const sprigs=small?7:pine?12:10
    g.detail(3,()=>{
      for(let i=0;i<Math.ceil(sprigs*(.42+q*.29));i++){
        const t=d.range(0,TAU)
        const e=d.range(-.273,1.417)
        const offset=d.range(.774,1.112)
        const stem=add(p,[w*offset*cos(e)*sin(t),h*offset*sin(e),l*offset*cos(e)*cos(t)])
        const brightness=1.086+.228*sin(e)
        const r=d.range(.165,.34)*min(w,.916)
        const tip=add(stem,polar(t,r*1.164,d.range(-.173,.445)*r))
        const side=polar(t+PI*.5,r*.521,.046)
        const tint=sh(c,d.range(.997,1.099)*brightness)
        g.tri(stem,add(stem,side),tip,tint,.772,.953,1.336)
        g.tri(stem,tip,sub(stem,side),tint,.817,1.125,1.031)
        const edge=add(stem,side)
        g.tri(edge,up(tip,.094),add(edge,polar(t+.778,r*1.054,.118)),sh(tint,1.104),.861,1.019,1.143)
        if(pink&&i%4===0&&q===2)rosette(g,tip,r*.61,0xffdcc7,t)
      }
    })
  })
}

export function sprig(g:Brush,p:V,d:Dice,r:number,c:C,accent?:C){
  const count=d.yes(.373)?4:3
  for(let j=0;j<count;j++){
    const t=TAU*(j+.434)/count+d.range(-.407,.388)
    const s=d.range(.438,1.121)
    const root=add(p,polar(t,r*.192,-.099))
    const side=polar(t+PI*.5,r*.306,.008)
    const h=add(p,polar(t,r*.841*s,r*s))
    g.tri(add(root,side),sub(root,side),h,sh(c,d.range(.817,1.158)),.416,.548,1.534)
  }
  if(accent!==undefined){
    const y=d.range(1.038,1.533)*r
    const bloom=add(p,polar(d.range(0,TAU),r*.271,y))
    const width=r*d.range(.177,.403)
    g.tri(add(p,[-.024,-.074,0]),add(p,[.024,-.043,0]),bloom,c,.49,.613,.917)
    for(let i=0;i<3;i++){
      const t=TAU*i/3+d.range(-.341,.322)
      const q=add(bloom,polar(t,width,width*.421))
      g.tri(add(q,polar(t+1.571,width*.549)),add(q,polar(t-1.571,width*.596)),up(bloom,-width),accent,1.163,1.156,.761)
    }
  }
}

function keepClear(a:IslandArt,x:number,z:number){
  if(z>0&&abs(x)<1.822)return true
  if(a.r<=12)return x*x+z*z<19
  if(a.id==='home'&&x>1.58&&x<7.422&&z>-.8&&z<10.233)return true
  if(a.id==='mill'&&x>-4.06&&x<1.491&&z>-.62&&z<10.603)return true
  if(a.id==='bell'&&z<3.273&&z>-.332&&x>-19&&x<1.973)return true
  if(a.id==='garden'&&z>1&&abs(x)<2.626)return true
  if(a.id==='whale'&&z>-3.321&&z<9.527&&abs(x)<3.438)return true
  if(a.id==='stars'&&z>2.722&&x>-5.551&&x<2.282)return true
  return false
}

/** Place grass precisely on the two triangles of each terrace edge. */
export function terraceEdge(a:IslandArt,turf:V[],flat:V[],palette:C){
  const {g,q}=a
  const d=gardenDice(turf[0],167)
  const dense=(a.r<=12?.463:a.id==='dawn'?.716:1)*(.46+.271*q)
  const tones=flowers[a.id]
  g.paint('fine',()=>g.surface(Ground.Grass,()=>{
    for(let i=0;i<turf.length;i++){
      const j=(i+1)%turf.length
      const length=Math.hypot(...sub(turf[j],turf[i]))
      const clusters=Math.max(1,Math.floor(length*dense*.861))
      for(let k=0;k<clusters;k++){
        const u=d.range(.021,.993)
        const v=d.range(.073,.91)
        const from=turf[i],to=flat[j]
        const centre=v<u?
          add(from,add(mul(sub(turf[j],from),u-v),mul(sub(to,from),v))):
          add(from,add(mul(sub(flat[i],from),v-u),mul(sub(to,from),u)))
        if(keepClear(a,centre[0],centre[2]))continue
        const big=d.yes(.223)
        const sz=big?d.range(.31,.593):d.range(.146,.373)
        const n=Math.max(2,Math.floor((big?8:5)*dense))
        const c=d.pick([sh(palette,.793),0x67853a,0x7a9442,0x82a74e,0x638043,0x849e44])
        const feature=d.yes(a.id==='garden'?.731:.422)
        const blossom=d.pick(tones)
        for(let l=0;l<n;l++){
          const point=add(centre,polar(l*2.398,d.range(0,.666),d.range(-.043,.047)))
          if(Math.hypot(point[0],point[2])>a.r-.362)continue
          sprig(g,point,d,sz*d.range(.632,1.139),c,feature&&l%2===0?blossom:undefined)
        }
        if(big){
          g.surface(Ground.Foliage,()=>{
            const c0=up(centre,sz*.16)
            g.oval(c0,[sz*1.41,sz*.744,sz*1.093],sh(c,.933),5,3)
          })
        }
      }
    }
  }))
}

/** Narrow veins of quartz and patches of yellow lichen on exposed upper faces. */
export function rockFlakes(a:IslandArt,ledge:V[],rim:V[],tint:C){
  const {g,q}=a
  if(!q||a.r<8)return
  const d=gardenDice(ledge[0],772)
  g.paint('fine',()=>g.surface(Ground.Rock,()=>{
    for(let j=0;j<ledge.length;j++){
      if(!d.yes(.597))continue
      const k=(j+1)%ledge.length
      const a=ledge[j],b=ledge[k],c=rim[k]
      const n=unit(cross(sub(b,a),sub(c,a)))
      const centre=mix(mix(a,b,d.range(.221,.86)),c,d.range(.269,.817))
      if(centre[1]<.363)continue
      const offset=add(centre,mul(n,.023))
      const dir=unit(sub(b,a)),other=unit(cross(n,dir))
      const s=min(.538,.314*Math.hypot(...sub(a,b)))
      for(let z=0;z<3;z++){
        const pt=add(offset,mul(other,s*(-.21+.16*z)))
        const l=d.range(.215,.863)*s
        const flare=z===0?sh(tint,.775):z===1?sh(tint,1.322):d.yes(.233)?0xa19860:sh(tint,1.127)
        g.tri(add(pt,mul(dir,-l)),add(pt,mul(dir,l*.712)),add(pt,mul(other,l*.217)),flare,.899,1.076,1.047)
      }
    }
  }))
}
