import type { V,C } from './atelier'
import { Brush,IslandArt,TAU,PI,up,polar,sin,cos,sh,pigment as P } from './atelier'
import { letter, lantern } from './quay'
import {Ground} from './coating'
import {dressedWindow,drainPipes,tileCourses,brickwork,stoneSkirt,fireSmoke,flowerPot} from './facades'

export function windowBay(g:Brush,p:V,w:number,h:number,trim:C=P.slate,shutters=false){
  g.at(p,0,()=>{
    g.block([0,0,.052],[w+.184,h+.183,.133],trim)
    g.paint('window',()=>g.quad([-w/2,-h/2,.126],[w/2,-h/2,.126],[w/2,h/2,.126],[-w/2,h/2,.126],0xf6fff6,.57,1.097))
    g.block([0,.054*h,.136],[w,.071,.049],P.ivory)
    g.block([0,0,.145],[.065,h,.066],P.ivory)
    g.block([0,-h*.5-.13,.133],[w+.36,.125,.312],P.ivory)
    if(shutters)for(const s of [-1,1]){
      const sx=s*(w*.727+.112)
      g.block([sx,0,.052],[w*.397,h+.14,.134],sh(trim,1.08))
      for(const k of [-1,1])g.block([sx,k*.341*h,.124],[w*.415,.084,.062],sh(trim,.83))
    }
  })
}

export function clock(g:Brush,p:V,r:number){
  g.at(p,0,()=>{
    g.tube([0,0,0],[0,0,.139],r*1.1,P.slate,16,r*1.1,true)
    g.tube([0,0,.138],[0,0,.176],r,P.ivory,16,r,true)
    g.arc([0,0,.179],r*.985,.049*r,P.gold,'z',18)
    for(let i=0;i<12;i++)g.at([0,0,.192],[0,0,i*TAU/12],()=>{
      g.block([0,r*.8,0],[r*.054,r*(i%3?.099:.19),.04],P.brass)
    })
    g.tube([0,0,.239],[-r*.48,r*.167,.239],.058*r,P.ink,5)
    g.tube([0,0,.231],[r*.378,r*.574,.231],.037*r,P.ink,5)
    g.oval([0,0,.241],[r*.094,r*.094,.071],P.slate,6,3)
  })
}

/** Red clay roof with overhanging gable ends and raised ridgeline. */
export function gable(g:Brush,p:V,w:number,depth:number,rise:number,wall:C,roof:C,trim:C,detail:number){
  g.at(p,0,()=>{
    const hw=w*.5, hz=depth*.5
    if(detail>1)tileCourses(g,w,depth,rise,roof)
    const ex=hw+.402, ez=hz+.37
    const peak=rise+.085
    const by=-rise*.402/hw
    for(const s of [-1,1]){
      g.tri([-hw,0,hz*s],[hw,0,hz*s],[0,rise,hz*s],wall,.89,.89,.72)
      const e=ex*s
      g.surface(Ground.Clay,()=>g.quad([e,by,ez],[e,by,-ez],[0,peak,-ez],[0,peak,ez],roof,.92,1.04))
      g.quad([e,by-.132,ez],[e,by-.132,-ez],[0,peak-.132,-ez],[0,peak-.132,ez],trim,.82,.61)
      g.block([e,by-.057,0],[.154,.203,ez*2+.12],sh(roof,.77))
      for(const k of [-1,1]){
        g.beam([e,by-.033,ez*k],[0,peak-.029,ez*k],.165,.178,trim)
        g.beam([e,by+.077,ez*k],[0,peak+.076,ez*k],.203,.12,sh(roof,1.14))
      }
      if(detail){
        const n=Math.ceil(Math.hypot(ex,rise-by)/.518)
        for(let j=1;j<n;j++){
          const f=j/n
          const x=e*(1-f),y=peak*f+by*(1-f)
          g.block([x,y+.006,0],[.093,.047,2*ez-.09],sh(roof,j%2?1.013:1.083))
        }
        if(detail>=2){
          const tiles=Math.ceil((depth+.64)/.774)
          for(let j=1;j<tiles;j++){
            const z=(j/tiles-.5)*ez*2
            g.beam([e,by+.036,z],[0,peak+.03,z],.089,.06,sh(roof,1.101))
          }
        }
      }
    }
    g.tube([0,peak+.056,-ez-.241],[0,peak+.056,ez+.241],.153,sh(roof,1.12),8,.153,true)
    for(const k of [-1,1]){
      g.beam([0,peak+.084,(ez+.08)*k],[0,peak+.239,(ez+.306)*k],.126,.17,sh(roof,1.19))
    }
  })
}

interface House {
  width:number
  depth:number
  stories?:number
  roof?:C
  trim?:C
  wall?:C
  pitch?:number
  chimney?:boolean
  post?:boolean
  porch?:boolean
  simple?:boolean
  smoke?:boolean
  floorHeight?:number
}

