import * as THREE from 'three'

export type V3=[number,number,number]
type XY=[number,number]
const tau=2*Math.PI
const cream=0xfff0be,pearl=0xfffae8,gold=0xffbb48,brass=0xb0692e,red=0xd64831,navy=0x214359
const palette=new Map<number,THREE.Color>()

/** Folded brass and enamel miniatures. World-facing normals are recovered
 * after the instance transform so the same facets work for either handedness. */
class Paper {
  private coords:number[]=[]
  private colors:number[]=[]
  tri(a:V3,b:V3,c:V3,tint:number){
    this.coords.push(...a,...b,...c)
    let k=palette.get(tint)
    if(!k)palette.set(tint,k=new THREE.Color(tint))
    this.colors.push(k.r,k.g,k.b,k.r,k.g,k.b,k.r,k.g,k.b)
  }
  quad(a:V3,b:V3,c:V3,d:V3,tint:number){
    this.tri(a,b,c,tint);this.tri(c,d,a,tint)
  }
  fold(rim:XY[],crest:V3,tint:number,shadow:number,z=0){
    for(let j=0;j<rim.length;j++){
      const a=rim[j],b=rim[(j+1)%rim.length]
      this.tri([a[0],a[1],z],[b[0],b[1],z],crest,j%2?shadow:tint)
    }
  }
  disk(x:number,y:number,r:number,tint:number,z=0,n=8){
    const p=(j:number):V3=>[x+Math.cos(tau*j/n)*r,y+Math.sin(tau*j/n)*r,z]
    for(let j=0;j<n;j++)this.tri([x,y,z+.13*r],p(j),p(j+1),tint)
  }
  stripe(a:XY,b:XY,r:number,tint:number,z=0){
    const u=b[0]-a[0],v=b[1]-a[1],len=Math.hypot(u,v)||1
    const dx=v*r/len,dy=-u*r/len
    this.quad([a[0]+dx,a[1]+dy,z],[a[0]-dx,a[1]-dy,z],[b[0]-dx,b[1]-dy,z],[b[0]+dx,b[1]+dy,z],tint)
  }
  block([x,y,z]:V3,[w,h,d]:V3,c:number){
    const q=(i:number,j:number,k:number):V3=>[x+.5*w*i,y+.5*h*j,z+.5*d*k]
    for(const s of [-1,1]){
      this.quad(q(s,-1,-1),q(s,1,-1),q(s,1,1),q(s,-1,1),c)
      this.quad(q(-1,s,-1),q(1,s,-1),q(1,s,1),q(-1,s,1),c)
      this.quad(q(-1,-1,s),q(1,-1,s),q(1,1,s),q(-1,1,s),c)
    }
  }
  finish(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.coords,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

export function ornament(index:number){
  const b=new Paper()
  if(index===0){
    b.stripe([-.104,-.963],[.038,.757],.052,brass)
    const grain=(a:number,c:number,s:number,d:number)=>{
      const q=(x:number,y:number):XY=>[a+x*s+Math.sign(s)*y*.28,c+y*d]
      const v=q(.416,.334)
      b.fold([q(0,0),q(.021,.493),q(.681,.819),q(.714,.278)],[v[0],v[1],.192],0xffdc77,gold,.041)
    }
    for(let i=0;i<3;i++){
      for(const s of [-1,1])grain(-.021+i*.026,-.531+i*.353,s*.508,.623)
    }
    b.fold([[-.139,.573],[.041,1.057],[.224,.594],[.081,.367]],[.062,.64,.167],cream,gold)
  }else if(index===1){
    b.disk(0,.657,.19,gold)
    b.fold([[-.703,-.218],[-.457,.024],[-.362,.461],[0,.692],[.362,.461],[.457,.024],[.703,-.218]],
      [.076,.231,.39],0x6fddcb,0x268c8d)
    b.stripe([-.717,-.239],[.717,-.239],.078,cream,.051)
    b.disk(.0,-.416,.13,gold,.069)
    b.quad([-.054,-.489,.01],[.096,-.527,.004],[.192,-.994,.109],[-.089,-.877,.073],red)
  }else if(index===2){
    for(let j=0;j<5;j++){
      const t=j*tau/5
      const p=(x:number,y:number):V3=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t),.284*x-.062*Math.abs(y)]
      const a=p(.061,0),c=p(.501,.349),d=p(.882,.216),e=p(.782,.0),f=p(.871,-.218),g=p(.501,-.349)
      b.tri(a,c,d,0xffa8b2);b.tri(a,d,e,0xffdabe)
      b.tri(a,e,f,0xffedca);b.tri(a,f,g,0xfc89a3)
    }
    b.disk(0,0,.176,0xffcb4e,.117)
  }else if(index===3){
    for(const s of [-1,1]){
      const a:V3=[0,.133,-.071],tip:V3=[1.036*s,.729,-.071]
      const g:V3=[s*.446,.469,-.173],curve:V3=[s*.762,.04,-.111]
      const base:V3=[0,-.737,.13],u:V3=[s*.211,-.595,.106],ridge:V3=[s*.429,.168,.123]
      b.tri(a,g,ridge,0x95e4eb);b.tri(g,ridge,tip,0xe1f9ef)
      b.tri(tip,ridge,curve,0x4e99cf);b.tri(ridge,curve,u,0x2b83b2)
      b.tri(a,ridge,u,0x65c3cf);b.tri(a,u,base,0x3d91c4)
    }
  }else if(index===4){
    const border:XY[]=[]
    for(let j=0;j<16;j++){
      const a=tau*j/16,r=j%2?.209:j%4?.443:.998
      border.push([Math.cos(a)*r,Math.sin(a)*r])
    }
    b.fold(border,[0,0,.21],0xffda84,0xfff4d7)
    b.fold(border,[0,0,-.21],0x91e9ff,0xbea9fc)
  }else if(index===5){
    const pivot:V3=[.0,-.743,.134]
    const edge=(t:number,r:number,z:number):V3=>[Math.sin(t)*r,-.585+Math.cos(t)*r,z]
    for(let i=-3;i<=3;i++){
      const theta=i*.247
      const apex=edge(theta,1.229,.246)
      b.tri(pivot,edge(theta-.135,1.128,0),apex,0xffbb8c)
      b.tri(pivot,apex,edge(theta+.134,1.128,0),0xffe6c1)
    }
    b.disk(0,-.586,.169,gold,.157)
  }else{
    const a:V3=[-.854,.561,0],h:V3=[.854,.561,0],c:V3=[.854,-.548,0],d:V3=[-.854,-.548,0]
    b.quad(a,h,c,d,cream)
    b.tri(a,h,[0,-.151,.079],pearl)
    for(const s of [-1,1]){
      b.stripe([s*.842,.563],[0,-.137],.048,red,.088)
      b.stripe([s*.842,-.536],[s*.281,.063],.029,brass,.032)
      b.stripe([s*.842,.563],[0,-.137],.033,red,-.017)
    }
    b.disk(0,-.118,.138,red,.102)
  }
  return b.finish()
}

