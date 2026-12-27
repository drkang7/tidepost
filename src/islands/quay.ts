import {type V, type C, IslandArt, Brush, PI, TAU, add, up, mix, sub, sin, cos, sh, polar, pigment as P} from './atelier'
import {stairs} from './land'
import {Ground} from './coating'
import {freight,seal} from './freight'

const flags=[P.coral,P.ochre,0x6fbdb6,P.ivory,P.teal]
const colours = {home:P.red,mill:P.ochre,bell:0xd2583b,garden:0xe68387,whale:0x377bae,stars:0x446397,dawn:0x3ba297}

/** A folded envelope appears on the quayside, on the post office and on its pillar box. */
export function letter(g:Brush,p:V,w:number,c:C=P.pearl,edge:C=P.red){
  g.at(p,0,()=>{
    const h=w*.31, a=w*.5
    g.block([0,0,0],[w,2*h,w*.057],c)
    const line=w*.027
    g.rope([[-a,h,w*.033],[0,-h*.22,w*.04],[a,h,w*.033]],line,edge)
    g.tube([-a,-h,w*.033],[-w*.182,0,w*.034],line,edge,4)
    g.tube([a,-h,w*.033],[w*.182,0,w*.034],line,edge,4)
    g.oval([0,-h*.145,w*.054],[w*.076,w*.076,w*.036],edge,8,4)
    if(w>.531)g.detail(3,()=>{
      g.arc([0,-h*.145,w*.084],w*.048,w*.006,sh(edge,.767),'z',10)
      g.tri([-w*.464,-h*.821,w*.032],[-w*.432,.732*h,w*.032],[-w*.281,-.031*h,w*.032],sh(c,.949))
      g.tri([w*.467,-h*.823,w*.032],[w*.433,.732*h,w*.032],[w*.281,-.031*h,w*.032],sh(c,.954))
    })
  })
}

export function bunting(g:Brush,a:V,b:V,sag=.54,step=.93,scale=1){
  const length=Math.hypot(...sub(b,a))
  const n=Math.max(2,Math.round(length/step))
  const pt=(k:number)=>up(mix(a,b,k),-4*sag*k*(1-k))
  for(let i=0;i<n;i++){
    const l=pt(i/n),r=pt((i+1)/n)
    g.tube(l,r,.019*scale,P.rope,4)
    const tip=add(mix(l,r,.5),[-.18*scale,(-.51+.086*cos(i))*scale,.124*scale])
    const centre=add(mix(l,r,.5),[.03*scale,-.04*scale,.02*scale])
    g.surface(Ground.Bunting,()=>{
      g.tri(mix(l,r,.178),centre,tip,flags[i%flags.length],.83,.94,1.02)
      g.tri(centre,mix(l,r,.818),tip,flags[i%flags.length],1.06,.99,1.1)
    })
  }
}
export function coil(g:Brush,p:V,s=.42){
  let prev:V|undefined
  for(let i=0;i<=45;i++){
    const t=i*TAU/15
    const r=s*(1-.751*i/45)
    const next=add(p,[r*sin(t),s*(.104+.031*cos(t*.5)),r*cos(t)])
    if(prev)g.tube(prev,next,s*.096,sh(P.rope,.877+.117*cos(i*2.387)),5)
    prev=next
  }
  g.rope([add(p,[0,s*.093,s]),add(p,[-s*.461,s*.106,s*1.023]),add(p,[-s*.854,s*.107,s*.827])],s*.091,P.rope,5)
}