export function cottage(a:IslandArt,p:V,yaw:number,opts:House){
  const {g,q}=a
  const {width:w,depth:d,stories=1,roof=P.roof,trim=P.teal,wall=P.plaster,chimney=true,
    pitch=.374*w,post=false,porch=false,simple=false,floorHeight=2.87}=opts
  const eaves=stories*floorHeight+.32, hx=w*.5, hz=d*.5
  g.at(p,yaw,()=>{
    g.shade([0,0,0],w*.979,d*.98,.785)
    g.glow([0,1.7,hz+.407],2.24,.336)
    g.surface(Ground.Plaster,()=>g.block([0,(eaves-.64)/2,0],[w,eaves+.64,d],wall,.79,.95))
    g.block([0,-.192,0],[w+.112,1.16,d+.116],0x8d826f)
    if(q)stoneSkirt(g,w,d)
    g.block([0,.39,0],[w+.176,.118,d+.175],P.ivory)
    g.block([0,eaves-.143,0],[w+.176,.176,d+.233],trim)
    if(stories>1)g.block([0,floorHeight+.29,0],[w+.16,.164,d+.164],trim)
    for(const sx of [-1,1])for(const sz of [-1,1]){
      g.block([sx*(hx-.013),eaves*.5,sz*(hz-.013)],[.162,eaves,.177],simple?P.ivory:trim)
    }
    gable(g,[0,eaves,0],w,d,pitch,wall,roof,post?P.ivory:trim,simple?0:q)
    if(q&&!simple){
      drainPipes(g,w,d,eaves,pitch)
      if(stories>=2&&w>5.68){
        for(const s of [-1,1])g.at([s*w*.263,eaves+.469*pitch,d*.189],s*PI/2,()=>{
          g.block([0,.151,0],[1.483,1.485,1.063],wall)
          gable(g,[0,.891,0],1.471,1.068,.676,wall,roof,trim,0)
          windowBay(g,[0,.349,.548],.644,.743,trim)
        })
      }
    }
    if(chimney){
      const c:V=[-w*.28,eaves+pitch*.49,-d*.18]
      g.block(c,[.781,pitch+.89,.847],0xa55d45)
      if(q)brickwork(g,c,pitch+.89)
      const top=up(c,pitch*.5+.42)
      g.block(top,[.916,.258,.987],P.ivory)
      g.block(up(top,.164),[1.05,.136,1.093],P.slate)
      g.cyl(up(top,.212),.315,.29,P.ink,8)
      if(opts.smoke&&q)fireSmoke(a,g.place(up(top,.54)))
    }
    for(let level=0;level<stories;level++){
      const y=.32+(level+.5)*floorHeight
      const ww=Math.min(1.046,w*.19)
      if(level>0){
        for(const x of [-1,0,1]){
          const pos:V=[w*.315*x,y,hz],shutters=q>0&&w>=7
          windowBay(g,pos,ww,1.407,trim,shutters)
          if(q)dressedWindow(g,pos,ww,1.407,trim,post||x!==0,shutters)
        }
      }else{
        const doorW=post?1.73:1.144
        g.block([0,1.36,hz+.066],[doorW+.362,2.582,.156],P.ivory)
        g.block([0,1.333,hz+.159],[doorW,2.39,.101],P.timber)
        g.block([0,1.36,hz+.231],[doorW-.204,2.267,.089],trim)
        g.paint('window',()=>g.block([0,1.965,hz+.279],[doorW*.704,.733,.046],0xffffff))
        g.block([0,1.365,hz+.306],[.072,2.233,.05],P.timber)
        g.oval([.245,1.23,hz+.356],[.079,.079,.079],P.gold,6,3)
        g.block([0,.109,hz+.378],[doorW+.689,.26,.824],P.coolStone)
        if(w>=4.3)for(const sx of [-1,1]){
          const pos:V=[w*.325*sx,y,hz],shutters=!simple&&q>0&&w>5.36
          windowBay(g,pos,ww,1.34,trim,shutters)
          if(q)dressedWindow(g,pos,ww,1.34,trim,!porch,shutters)
        }
      }
      for(const s of [-1,1]){
        g.at([hx*s,0,0],s*PI/2,()=>{
          if(q||!simple){
            for(const t of [-1,1]){
              const pos:V=[d*.235*t,y,0]
              windowBay(g,pos,.937,1.394,trim)
              if(q===2&&!simple)dressedWindow(g,pos,.937,1.394,trim,t===1,false)
            }
          }else windowBay(g,[0,y,0],.876,1.24,trim)
        })
      }
      g.at([0,0,-hz],PI,()=>{
        for(const t of [-1,1])windowBay(g,[w*.216*t,y,0],.951,1.314,trim)
      })
    }
    if(post){
      clock(g,[0,eaves+pitch*.337,hz+.017],Math.min(.802,pitch*.26))
      g.block([0,floorHeight+.288,hz+.151],[3.43,.971,.221],P.slate)
      g.block([0,floorHeight+.288,hz+.287],[3.286,.845,.118],P.red)
      letter(g,[0,floorHeight+.286,hz+.362],1.076)
      for(const s of [-1,1]){
        g.block([s*1.11,floorHeight+.282,hz+.366],[.757,.062,.057],P.lightGold)
        g.block([s*1.11,floorHeight+.461,hz+.366],[.473,.057,.056],P.gold)
        g.block([s*1.11,floorHeight+.111,hz+.366],[.473,.057,.056],P.gold)
        lantern(g,[s*1.26,2.16,hz+.387],.868)
      }
    }else if(pitch>1.44&&!simple){
      g.tube([0,eaves+pitch*.32,hz],[0,eaves+pitch*.32,hz+.13],.411,trim,10,.411,true)
      g.paint('window',()=>g.tube([0,eaves+pitch*.32,hz+.11],[0,eaves+pitch*.32,hz+.158],.302,0xffffff,10,.302,true))
    }
    if(porch){
      const pw=w*.894, pd=1.515
      g.block([0,.081,hz+.813],[pw+.479,.246,1.878],P.oak)
      g.block([0,2.461,hz+pd],[pw+.469,.191,.197],P.timber)
      const n=Math.floor((pw+.415)/.59)
      for(let i=0;i<n;i++){
        const x=(i+.5-n*.5)*(pw+.47)/n
        g.at([x,2.749,hz+.826],[.189,0,0],()=>{
          g.silhouette(()=>g.block([0,0,0],[(pw+.48)/n,.094,1.854],i%2?P.ivory:trim))
        })
        g.block([x,2.49,hz+1.719],[(pw+.48)/n,.176,.086],i%2?P.ivory:trim)
        if(q)g.detail(3,()=>g.surface(Ground.Canvas,()=>{
          const w=(pw+.48)/n
          const c=i%2?P.ivory:trim
          for(let k=0;k<6;k++){
            const u=PI*k/6,v=u+PI/6
            g.tri([x,2.422,hz+1.764],[x+.5*w*cos(u),2.413-.128*sin(u),hz+1.762],[x+.5*w*cos(v),2.413-.128*sin(v),hz+1.762],c)
          }
        }))
      }
      for(const s of [-1,1]){
        const x=s*pw*.471
        g.silhouette(()=>g.block([x,1.348,hz+pd],[.177,2.422,.177],P.timber))
        g.beam([x,1.893,hz+pd],[x-s*.604,2.475,hz+pd],.099,.116,P.timber)
        g.beam([x,1.893,hz+pd],[x,2.584,hz+pd-.731],.099,.116,P.timber)
        if(q)g.detail(3,()=>flowerPot(g,[x-s*.456,.207,hz+pd-.244],.812,post?P.red:0xffc45b))
      }
    }
  })
}

