import { BufferAttribute, BufferGeometry, Color, Group, Mesh, Vector3 } from 'three'
import type { Quality } from '../contracts'
import { attach, clamp, enamel, ink, mix, Model, randomStream, step, TAU, unlit, type V } from './model'

type Section = [z:number, halfWidth:number, halfHeight:number, centreY:number]
type Flipper = [span:number, height:number, leading:number, trailing:number, thickness:number]
const humpback:Section[]=[
  [-8.35,.13,.094,-.034],[-8.24,.64,.331,-.025],[-7.92,1.143,.646,-.058],
  [-7.35,1.559,.944,-.084],[-6.58,1.806,1.233,-.104],[-5.53,2.009,1.541,-.093],
  [-4.65,2.133,1.787,-.073],[-3.62,2.223,1.972,-.041],[-2.49,2.275,2.084,.013],
  [-1.26,2.237,2.131,.078],[.26,2.059,2.037,.135],[1.459,1.798,1.849,.188],
  [2.74,1.368,1.478,.207],[3.887,.889,1.084,.203],[4.851,.567,.823,.154],
  [5.86,.386,.563,.087],[6.764,.354,.317,.015],[7.432,.546,.18,.025],[7.85,.2,.05,.059],
]
const oceanic:Section[]=[
  [-1.81,.019,.011,-.03],[-1.772,.076,.041,-.032],[-1.62,.082,.052,-.032],
  [-1.464,.093,.074,-.027],[-1.391,.13,.148,.034],[-1.269,.212,.244,.079],
  [-1.032,.283,.319,.079],[-.825,.316,.355,.061],[-.431,.362,.391,.036],
  [-.038,.352,.384,.04],[.354,.297,.337,.046],[.712,.219,.244,.053],
  [1.048,.129,.156,.047],[1.327,.087,.112,.023],[1.557,.088,.06,.011],[1.686,.052,.021,0],
]
const whaleArm:Flipper[]=[
  [1.661,-.446,-4.12,-2.47,.269],[2.371,-.568,-3.953,-2.085,.312],
  [3.24,-.731,-3.489,-1.531,.245],[4.279,-.912,-2.921,-1.076,.18],
  [5.277,-1.075,-2.156,-.446,.143],[6.152,-1.13,-1.28,-.033,.093],
  [6.801,-1.149,-.206,.511,.073],[7.13,-1.138,.493,.759,.04],[7.2,-1.108,.771,.8,.012],
]
const whaleFluke:Flipper[]=[
  [0,.025,6.625,7.79,.232],[.382,.034,6.545,8.276,.249],[.826,.069,6.581,8.39,.236],
  [1.557,.129,6.772,8.479,.196],[2.248,.172,7.083,8.478,.139],[2.954,.226,7.556,8.544,.095],
  [3.642,.333,8.181,8.693,.053],[4.029,.458,8.926,8.948,.013],
]
const dolphinArm:Flipper[]=[
  [.208,-.102,-.953,-.582,.077],[.38,-.149,-.823,-.448,.062],[.536,-.194,-.661,-.336,.041],
  [.663,-.212,-.463,-.263,.026],[.746,-.18,-.182,-.167,.006],
]
const dolphinFluke:Flipper[]=[
  [0,.003,1.426,1.68,.046],[.101,.007,1.405,1.807,.056],[.233,.028,1.433,1.81,.044],
  [.414,.043,1.51,1.806,.031],[.655,.083,1.692,1.814,.019],[.736,.113,1.833,1.84,.004],
]
const dorsal=0x182e61, mid=0x22578c, soft=0x4f9fc5, ivory=0xd2f4eb, belly=0xfdf3d9
const electric=0x76fff9, sunlight=0xffd480, topaz=0xf69c4d, dark=0x10233f
const fishback=0x245578, fishside=0x51a8c4, fishfoam=0xfdf2da

/** Monotone cubic interpolation through measured stations. Radius stays positive
 * even near the snout and narrow tail stock. */