export function chest(g:Brush,p:V,s=1,c:C=P.oak){
  g.shade(p,s*1.16,s*.89)
  g.block(up(p,.4*s),[s,.8*s,s*.86],c)
  for(const sign of [-1,1]){
    g.block(add(p,[sign*.36*s,.403*s,0]),[.085*s,.84*s,.897*s],P.timber)
    g.block(add(p,[0,(.4+.31*sign)*s,0]),[1.011*s,.087*s,.898*s],P.board)
  }
  g.beam(add(p,[-.37*s,.104*s,.452*s]),add(p,[.37*s,.716*s,.452*s]),.066*s,.091*s,P.pine)
  g.detail(3,()=>g.at(p,0,()=>{
    for(let i=0;i<5;i++){
      const x=(i-2)*.198*s,u=.094*s,z=.436*s
      g.surface(Ground.Wood,()=>g.quad([x-u,.02*s,z],[x+u,.02*s,z],[x+u,.787*s,z],[x-u,.787*s,z],sh(c,.954+.088*sin(13*i)),.674,1.043))
    }
    for(const x of [-1,1])for(const t of [.091,.71]){
      const q:V=[x*.368*s,t*s,.481*s]
      g.block(q,[.104*s,.091*s,.036*s],P.iron)
      g.oval(add(q,[0,0,.023*s]),[.021*s,.021*s,.013*s],P.brass,5,3)
    }
    g.at([-.161*s,.564*s,.449*s],[0,0,-.076],()=>{
      g.block([0,0,0],[.248*s,.159*s,.021*s],P.ivory)
      for(let j=0;j<3;j++)g.block([-.026*s,(j-1)*s*.032,.013*s],[.141*s,.009*s,.007*s],P.timber)
      g.block([.074*s,.018*s,.015*s],[.042*s,.047*s,.009*s],P.red)
    })
  }))
}
export function barrel(g:Brush,p:V,s=1){
  g.shade(p,s*.75,s*.75)
  g.at(p,0,()=>{
    g.lathe([0,0,0],[[0,.35*s],[.46*s,.416*s],[.98*s,.35*s]],P.board,10)
    for(const t of [.11,.74]){
      g.cyl([0,s*t,0],s*.401,s*.082,P.iron,10)
    }
    g.cyl([0,s*.98,0],s*.324,s*.027,P.oak,8)
    g.detail(3,()=>{
      for(let i=0;i<10;i++){
        const theta=TAU*i/10
        g.rope([polar(theta,.351*s),polar(theta,.421*s,.461*s),polar(theta,.351*s,.979*s)],s*.01,P.timber,4)
        if(i%2===0)for(const y of [.152,.782])g.oval(polar(theta,.403*s,y*s),[.019*s,.018*s,.019*s],P.brass,5,3)
      }
      g.arc([0,.93*s,0],.368*s,.029*s,P.iron,'y',10)
      g.cyl([.194*s,1.009*s,0],.046*s,.031*s,P.dark,6)
    })
  })
}

export function lantern(g:Brush,p:V,s=1,skin:C=P.slate){
  g.glow(p,1.916*s,1.024)
  g.at(p,0,()=>{
    g.cyl([0,-.3*s,0],.255*s,.094*s,skin,6,.221*s)
    g.paint('lantern',()=>g.cyl([0,-.22*s,0],.187*s,.46*s,0xffffff,6,.258*s))
    for(let i=0;i<3;i++){
      const t=i*TAU/3
      g.tube([.195*s*sin(t),-.22*s,.195*s*cos(t)],[.265*s*sin(t),.258*s,.265*s*cos(t)],.025*s,skin,4)
    }
    g.cyl([0,.22*s,0],.34*s,.18*s,skin,6,.103*s)
    g.cyl([0,.38*s,0],.068*s,.102*s,P.brass,5)
  })
}
export function lamppost(g:Brush,p:V,s=1,skin:C=P.slate){
  g.at(p,0,()=>{
    g.silhouette(()=>g.cyl([0,-.21,0],.139*s,2.9*s,skin,7,.078*s))
    g.cyl([0,0,0],.21*s,.37*s,skin,8,.185*s)
    g.cyl([0,.33*s,0],.18*s,.096*s,P.brass,8)
    g.cyl([0,2.46*s,0],.12*s,.145*s,P.brass,8)
    lantern(g,[0,2.86*s,0],1.07*s,skin)
  })
}
export function lifeRing(g:Brush,p:V,s=.44){
  for(let i=0;i<4;i++){
    const theta=i*PI/2
    g.arc(p,s,.216*s,P.coral,'z',5,theta+.196,theta+PI/2-.185)
    g.arc(p,s,.235*s,P.ivory,'z',2,theta-.20,theta+.20)
    g.detail(3,()=>{
      const point=(t:number,r:number)=>add(p,[cos(t)*s*r,sin(t)*s*r,.074*s])
      g.rope([point(theta,1.184),point(theta+.302,1.306),point(theta+.77,1.273),point(theta+1.291,1.293),point(theta+PI/2,1.177)],s*.042,P.rope,5)
    })
  }
}
export function mailbox(g:Brush,p:V,s=1,c:C=P.red){
  g.shade(p,s*.947,s*.947)
  g.at(p,0,()=>{
    g.cyl([0,0,0],.42*s,.14*s,P.slate,10)
    g.silhouette(()=>g.cyl([0,.14*s,0],.356*s,1.36*s,c,16))
    g.cyl([0,.21*s,0],.37*s,.07*s,P.slate,12)
    g.lathe([0,0,0],[[1.405*s,.409*s],[1.488*s,.414*s],[1.577*s,.332*s],[1.657*s,.169*s],[1.691*s,.031*s]],c,16)
    g.cyl([0,1.408*s,0],.411*s,.022*s,P.brass,16)
    g.block([0,1.224*s,.35*s],[.432*s,.129*s,.072*s],P.ink)
    g.block([0,1.304*s,.371*s],[.486*s,.067*s,.127*s],P.brass)
    letter(g,[0,.869*s,.355*s],.372*s)
    g.detail(3,()=>{
      for(const y of [.357,1.059])g.arc([0,s*y,0],.359*s,.014*s,sh(c,.732),'y',16)
      g.block([0,.562*s,.353*s],[.219*s,.168*s,.036*s],P.brass)
      g.oval([0,.581*s,.376*s],[.029*s,.033*s,.018*s],P.ink,7,4)
      g.block([0,.541*s,.373*s],[.028*s,.046*s,.021*s],P.ink)
      g.block([0,1.21*s,.399*s],[.301*s,.026*s,.039*s],P.ivory)
      for(const t of [-1,1])for(const k of [.48,.944]){
        g.cyl([t*.243*s,k*s,.254*s],.031*s,.111*s,P.brass,6)
      }
    })
  })
}

