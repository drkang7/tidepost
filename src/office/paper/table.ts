import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import { O, randomStream, TAU, type V } from '../../vessel/model'
import { Sprites } from '../../vessel/spray'
import { p } from '../joinery'
import { contact, corners, holder, panel, rect } from './stock'
import type { Studio } from './studio'

function blotter(s:Studio) {
  const m=s.parts()
  for(let i=-10;i<=10;i++){
    const tone=[p.teak,p.elm,p.cedar,p.strut,p.burl,p.pillar][(i+10)%6]
    m.box([0,-.138,.81*i],[38,.143,.808],tone,.024,.006,.858)
  }
  m.box([0,-.008,0],[2.881,.116,2.631],p.mahogany,.173,.044)
  m.box([0,.048,0],[2.815,.049,2.561],p.dull,.144,.013)
  m.box([0,.063,0],[2.758,.041,2.504],p.apron,.127,.014)
  m.box([0,.078,0],[2.713,.017,2.457],p.velvet,.114,.008)
  const boundary=(w:number,h:number,r:number)=>{
    const out:V[]=[]
    for(let i=0;i<4;i++)for(let j=0;j<=10;j++){
      const a=(i+j/10)*Math.PI*.5
      out.push([(i===0||i===3?1:-1)*(w*.5-r)+r*Math.cos(a),.088,
        (i<2?-1:1)*(h*.5-r)-r*Math.sin(a)])
    }
    return out
  }
  m.pipe(boundary(2.726,2.473,.124),.005,p.thread,6,true)
  m.pipe(boundary(2.563,2.309,.089),.0031,p.brass,5,true)
  m.pipe(boundary(2.514,2.261,.074),.0021,p.brass,5,true)
  m.stitched([0,.089,0],2.596,2.342,0,p.linen)
  for(const x of [-1,1])for(const z of [-1,1]){
    const cx=x*1.183,cz=z*1.064
    m.hoop([cx,.088,cz],.043,.003,p.brass,15,5)
    m.post([cx,.091,cz],.009,.012,p.light,10)
    for(let j=0;j<4;j++){
      const a=j*Math.PI*.5
      const dx=Math.cos(a),dz=Math.sin(a)
      m.tri([cx+.011*dz,.09,cz-.011*dx],[cx+.078*dx,.09,cz+.078*dz],
        [cx-.011*dz,.09,cz+.011*dx],p.brass)
    }
  }
  for(let i=0;i<16;i++){
    const a=TAU*i/16,r=i%2===0?.598:.419
    const dx=Math.sin(a),dz=Math.cos(a)
    m.tri([.021*dz,.0875,-.021*dx],[-.021*dz,.0875,.021*dx],[dx*r,.0875,dz*r],p.sea)
  }
  m.hoop([0,.087,0],.473,.002,p.sea,47,5)
  s.seal('旧木桌与缝线书垫',m,s.root,false)
  contact(s.flat,'书垫底影',2.91,2.656,.17,.106,.59).mesh.position.set(.021,-.018,-.062)
}