function surfaceAt(profile:Section[],z:number,a:number,offset=0):V {
  let i=0
  while(i<profile.length-2 && profile[i+1][0]<z)i++
  const l=profile[Math.max(0,i-1)],p=profile[i],q=profile[i+1],r=profile[Math.min(profile.length-1,i+2)]
  const d=q[0]-p[0],t=clamp((z-p[0])/d)
  function coordinate(k:number){
    const first=(q[k]-l[k])/(q[0]-l[0]),last=(r[k]-p[k])/(r[0]-p[0])
    const h0=first*(q[k]-p[k])<0?0:first*d, h1=last*(q[k]-p[k])<0?0:last*d
    return p[k]+t*(h0+t*(3*(q[k]-p[k])-2*h0-h1+t*(2*(p[k]-q[k])+h0+h1)))
  }
  const w=coordinate(1),h=coordinate(2),cy=coordinate(3)
  return [Math.cos(a)*(w+offset),cy+Math.sin(a)*(h+offset),z]
}
function body(m:Model,whale:boolean) {
  const stations=whale?humpback:oceanic
  const n=m.count(whale?36:19,whale?22:13)
  const intervals=m.low?1:m.high?3:2
  const start=m.length
  const color=new Color()
  for(let j=0;j<=(stations.length-1)*intervals;j++){
    const k=Math.min(Math.floor(j/intervals),stations.length-2)
    const z=mix(stations[k][0],stations[k+1][0],j/intervals-k)
    for(let i=0;i<n;i++){
      const a=i*TAU/n,s=Math.sin(a)
      const point=surfaceAt(stations,z,a)
      const v=s+(whale?.094*Math.sin(z*1.1+.84):.201*Math.sin(z*4.56))
      if(whale)color.copy(ink(belly)).lerp(ink(ivory),step(-.72,-.38,v))
        .lerp(ink(soft),step(-.52,-.082,v)).lerp(ink(mid),step(-.174,.235,v))
        .lerp(ink(dorsal),step(.013,.566,v))
      else color.copy(ink(fishfoam)).lerp(ink(fishside),step(-.512,-.036,v))
        .lerp(ink(0x347996),step(-.21,.347,v)).lerp(ink(fishback),step(.19,.736,v))
      m.point(...point,color,.866+.139*s)
    }
    if(j>0)m.join(m.length-2*n,m.length-n,n)
  }
  m.cover(start,n,true)
  m.cover(m.length-n,n)
}
function fin(m:Model,glow:Model,s:number,shape:Flipper[],whale:boolean,fluke:boolean) {
  const n=m.count(whale?16:10,8)
  const dorsalColor=whale?mid:fishback
  const ventralColor=whale?ivory:fishfoam
  const ray:V[]=[]
  let previous=-1
  for(let i=0;i<shape.length;i++){
    const [x,y,a,b,h]=shape[i]
    const u=i/(shape.length-1)
    for(let j=0;j<n;j++) {
      const t=j*TAU/n,v=.5+.5*Math.sin(t)*s
      const top=Math.cos(t)
      const c=v<.1?(whale?ivory:fishside)
        :top<-.032?ventralColor
        :whale&&u>.61?(fluke?soft:ivory):v>.85&&whale?0x64bdd4:dorsalColor
      m.point(x*s,y+top*h*(1.33-.6*v),mix(a,b,v),c,.84+.16*top)
    }
    if(previous>=0)m.join(previous,m.length-n,n)
    previous=m.length-n
    if(whale)ray.push([x*s,y+h*1.1+.021,mix(a,b,.224)])
    if(whale&&i>0&&i<shape.length-1) {
      const r=(fluke?.079:.104)*(1-.45*u)
      m.ball([x*s,y+.021,a],[r*1.65,r,r*.917],ivory,8,5)
      if(i%2===0)glow.ball([x*s,y+h*1.2+.023,mix(a,b,.224)],[r,r*.78,r],sunlight,7,5)
    }
  }
  m.cover(previous,n)
  if(whale)glow.pipe(ray,fluke?.018:.022,electric,5)
}
function dorsalFin(m:Model,whale:boolean){
  const rings:Section[]=whale?[
    [1.786,.31,.89,1.96],[2.033,.209,.65,1.991],[2.314,.13,.365,2.141],
    [2.49,.091,.197,2.375],[2.592,.025,.037,2.605],
  ]:[
    [.211,.094,.387,.177],[.399,.071,.274,.176],[.563,.045,.156,.219],
    [.722,.021,.063,.298],[.783,.004,.01,.375],
  ]
  const n=m.count(14,8)
  for(let j=0;j<rings.length;j++) {
    const [y,w,d,z]=rings[j]
    for(let i=0;i<n;i++) {
      const a=i*TAU/n
      m.point(w*Math.cos(a),y,z-d*Math.sin(a),whale?dorsal:fishback,.98-.064*Math.sin(a))
    }
    if(j>0)m.join(m.length-2*n,m.length-n,n)
  }
  m.cover(m.length-n,n)
}
function face(m:Model,glow:Model,whale:boolean,s:number) {
  const profile=whale?humpback:oceanic
  const at = (z:number,a:number,r:number):V => surfaceAt(profile,z,s>0?a:Math.PI-a,r)
  const [x,y,z]=at(whale?-4.921:-1.104,whale?-.079:-.193,whale?.012:.005)
  const size=whale?.218:.054
  m.at([x,y,z],[0,s*(Math.PI*.5+(whale?.183:.229)),0],()=>{
    m.ball([0,0,0],[1.39*size,1.02*size,size*.49],dark,14,9)
    m.ball([0,-.11*size,.414*size],[.783*size,.767*size,.297*size],whale?topaz:0x244568,13,8)
    m.ball([0,.036*size,.635*size],[.609*size,.637*size,.228*size],0x0a1733,13,8)
  })
  glow.ball([x+size*.867*s,y+size*.281,z-size*.313],[size*.13,size*.207,size*.196],0xfff9dc,8,6)
  const smile:V[]=[]
  for(let i=0;i<=18;i++){
    const t=i/18
    smile.push(whale
      ?at(-8.349+3.248*t,-.114-.139*Math.sin(t*Math.PI)+.029*t,.024)
      :at(-1.808+.668*t,-.09-.351*step(.328,.59,t)+.037*Math.sin(t*TAU),.012))
  }
  m.pipe(smile,whale?.042:.011,dark,7)
  if(s>0)m.rod(smile[0],[-smile[0][0],smile[0][1],smile[0][2]],whale?.041:.01,dark,7)
  if(whale) {
    const brow:V[]=[]
    for(let i=0;i<8;i++)brow.push(at(-5.389+i*.12,.108+.044*Math.sin(i*Math.PI/8),.029))
    m.pipe(brow,.024,mid,6)
  }
}
function pleats(m:Model) {
  const count=m.low?4:7
  for(let i=-count;i<=count;i++){
    const u=i/count
    const path:V[]=[]
    for(let j=0;j<=19;j++) {
      const f=j/19,z=mix(-8.039+.646*u*u,-.269-1.44*u*u,f)
      path.push(surfaceAt(humpback,z,-Math.PI*.5+u*(.846+.131*Math.sin(f*Math.PI)),.007))
    }
    m.pipe(path,.021,0x82b8bf,5)
  }
  // Twin blowholes on the raised rostrum.
  for(const s of [-1,1]) {
    const v=surfaceAt(humpback,-4.714,Math.PI*.5-.141*s,.026)
    m.at(v,[-.231,0,-s*.151],()=>{
      m.ball([0,0,0],[.143,.039,.328],dark,11,6)
    })
  }
}