/** Nave-footed lighthouse gallery or a narrow roof lantern. Lens centre is also
 * the parent world's anchor for the projected beam and postprocessing halo. */
export function fresnel(a:IslandArt,p:V,s=1,cap:C=P.red,base:C=P.slate){
  const {g,q}=a
  a.lamp.set(...p)
  g.at(p,0,()=>{
    const n=q?12:8
    g.lathe([0,0,0],[[-1.724*s,1.72*s],[-1.393*s,1.744*s],[-1.31*s,1.628*s],[-1.096*s,1.68*s]], [base,P.brass,base],n)
    g.cyl([0,-1.133*s,0],1.726*s,.128*s,P.brass,n)
    g.paint('beacon',()=>{
      g.cyl([0,-1.009*s,0],1.51*s,2.045*s,0xfff5d8,n)
      g.cyl([0,-.397*s,0],1.542*s,.768*s,0xffffff,n)
    })
    for(let i=0;i<n;i++){
      const t=(i+.5)*TAU/n
      g.cyl(polar(t,1.637*s,-1.023*s),.067*s,2.115*s,base,5)
    }
    for(const y of [-.838,.823])g.arc([0,y*s,0],1.646*s,.04*s,P.brass,'y',n,PI/n,TAU+PI/n,4)
    g.cyl([0,1.045*s,0],1.962*s,.168*s,base,n)
    g.cyl([0,1.205*s,0],1.918*s,.087*s,P.gold,n)
    g.lathe([0,0,0],[[1.282*s,2.085*s],[1.478*s,1.87*s],[1.795*s,1.464*s],[2.108*s,.829*s],[2.36*s,.179*s]],cap,n)
    for(let i=0;i<n;i+=2){
      const t=TAU*i/n
      g.rope([polar(t,2.1*s,1.302*s),polar(t,1.479*s,1.828*s),polar(t,.822*s,2.166*s),polar(t,.131*s,2.401*s)],.045*s,sh(cap,.84),4)
    }
    g.cyl([0,2.259*s,0],.16*s,.951*s,P.brass,7,.073*s)
    g.oval([0,2.578*s,0],[.219*s,.219*s,.219*s],P.gold,7,4)
  })
}