function mail(s:Studio){
  const stack=holder(s.flat,'还没分拣的信',[-1.873,.111,.016])
  stack.rotation.z=.281
  for(let i=0;i<4;i++){
    const r=rect(1.284,.734)
    const card=panel('信叠',corners(r),r,s.paint.envelope,s.paint.plain,r,.013)
    card.rotation.z=(i-1.5)*.092
    card.position.set(i*.044-.055,-i*.063,.102+i*.017)
    stack.add(card)
  }
  const tie=s.parts()
  // Bend the two strips down over the edges of the uneven stack.
  const bands:V[][]=[
    [[.211,.098,-.347],[.211,.136,-.337],[.211,.163,-.223],[.211,.166,.156],
      [.211,.166,.504],[.211,.157,.551],[.211,.123,.567],[.211,.094,.518]],
    [[-.674,.094,.133],[-.686,.121,.133],[-.629,.153,.133],[-.527,.17,.133],
      [.627,.17,.133],[.704,.161,.133],[.717,.128,.133],[.692,.097,.133]],
  ]
  for(let i=0;i<bands.length;i++){
    const band=bands[i]
    const side=([x,y,z]:V,d:number):V=>[x+(i?0:d),y,z+(i?d:0)]
    for(let j=1;j<band.length;j++){
      const a=band[j-1],b=band[j]
      tie.plate(side(a,-.019),side(a,.019),side(b,.019),side(b,-.019),i?p.cloth:p.strap)
    }
    for(const sign of [-1,1])tie.pipe(band.map(q=>side(q,sign*.018)),.0019,p.thread,5)
  }
  for(const side of [-1,1]) {
    tie.curve([[.21,.187,.134],[.21+side*.104,.204,.097],[.21+side*.171,.198,.015],
      [.21+side*.087,.209,.011],[.21,.188,.133]],.009,p.thread,19,6)
    tie.curve([[.21,.183,.134],[.21+side*.083,.209,.178],[.21+side*.118,.198,.254],
      [.21+side*.179,.185,.307]],.01,p.thread,14,6)
  }
  tie.ball([.21,.19,.132],[.037,.022,.031],p.linen,11,8)
  s.fitting(stack,'棉绳',tie)
  contact(s.flat,'信叠投影',1.39,.879,.042,.113,.577).mesh.position.set(-1.829,.057,.092)
  const rack=holder(s.flat,'尚未撕开的邮票',[1.241,1.101,.104])
  rack.rotation.z=-.258
  const r=rect(.631,.699)
  const backing=panel('邮票衬纸',corners(r),r,s.paint.plain,s.paint.plain,r,.007)
  rack.add(backing)
  for(const x of [-1,1])for(const y of [-1,1]) {
    const r=rect(.269,.29)
    const stamp=panel('版票',corners(r),r,s.paint.stamp,s.paint.plain,r,.0034)
    stamp.position.set(x*.141,y*.156,.006)
    rack.add(stamp)
  }
  const shade=contact(s.flat,'版票投影',.648,.701,.031,.044,.451)
  shade.mesh.position.set(1.249,1.092,.092);shade.mesh.rotation.z=-.258
}

function pen(s:Studio) {
  const pen=s.parts()
  pen.at([1.161,.135,.111],[0,.133,0],()=>{
    pen.rod([0,0,-.537],[0,0,.248],.043,p.navy,16,.049)
    pen.rod([0,0,-.553],[0,0,-.374],.05,p.deep,17)
    pen.rod([0,0,-.553],[0,0,-.571],.047,p.brass,16)
    pen.ball([0,0,-.579],[.044,.042,.013],p.blue,15,7)
    pen.rod([0,0,-.381],[0,0,-.362],.051,p.light,16)
    pen.rod([0,.049,-.516],[0,.054,-.253],.009,p.light,8,.006)
    pen.ball([0,.052,-.259],[.013,.008,.023],p.brass,10,7)
    for(let j=0;j<3;j++)pen.rod([0,0,.131+j*.025],[0,0,.138+j*.025],.049,p.tin,14)
    pen.rod([0,0,.241],[0,0,.279],.052,p.brass,16)
    pen.rod([0,0,.277],[0,0,.389],.041,p.ink,13,.029)
    pen.rod([0,0,.379],[0,0,.401],.034,p.brass,12)
    for(const x of [-1,1]){
      pen.plate([0,.012,.398],[x*.031,0,.394],[x*.043,.003,.457],[0,.021,.484],p.light)
      pen.tri([0,.021,.484],[x*.043,.003,.457],[0,.004,.559],p.fine)
    }
    pen.ball([0,.023,.476],[.007,.003,.011],p.dull,8,5)
    pen.rod([0,.023,.477],[0,.006,.559],.0018,p.ink,4)
    pen.ball([0,.006,.56],[.003,.005,.009],p.navy,7,5)
  })
  const ink=s.parts()
  ink.at([1.677,-.061,-.246],O,()=>{
    ink.lathe(O,[[0,.196],[.032,.236],[.072,.232],[.111,.203],[.249,.207],[.289,.197],
      [.318,.143],[.381,.132],[.386,.157],[.409,.156],[.413,.117],[.376,.111]],p.navy,16)
    ink.hoop([0,.113,0],.202,.009,p.brass,16,5)
    ink.hoop([0,.311,0],.145,.007,p.light,16,5)
    ink.hoop([0,.413,0],.137,.011,p.bronze,19)
    ink.post([0,.399,0],.011,.113,p.night,21)
    ink.ball([-.067,.408,.036],[.029,.004,.01],p.glass,11,6)
    ink.disc([0,.219,.201],.066,.013,p.brass,21)
    ink.ring([0,.219,.213],.051,.005,p.light,20,5)
  })
  s.seal('金尖钢笔',pen);s.seal('蓝黑墨水瓶',ink)
  const bar=contact(s.flat,'笔影',.104,1.092,.049,.057,.632)
  bar.mesh.position.set(1.171,-.132,.09);bar.mesh.rotation.z=.133
  contact(s.flat,'墨水瓶底影',.455,.461,.219,.084,.627).mesh.position.set(1.704,.214,-.062)
}