function constellation(m:Model,sign:number) {
  const at=(z:number,a:number,r:number)=>surfaceAt(humpback,z,sign>0?a:Math.PI-a,r)
  const line:[[number,number],...[number,number][]]=[
    [-6.937,.435],[-5.301,.584],[-4.284,.318],[-2.825,.716],[-1.113,.423],
    [.423,.867],[1.647,.346],[3.098,.627],[4.456,.133],[5.336,.713],
  ]
  const rng=randomStream(sign>0?1935:4837)
  for(let i=0;i<line.length;i++){
    const [z,a]=line[i]
    if(i>0) {
      const [z0,a0]=line[i-1]
      const path:V[]=[]
      for(let j=0;j<=8;j++)path.push(at(mix(z0,z,j/8),mix(a0,a,j/8),.021))
      m.pipe(path,.015,0x79dccf,5,false,false)
    }
    const s=i%3===0?.251:.153
    const radius=Math.max(.55,Math.abs(at(z,0,0)[0]))
    const middle=at(z,a,.048)
    for(let j=0;j<8;j++){
      const point=(k:number)=>{
        const t=k*TAU/8,r=k%2===0?s:s*.323
        return at(z+r*Math.cos(t),a+r/radius*Math.sin(t),.036)
      }
      m.tri(middle,point(j),point(j+1),i%3===0?sunlight:electric,1.11)
    }
  }
  const freckles=m.low?39:95
  for(let i=0;i<freckles;i++) {
    const z=mix(-7.38,5.653,rng()),a=mix(.049,1.533,rng()),r=.013+.046*rng()**2
    const v=at(z,a,.014)
    const t=Math.PI*(rng()-.5)
    // Small glowing diamonds rather than a texture stretched along the body.
    const az=r/Math.max(.53,Math.abs(at(z,0,0)[0]))
    const c=i%7===0?sunlight:i%3?0x97efe9:0x61bde0
    m.plate(at(z-r,a+t*az*.17,.014),at(z,a+az,.014),at(z+r,a-t*az*.17,.014),at(z,a-az,.014),c,.78+rng()*.22)
    if(i%17===0)m.ball(v,[r,r,r],c,6,4)
  }
  if(m.detail) {
    for(let band=0;band<3;band++) {
      const path:V[]=[]
      for(let i=0;i<=20;i++) {
        const t=i/20
        const z=-3.737+t*(7.171-.69*band)
        path.push(at(z,-.132-.102*band+.069*Math.sin(t*TAU*1.216+.833),.019))
      }
      m.pipe(path,.012,band===0?sunlight:0x88edeb,5)
    }
  }
}