export function launch(){
  const m=new Paper()
  // Length here is 2.2. The completed skiff is about a sixth of a glass radius.
  const frames=[
    [-1.061,.306,.214],[-.753,.391,.22],[-.014,.422,.234],[.695,.369,.253],[.971,.206,.328],[1.153,.018,.411],
  ]
  const ring=(i:number,k:number,s:number):V3=>{
    const [z,b,h]=frames[i]
    return [s*b*[.564,.967,1,1.033][k],[-.149,.058,h-.053,h][k],z]
  }
  for(let i=1;i<frames.length;i++){
    for(const s of [-1,1])for(let j=0;j<3;j++){
      m.quad(ring(i-1,j,s),ring(i,j,s),ring(i,j+1,s),ring(i-1,j+1,s),[navy,red,cream][j])
    }
    m.quad(ring(i-1,3,-1),ring(i,3,-1),ring(i,3,1),ring(i-1,3,1),0xac6534)
  }
  for(let j=0;j<3;j++)m.quad(ring(0,j,-1),ring(0,j,1),ring(0,j+1,1),ring(0,j+1,-1),[navy,red,cream][j])
  m.block([0,.497,.076],[.643,.517,.804],cream)
  m.block([0,.593,.081],[.672,.223,.828],0x214858)
  m.block([0,.814,.061],[.782,.142,.984],red)
  m.block([0,.886,.061],[.797,.04,.995],navy)
  for(const s of [-1,1]){
    for(const z of [-.216,.043,.311])m.block([s*.339,.613,z],[.012,.162,.169],0xffcb69)
    m.block([s*.173,.605,.508],[.204,.138,.031],0xffc967)
    m.block([s*.389,.128,.032],[.083,.233,.192],navy)
  }
  m.block([0,.962,-.251],[.192,.24,.197],navy)
  m.block([0,1.071,-.251],[.213,.083,.221],red)
  m.block([0,.969,.317],[.15,.176,.156],0xffde78)
  m.block([0,.692,-.757],[.041,.996,.036],PINE)
  m.tri([0,1.191,-.757],[0,1.021,-.757],[.027,1.08,-1.278],0xef604d)
  m.block([0,.338,-.63],[.411,.21,.326],0xc0814e)
  m.block([0,.346,-.635],[.087,.225,.334],pearl)
  return m.finish()
}
const PINE=0x75513d

export const trinketVS=/* glsl */`
  varying vec3 vColor0;
  varying vec3 vView;
  void main(){
    vColor0=color;
    vec4 p=vec4(position,1.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
    #endif
    vec4 v=modelViewMatrix*p;
    vView=v.xyz;
    gl_Position=projectionMatrix*v;
  }
`
export const trinketFS=/* glsl */`
  uniform float uDusk;
  uniform float uGlaze;
  varying vec3 vColor0;
  varying vec3 vView;
  void main(){
    vec3 n=normalize(cross(dFdx(vView),dFdy(vView)));
    float light=max(0.,dot(n,normalize(vec3(-.647,.581,.486))));
    float rim=pow(1.-abs(dot(n,normalize(-vView))),2.);
    float spec=pow(max(0.,dot(n,normalize(vec3(.585,.428,.786)))),24.);
    float k=mix(1.,mix(.583,1.19,uGlaze),uDusk);
    vec3 lit=vColor0*(.663+.447*light+.273*rim)*k;
    lit+=vec3(1.,.848,.593)*(spec*.663+.151*rim)*uGlaze;
    gl_FragColor=vec4(lit,1.);
    #include <colorspace_fragment>
  }
`
