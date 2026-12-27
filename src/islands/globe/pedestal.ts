import * as THREE from 'three'
import {ports} from '../../content/world'
import {strokes} from '../../ui/icons'
import {TABLE} from './motion'
import type {Framing} from './framing'
import {studioGLSL,fragInput} from './polish'

const turn=Math.PI*2
const walnut=0,brass=1,enamel=2,label=3,brushed=4,gold=5,black=6
type Profile=readonly [number,number][]

/** Turned mouldings, a chased rim, screws and the curved nameplate share one
 * indexed mesh. Joint normals are kept separate at real material boundaries. */
class Joiner {
  private position:number[]=[]
  private normal:number[]=[]
  private coords:number[]=[]
  private index:number[]=[]
  private kind:number[]=[]
  add(g:THREE.BufferGeometry,kind:number){
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv')
    const base=this.kind.length
    for(let i=0;i<p.count;i++){
      this.position.push(p.getX(i),p.getY(i),p.getZ(i))
      this.normal.push(n.getX(i),n.getY(i),n.getZ(i))
      this.coords.push(uv?.getX(i)??0,uv?.getY(i)??0)
      this.kind.push(kind)
    }
    if(g.index)for(const j of g.index.array)this.index.push(base+j)
    else for(let i=0;i<p.count;i++)this.index.push(base+i)
    g.dispose()
  }
  lathe(profile:Profile,kind:number,segments=104){
    const points=profile.map(([h,r])=>new THREE.Vector2(r,h))
    this.add(new THREE.LatheGeometry(points,segments),kind)
  }
  wire(radius:number,h:number,width:number,kind:number){
    const ring=new THREE.TorusGeometry(radius,width,7,104)
    ring.rotateX(Math.PI*.5)
    ring.translate(0,h,0)
    this.add(ring,kind)
  }
  around(geometry:THREE.BufferGeometry,y:number,r:number,angle:number,kind:number){
    geometry.translate(0,y,r)
    geometry.rotateY(angle)
    this.add(geometry,kind)
  }
  plaque(radius:number,w:number,h:number,k:number){
    const cols=48,rows=5
    const g=new THREE.PlaneGeometry(1,1,cols,rows)
    const p=g.getAttribute('position'),n=g.getAttribute('normal')
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),t=x*w/radius
      const d=Math.max(0,(Math.abs(x)-.409)/.091)
      const y=p.getY(i)*h*(1-.396*d*d)
      p.setXYZ(i,radius*Math.sin(t),-.941+y,radius*Math.cos(t))
      n.setXYZ(i,Math.sin(t),0,Math.cos(t))
    }
    this.add(g,k)
  }
  finish(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.coords,2))
    g.setAttribute('aKind',new THREE.Uint8BufferAttribute(this.kind,1))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}

function buildStand(){
  const j=new Joiner()
  j.lathe([[TABLE,.001],[TABLE,.71],[-1.157,.775],[-1.142,.849],[-1.109,.871],
    [-1.085,.856],[-1.078,.822],[-1.046,.808],[-1.023,.786],[-.909,.786],
    [-.854,.766],[-.817,.793],[-.796,.801],[-.764,.781],[-.736,.739],[-.737,.001]],walnut)
  j.lathe([[-1.147,.83],[-1.137,.869],[-1.125,.876],[-1.106,.876],[-1.099,.853]],brass)
  j.lathe([[-1.089,.853],[-1.079,.867],[-1.052,.869],[-1.041,.816]],brushed)
  j.wire(.811,-1.038,.0097,gold)
  j.wire(.794,-1.021,.0051,black)
  j.wire(.779,-.86,.0056,black)
  j.wire(.787,-.847,.0097,gold)
  j.lathe([[-.862,.768],[-.847,.799],[-.839,.81],[-.787,.81],[-.779,.796]],enamel)
  j.wire(.808,-.841,.0078,gold)
  j.wire(.808,-.787,.0078,gold)
  j.lathe([[-.784,.774],[-.78,.803],[-.771,.812],[-.757,.814],[-.744,.799],
    [-.732,.774],[-.706,.76],[-.697,.744],[-.694,.721],[-.702,.68],[-.759,.642]],brass)
  j.wire(.771,-.72,.0108,gold)
  j.wire(.754,-.699,.0064,brushed)
  j.wire(.799,-.752,.0147,brushed)
  for(let i=0;i<120;i++){
    const angle=(i+.5)*turn/120
    const tick=new THREE.BoxGeometry(i%5?.0071:.0114,i%5?.014:.024,.009)
    j.around(tick,-1.065,.868,angle,i%5?brass:gold)
  }
  // Seven enamel stones set into the collar. Uncollected stones stay dark.
  for(let i=0;i<7;i++){
    const angle=(i-3)*.186
    const cut=(s:number,depth:number,kind:number)=>{
      const gem=new THREE.OctahedronGeometry(s,0)
      gem.scale(.843,1,.47)
      j.around(gem,-.8145,depth,angle,kind)
    }
    cut(.027,.815,gold)
    cut(.02,.822,7+i)
  }
  j.plaque(.802,.986,.177,black)
  j.plaque(.811,.978,.172,gold)
  j.plaque(.818,.959,.159,black)
  j.plaque(.822,.947,.151,label)
  for(const side of [-1,1]){
    const t=.529*side
    const stud=new THREE.SphereGeometry(.021,11,7)
    stud.scale(1,1,.553)
    j.around(stud,-.942,.825,t,brass)
    const slot=new THREE.BoxGeometry(.025,.004,.0036).rotateZ(.412*side)
    j.around(slot,-.942,.836,t,black)
    for(let i=0;i<6;i++){
      const knob=new THREE.SphereGeometry(.014,8,5).scale(1,1,.61)
      j.around(knob,-.954,.79,side*(.747+.185*i),gold)
    }
  }
  return j.finish()
}