type Warp=(x:number,y:number,z:number,out:Vector3)=>void
/** Store only relative displacements; the standard morph shader also runs in
 * shadow passes. Rest positions and normals never get copied during play. */
export function shapeKeys(g:BufferGeometry,warps:Warp[]) {
  const position=g.getAttribute('position'),normal=g.getAttribute('normal')
  const poses:BufferAttribute[]=[],normals:BufferAttribute[]=[]
  const temp=new BufferGeometry()
  temp.index=g.index
  const xyz=new Vector3()
  for(const transform of warps) {
    const shape=new Float32Array(position.count*3)
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      xyz.set(x,y,z)
      transform(x,y,z,xyz)
      shape[i*3]=xyz.x;shape[i*3+1]=xyz.y;shape[i*3+2]=xyz.z
    }
    temp.setAttribute('position',new BufferAttribute(shape,3))
    temp.computeVertexNormals()
    const n=(temp.getAttribute('normal').array as Float32Array).slice()
    for(let i=0;i<n.length;i++) {
      shape[i]-=position.array[i]
      n[i]-=normal.array[i]
    }
    poses.push(new BufferAttribute(shape,3))
    normals.push(new BufferAttribute(n,3))
  }
  temp.dispose()
  g.morphTargetsRelative=true
  g.morphAttributes.position=poses
  g.morphAttributes.normal=normals
  g.computeBoundingSphere()
}
function deform(g:BufferGeometry,whale:boolean) {
  const k=whale?1:4.92
  const bend=(direction:number):Warp=>(_x,y,z,out)=>{
    const t=step(-1.89,8.66,z*k)
    const angle=direction*t*.785
    const d=Math.max(0,z+1.89/k),c=Math.cos(angle),s=Math.sin(angle)
    out.y=y*c+d*Math.sin(angle*.529)
    out.z=z-y*s+d*(Math.cos(angle*.529)-1)
  }
  const fold=(direction:number):Warp=>(x,y,z,out)=>{
    if(z*k>4.45)return
    const joint=whale?2.31:.366
    const extension=Math.max(0,Math.abs(x)-joint)
    if(extension===0)return
    const a=direction*step(0,.77,extension*k)*.887
    const y0=whale?-.54:-.145
    out.y=y0+(y-y0)*Math.cos(a)+extension*Math.sin(a)
    out.x=Math.sign(x)*(joint+extension*Math.cos(a)-(y-y0)*Math.sin(a))
  }
  const caudal=(sign:number):Warp=>(x,y,z,out)=>{
    const pivot=6.287/k
    const t=step(5.976,7.834,z*k)
    const theta=sign*.731*t
    const d=z-pivot
    out.y=y*Math.cos(theta)+Math.sin(theta)*d+sign*.197*t*Math.abs(x)
    out.z=pivot-y*Math.sin(theta)+Math.cos(theta)*d
  }
  shapeKeys(g,[bend(1),bend(-1),fold(1),fold(-1),caudal(1),caudal(-1)])
}