function pierBanner(a:IslandArt,p:V,c:C){
  const {g}=a
  g.cyl(up(p,-.12),.088,4.84,P.timber,8,.053)
  g.cyl(up(p,4.43),.09,.27,P.brass,6)
  g.oval(up(p,4.77),[.136,.131,.136],P.gold,7,4)
  const flag=a.motion('mail pennant',up(p,4.49),b=>{
    const n=8
    const l:V[]=[],h:V[]=[]
    for(let i=0;i<=n;i++){
      const f=i/n
      const y=-.35*f+.16*sin(f*5.48)
      const z=.27*sin(f*6.1)
      h.push([-2.23*f,y,z])
      l.push([-2.23*f,y-1.01+.74*f,z-.06*f])
    }
    b.surface(Ground.Pennant,()=>b.stitch(l,h,[P.ivory,c,c,c,P.ivory,c,c,c],.93,1,false))
    b.tube([0,.1,0],[0,-1.07,0],.042,P.rope,4)
  })
  a.animate((time,_delta,_night,lit,wind)=>{
    const mill=a.id==='mill',k=a.kindleAge
    const breeze=mill&&k>=0?.63*Math.max(0,sin((k-.355)*1.015)):0
    const drag=mill?1-lit:0
    flag.rotation.y=.14+.158*sin(time*2.1)+.065*sin(time*5.73)+breeze*.479
    flag.rotation.z=-.046+.092*sin(time*2.64+wind)+.061*wind+.43*drag-breeze*.156
    flag.scale.x=.923+.052*sin(time*5)+.071*wind-.154*drag+breeze*.31
  })
}