const vs=/* glsl */`
  attribute float aKind;
  varying float vKind;
  varying vec3 vPosition;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec2 vUV;
  void main(){
    vKind=aKind;
    vUV=uv;
    vLocal=position;
    vNormal=normalize(mat3(modelMatrix)*normal);
    vPosition=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
  }
`
const fs=/* glsl */fragInput+studioGLSL+`
  varying float vKind;
  uniform sampler2D uType;
  uniform float uCount;
  vec3 jewel(float i){
    if(i>uCount-.5)return vec3(.028,.038,.039);
    if(i<.5)return vec3(1.,.623,.186);
    if(i<1.5)return vec3(.15,.804,.671);
    if(i<2.5)return vec3(1.,.233,.361);
    if(i<3.5)return vec3(.18,.541,1.);
    if(i<4.5)return vec3(.603,.361,1.);
    if(i<5.5)return vec3(.988,.34,.095);
    return vec3(1.,.887,.505);
  }
  void main(){
    vec3 n=normalize(vNormal);
    vec3 eye=normalize(cameraPosition-vPosition);
    if(dot(n,eye)<0.)n=-n;
    vec3 reflected=reflect(-eye,n);
    vec3 light=studio(reflected);
    float angle=atan(vLocal.x,vLocal.z);
    float h=vLocal.y;
    float facing=max(.0,dot(eye,n));
    float key=max(0.,dot(n,normalize(vec3(-.71,.617,.46))));
    float top=max(0.,n.y);
    float rim=1.-facing;
    vec3 c;
    if(vKind<.5){
      vec2 uv=vec2(angle*1.621,h*6.687+sin(angle*7.)*.069);
      float lines=grain(uv);
      float luster=soft(uv*vec2(1.189,12.71));
      c=mix(vec3(.039,.009,.003),vec3(.368,.102,.034),pow(lines,1.098)*.769+luster*.229);
      c*=.67+key*.47+top*.323;
      c+=light*vec3(.086,.031,.009)*(.552+.734*rim*rim+.3*luster);
      float ornamental=thin(h+.946+.033*sin(33.*angle),.00161,.0027)*thin(h+.947,.064,.014);
      c=mix(c,vec3(.741,.297,.046),ornamental*.673);
      c*=.961-.187*uDusk;
    }else if(abs(vKind-2.)<.25){
      c=mix(vec3(.006,.045,.059),uAccent,.504)*(.787+.345*key+.467*top);
      c+=light*vec3(.083,.063,.047)*(.537+.598*rim);
      c+=.012*cos(69.*angle);
    }else if(vKind>5.5&&vKind<6.5)c=vec3(.045,.018,.008)+light*.018;
    else if(vKind>6.5){
      c=jewel(vKind-7.)*(.493+.416*facing+.572*key);
      c+=light*(.192+rim*.41);
    }else{
      vec3 bronze=mix(vec3(.843,.344,.082),vec3(1.,.614,.251),sqrt(facing));
      float stripe=.75+.24*sin(angle*3.653+.3)+.131*sin(angle*11.149-.661);
      float scratch=soft(vec2(14.163*angle,1981.*h));
      float rough=abs(vKind-4.)<.25?.342:abs(vKind-3.)<.25?.292:.082;
      float glow=abs(vKind-5.)<.25?1.43:1.;
      float trough=1.-smoothstep(.054,.348,abs(reflected.y+.066));
      float sweep=exp(-sq(reflected.y-.218)*27.)*(.512+.482*cos(angle*3.55+.777));
      float polish=.487+.306*stripe+.211*scratch;
      c=bronze*glow*(.059+.087*key+.074*top+stripe*.085+.044*scratch);
      c+=bronze*light*(.823-rough+.227*rim)*polish;
      c*=1.-(.391-.216*rough)*trough;
      c+=vec3(1.,.829,.436)*pow(max(0.,dot(reflected,normalize(vec3(-.47,.064,.84)))),74.)*.673;
      c+=vec3(.847,.567,.231)*sweep*(.27+.611*scratch)*(1.-rough);
      c*=1.-.233*uDusk;
      if(abs(vKind-3.)<.25){
        float stamp=texture2D(uType,vUV).r;
        float bevel=texture2D(uType,vUV+vec2(-.0025,.011)).r;
        float silk=.338+.186*smoothstep(-.518,.498,angle)+.084*sin(6.6*angle+.36);
        c=mix(c,c*.54+bronze*silk,.869);
        c+=vec3(.169,.103,.072)*exp(-sq(5.1*angle+.249+vUV.y*.889)*2.8);
        c+=vec3(.488,.312,.13)*max(0.,bevel-stamp);
        c=mix(c,vec3(.045,.014,.008)+vec3(.046,.027,.006)*max(0.,stamp-bevel),stamp);
      }
    }
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <colorspace_fragment>
  }
`