function keepsake(s:Studio){
  const m=s.parts()
  m.at([-1.456,.126,1.08],[.177,.143,-.023],()=>{
    m.post([0,.043,0],.086,.291,p.bronze,38)
    m.hoop([0,.091,0],.255,.032,p.brass,36)
    m.hoop([0,.107,0],.241,.008,p.light,39,6)
    m.post([0,.086,0],.029,.229,p.cream,34)
    for(let j=0;j<32;j++){
      const theta=TAU*j/32,dx=Math.sin(theta),dz=Math.cos(theta)
      m.rod([.219*dx,.102,.219*dz],[(j%4?.199:.179)*dx,.102,(j%4?.199:.179)*dz],.003,
        j===16?p.vermilion:p.navy,4)
      if(j%4===0)m.tri([-.024*dz,.104,.024*dx],[.024*dz,.104,-.024*dx],[.166*dx,.105,.166*dz],j===16?p.vermilion:p.jade)
    }
    m.rod([-.126,.109,.054],[.126,.109,-.054],.007,p.ink,6)
    m.ball([0,.113,0],[.022,.013,.022],p.brass,11,6)
    m.hoop([0,.034,-.348],.068,.013,p.brass,15,6)
    m.curve([[0,.047,-.397],[-.046,.061,-.443],[-.19,.051,-.499],[-.296,.026,-.443],[-.389,.012,-.372]],.012,p.strap,17,6)
  })
  const r=randomStream(136)
  for(let j=0;j<4;j++){
    const x=-1.805+j*.183,y=.121+.015*j,z=-1.232-.103*r()
    m.curve([[-2.116,.02,-1.564],[-1.686,.124,-1.459],[x-.126,y,-1.373],[x,y,z]],
      [.009,.01,.005,.004],p.stem,15,6)
    for(let k=0;k<5;k++){
      const a=TAU*k/5
      m.at([x+.042*Math.cos(a),y,z+.042*Math.sin(a)],[.327,-a,.107],()=>m.ball(O,[.053,.013,.041],k%2?p.bloom:p.pink,11,6))
    }
    m.ball([x,y+.025,z],[.026,.018,.026],p.pollen,11,7)
  }
  s.seal('旧罗盘与海石竹',m)
}

function air(s:Studio){
  const tint=new Vector2()
  const shade=new ShaderMaterial({
    transparent:true,toneMapped:false,depthTest:false,depthWrite:false,uniforms:{aim:{value:tint}},
    vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 vUV;uniform vec2 aim;
      void main(){
        vec2 p=vUV-aim;
        float ring=length(p*vec2(1.,.941));
        float glow=1.-smoothstep(.051,.449,length(vUV-vec2(.113,.89)));
        float alpha=.359*smoothstep(.294,.766,ring);
        gl_FragColor=vec4(mix(vec3(.016,.012,.016),vec3(1.,.651,.194),glow*.613),alpha+.051*glow);
        #include <colorspace_fragment>
      }`,
  })
  const frame=new Mesh(new PlaneGeometry(2,2),shade)
  frame.name='桌边的暮色';frame.frustumCulled=false;frame.renderOrder=17;s.root.add(frame)
  const dots=new Sprites(s.flat,52,'灯光里的尘埃'),rng=randomStream(1165)
  const pollen=Array.from({length:51},()=>[rng()*4.3-2.15,rng()*3.19-1.574,rng()*.91+.33,rng()*TAU,rng()*.007+.002])
  s.updates.push(b=>{
    tint.set(.5-s.targetX/s.width,.5-s.targetY/s.height)
    dots.clear()
    for(const [x,y,z,phase,r] of pollen) {
      const t=phase+b.time*.391
      dots.dot(x+Math.cos(t)*.179,y+Math.sin(t*1.474)*.073,z,r,r,0,0xffda91,.117+.223*Math.sin(t),1)
    }
    dots.flush()
  })
}
export function table(s:Studio){
  blotter(s);mail(s);pen(s);keepsake(s);air(s)
}