export function createCetacean(q:Quality,whale:boolean) {
  const m=new Model(q),glow=new Model(q)
  body(m,whale)
  for(const s of [-1,1]) {
    face(m,glow,whale,s)
    fin(m,glow,s,whale?whaleArm:dolphinArm,whale,false)
    fin(m,glow,s,whale?whaleFluke:dolphinFluke,whale,true)
    if(whale)constellation(glow,s)
  }
  dorsalFin(m,whale)
  if(whale)pleats(m)
  const group=new Group()
  group.name=whale?'星图鲸':'白腹海豚'
  const skin=enamel()
  skin.shininess=whale?46:65
  skin.specular.setHex(whale?0x41617e:0x3e6782)
  // Glazing along the wet flanks catches reflected light from the sea. This
  // uses morphed positions and normals so it follows the flexing skin.
  skin.customProgramCacheKey=()=>'cetacean-water-3'
  skin.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cetaceanPos;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        cetaceanPos=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
    shader.fragmentShader='varying vec3 cetaceanPos;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float facing=max(0.,dot(normal,normalize(vViewPosition)));
        float rim=pow(1.-facing,2.68);
        vec3 sheen=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float glint=exp(-abs(sheen.y-.181)*8.);
        float wet=1.-smoothstep(-.2,.78,cetaceanPos.y);
        vec3 ocean=mix(vec3(.053,.369,.546),vec3(.623,.913,1.),smoothstep(-.39,.37,sheen.y));
        float caustic=.58+.42*cos(cetaceanPos.x*4.+sin(cetaceanPos.z*4.72));
        outgoingLight+=ocean*((.09+.324*glint)*rim+.034*glint);
        outgoingLight+=vec3(.001,.106,.135)*wet*caustic;
        outgoingLight*=1.-wet*.148;
        #include <opaque_fragment>
      `)
  }
  const bodyMesh=attach(group,m,skin,group.name+' · 躯体').mesh
  const lightMesh=attach(group,glow,unlit(),group.name+' · 光斑',false).mesh
  for(const mesh of [bodyMesh,lightMesh]) {
    deform(mesh.geometry,whale)
    mesh.updateMorphTargets()
  }
  return group
}
export function poseCetacean(group:Group,tail:number,fins:number,fluke=-.553*tail) {
  for(let i=0;i<group.children.length;i++){
    const mesh=group.children[i] as Mesh
    const weights=mesh.morphTargetInfluences!
    weights[0]=Math.max(0,tail)
    weights[1]=Math.max(0,-tail)
    weights[2]=Math.max(0,fins)
    weights[3]=Math.max(0,-fins)
    weights[4]=Math.max(0,fluke)
    weights[5]=Math.max(0,-fluke)
  }
}

export function whaleStars(){
  const stars:Vector3[]=[]
  for(const s of [-1,1])for(const [z,a] of [[-6.937,.435],[-2.825,.716],[1.647,.346]]) {
    stars.push(new Vector3(...surfaceAt(humpback,z,s>0?a:Math.PI-a,.123)))
  }
  return stars
}