/** Canvas stores a relief mask only. Portrait lighting and brass remain 3D. */
export class Pedestal {
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private canvas=document.createElement('canvas')
  private relief:THREE.CanvasTexture
  private selected=-1
  private disposed=false
  constructor(framing:Framing,count:number){
    this.canvas.width=1152;this.canvas.height=204
    this.relief=new THREE.CanvasTexture(this.canvas)
    this.relief.name='Bottle · engraved station name'
    this.relief.anisotropy=4
    const mat=new THREE.ShaderMaterial({
      name:'Carved walnut and chased brass',
      uniforms:{...framing.studio,uType:{value:this.relief},uCount:{value:count}},
      side:THREE.DoubleSide,vertexShader:vs,fragmentShader:fs,
    })
    this.mesh=new THREE.Mesh(buildStand(),mat)
    this.mesh.name='Bottle · walnut, brass and fired enamel'
    if(document.fonts?.ready)void document.fonts.ready.then(()=>{
      if(!this.disposed&&this.selected>=0)this.impress()
    })
  }
  choose(index:number){
    if(this.selected!==index){this.selected=index;this.impress()}
  }
  private impress(){
    const port=ports[this.selected]
    const g=this.canvas.getContext('2d',{alpha:false})!
    g.fillStyle='#000'
    g.fillRect(0,0,1152,204)
    g.strokeStyle=g.fillStyle='#fff'
    g.textAlign='center'
    g.textBaseline='middle'
    g.font='700 145px TideSerif,"Noto Serif SC",SimSun,serif'
    const label=Array.from(port.name)
    label.forEach((char,i)=>g.fillText(char,569+(i-(label.length-1)/2)*158,106))
    g.font='500 91px TideRoman,Georgia,serif'
    g.fillText(String(this.selected+1).padStart(2,'0'),924,113)
    g.lineWidth=3.5
    g.beginPath()
    for(const x of [303,823]){
      g.moveTo(x,51);g.lineTo(x,154)
    }
    g.stroke()
    g.save()
    g.translate(138,42);g.scale(5.04,5.04)
    g.lineCap='round';g.lineJoin='round';g.lineWidth=1.54
    g.stroke(new Path2D(strokes[port.id]))
    g.restore()
    this.relief.needsUpdate=true
  }
  dispose(){
    this.disposed=true
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose();this.mesh.material.dispose()
    this.relief.dispose()
    this.canvas.width=1;this.canvas.height=1
  }
}