export function quay(a:IslandArt,landHeight=2.65){
  const {g,q,r}=a
  const color=colours[a.id]
  const end=r+5
  const start=r*.849
  const join=r+1.2
  const y=1.35
  const railColor=P.timber
  function deck(z1:number,z2:number,w:number){
    const n=Math.round((z2-z1)/(q?.37:.52)),d=(z2-z1)/n
    g.block([0,y-.194,(z1+z2)*.5],[w-.037,.066,z2-z1],P.dark)
    for(let i=0;i<n;i++){
      const z=z1+(i+.5)*d
      g.surface(Ground.Wood,()=>g.block([0,y-.09,z],[w+.06*sin(i*5.83),.18,d-.012],sh(0xb37951,1+.063*cos(i*21))))
      if(q===2&&i%2===0){
        for(const side of [-1,1])for(const x of (w>5?[w*.5-.285,1.324]:[w*.5-.285])){
          g.cyl([side*x,y+.003,z],.029,.009,P.iron,6)
          g.cyl([side*x,y+.013,z],.016,.003,P.brass,5)
        }
      }
      if(q&&i%3===1)g.detail(3,()=>{
        const x=w*.33*sin(i*8.023)
        g.oval([x,y+.003,z],[.123,.004,.032],0x905534,9,3)
        g.oval([x-.023,y+.007,z],[.078,.003,.021],0x744336,8,3)
      })
    }
    for(const s of [-1,1]){
      const x=s*(w/2-.16)
      g.block([x,y-.324,(z1+z2)*.5],[.221,.32,z2-z1+.03],railColor)
    }
  }
  deck(start,join,3.29)
  deck(join,end,8.33)
  g.block([0,.971,end-.143],[8.28,.37,.258],P.timber)
  g.block([0,.965,join+.131],[8.28,.42,.25],P.timber)

  function post(x:number,z:number,h:number,pale=false){
    const top=1.35+h
    g.silhouette(()=>g.cyl([x,-1.83,z],.185,top+1.83,P.timber,7,.174))
    g.cyl([x,.56,z],.191,.22,P.ink,7)
    g.cyl([x,top-.33,z],.188,.134,P.rope,8)
    if(q)g.detail(3,()=>{
      for(let j=0;j<3;j++){
        g.arc([x,top-.313+.049*j,z],.187,.023,j%2?0xe5c790:0xc89e64,'y',9,0,TAU,4)
      }
    })
    if(pale){
      g.cyl([x,top-.191,z],.191,.15,P.ivory,8)
      g.cyl([x,top-.039,z],.194,.128,color,8,.182)
    }else g.cyl([x,top-.051,z],.183,.066,P.pine,7)
  }
  const count=Math.ceil((join-start)/2.94)
  for(const s of [-1,1]){
    const x=s*1.549
    for(let j=0;j<=count;j++){
      const z=start+(join-start)*j/count
      post(x,z,.83)
      if(j){
        const k=start+(join-start)*(j-1)/count
        g.rope([[x,1.942,k],[x,1.74,(k+z)/2],[x,1.94,z]],.042,P.rope)
        g.beam([x,.004,k],[x,.986,z],.152,.192,P.board)
      }
    }
    post(s*3.94,join+.228,.76,true)
    post(s*3.94,end-.184,.57,true)
    post(s*1.88,end-.184,.35)
    g.beam([s*3.92,.87,end-.25],[s*1.84,-.021,end-.25],.176,.18,P.board)
    g.block([s*2.9,1.38,end-.332],[.621,.096,.24],P.iron)
    g.block([s*2.9,1.49,end-.332],[.153,.165,.127],P.iron)
    g.block([s*2.9,1.579,end-.332],[.467,.091,.153],P.iron)
    if(q){
      for(const u of [-1,1])g.tube([s*2.9+.18*u,1.56,end-.332],[s*2.9+.275*u,1.68,end-.332],.046,P.slate)
    }
  }
  const flagX=-3.65
  pierBanner(a,[flagX,y,join+.684],color)
  g.silhouette(()=>g.block([-2.91,2.047,join+.694],[.148,1.43,.126],P.timber))
  g.block([-2.91,3.039,join+.694],[1.516,1.24,.17],P.timber)
  g.block([-2.91,3.074,join+.806],[1.358,1.053,.132],color)
  g.block([-2.91,3.711,join+.694],[1.794,.167,.404],P.slate)
  letter(g,[-2.91,3.074,join+.886],1.013,P.ivory,color)
  if(q)g.detail(3,()=>{
    for(const sx of [-1,1])for(const sy of [-1,1]){
      g.oval([-2.91+.592*sx,3.077+.424*sy,join+.887],[.042,.042,.027],P.gold,6,3)
    }
    for(const sy of [2.601,3.545])g.block([-2.91,sy,join+.882],[1.044,.023,.035],P.gold)
    g.tube([-2.91,3.825,join+.624],[-2.91,3.825,join+.941],.273,P.brass,12,.273,true)
    g.tube([-2.91,3.825,join+.933],[-2.91,3.825,join+.966],.222,P.iron,12,.222,true)
    seal(g,[-2.91,3.825,join+.981],a.id,.171,P.ivory)
  })
  lamppost(g,[3.528,y,join+.816],1.032)
  chest(g,[2.56,y,join+.647],1.051)
  freight(a,y,join,color)
  barrel(g,[3.284,y,join+1.81],.959)
  barrel(g,[-3.392,y,join+1.568],.901)
  lifeRing(g,[-3.349,y+.512,join+1.913],.39)
  if(q){
    coil(g,[-2.621,y,join+2.662],.43)
    coil(g,[1.144,y,join+.241],.294)
    mailbox(g,[-1.973,y,join+1.349],.956,color)
  }
  const hill=r*.738
  stairs(g,[0,y+.036,start+.258],[0,landHeight+.089,hill],2.718,P.oak,P.timber)
  const pathLength=hill-r*.603
  g.block([0,landHeight-.482,hill-pathLength*.5],[2.86,1.056,pathLength+.05],P.timber)
  for(let i=0;i<9;i++){
    g.block([0,landHeight+.074,hill-(i+.5)*pathLength/9],[2.931,.065,pathLength/9-.014],sh(P.oak,.924+.066*sin(i*31)))
  }
}
