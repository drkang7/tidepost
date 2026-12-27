import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import type {Room} from './room'
import { p } from './joinery'
import { nightVisitor } from './visitor'
import { O, randomStream, TAU, type V } from '../vessel/model'

/** A separate offshore stage beyond the actual opening. The fishing boats,
 * breakwater, beacon and gulls are 3D miniatures. Sky and sea share a ray so
 * the horizon stays horizontal during a pan or a portrait crop. */
const shader=/* glsl */`
  varying vec3 vLook;
  uniform float uNight;
  uniform float uTime;
  uniform float uSail;
  uniform float uVisit;
  float hash(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.143,.137,.19771));
    v+=dot(v,v.yzx+17.761);return fract((v.x+v.z)*v.y);
  }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float ridge(float x,float phase) {
    return .542*noise(vec2(14.41*x,phase))+.278*noise(vec2(31.1*x,phase+11.))+
      .158*noise(vec2(63.61*x,phase+8.4))+.052*noise(vec2(129.32*x,phase));
  }
  vec3 sky(vec2 p){
    float t=smoothstep(-.018,.158,p.y);
    vec3 low=mix(vec3(.982,.564,.27),vec3(.13,.266,.48),uNight);
    vec3 high=mix(vec3(.082,.263,.44),vec3(.005,.012,.054),uNight);
    vec3 col=mix(low,high,t);
    float cloud=noise(vec2(p.x*9.67-uTime*.017,p.y*24.2))
      +.317*noise(vec2(p.x*23.11,p.y*62.2)+1.61)
      +.161*noise(p*74.);
    float mask=smoothstep(.696,.736,cloud+min(0.,(.13-p.y)*3.));
    vec3 tint=mix(vec3(.936,.691,.481),vec3(.084,.211,.389),uNight);
    col=mix(col,tint,mask*.737);
    col=mix(col,mix(vec3(1.,.95,.771),vec3(.159,.28,.39),uNight),.683*mask*(1.-smoothstep(.74,.81,cloud)));
    vec2 cell=vec2(p.x*136.,p.y*133.);
    float star=step(.951,hash(floor(cell)))*(1.-smoothstep(.03,.199,length(fract(cell)-.5)));
    col+=vec3(.83,.923,1.)*star*uNight;
    vec2 sun=vec2(-.063,.065);
    vec2 moon=vec2(-.063,.08);
    float s=length(p-sun),m=length(p-moon);
    col+=vec3(1.,.587,.178)*(.391*exp(-s*14.46)+.107*exp(-s*4.07))*(1.-uNight);
    col=mix(col,vec3(1.,.997,.948),(1.-uNight)*(1.-smoothstep(.024,.025,s)));
    col+=vec3(.121,.238,.409)*.946*exp(-m*18.38)*uNight;
    float crescent=(1.-smoothstep(.022,.023,m))*smoothstep(.0206,.022,length(p-moon-vec2(.007,.006)));
    col=mix(col,vec3(.998,.914,.72),uNight*crescent);
    float a=ridge(p.x,.161)*.091-.019,b=ridge(p.x+1.817,.811)*.067-.02;
    float c=ridge(p.x-2.12,.231)*.034-.017;
    col=mix(col,mix(vec3(.71,.538,.408),vec3(.086,.191,.302),uNight),.684*(1.-smoothstep(a-.001,a+.001,p.y)));
    col=mix(col,mix(vec3(.347,.429,.389),vec3(.036,.091,.204),uNight),.834*(1.-smoothstep(b-.001,b+.001,p.y)));
    col=mix(col,mix(vec3(.153,.339,.338),vec3(.019,.053,.136),uNight),1.-smoothstep(c-.001,c+.001,p.y));
    return col;
  }
  vec3 water(vec2 p) {
    float d=abs(p.y)+.021;
    vec2 uv=vec2(p.x/d,-.623/d);
    float near=smoothstep(.004,.189,-p.y);
    float wind=noise(vec2(uv.x*2.762+uTime*.36,uv.y*4.16-uTime*.521));
    float chop=noise(vec2(uv.x*8.349-uTime*.661,uv.y*13.143+uTime*1.14));
    float wave=.68*wind+.32*chop;
    vec3 cyan=vec3(.034,.249,.32),navy=vec3(.007,.036,.088);
    vec3 col=mix(mix(vec3(.285,.459,.491),cyan,near),mix(vec3(.058,.151,.24),navy,near),uNight);
    col*=.749+wave*.473;
    float streak=smoothstep(.616,.856,wave);
    float light=abs(p.x+.063+.207*(chop-.5)*(near+.273));
    float beam=exp(-light*19.);
    col+=mix(vec3(1.,.619,.316),vec3(.323,.774,1.),uNight)*beam*(.233+1.993*streak);
    col+=vec3(.28,.321,.416)*smoothstep(.738,.84,wave)*(.484-.27*uNight);
    // Continue the camera ray in the mirrored half-space below the sea.
    // Small transverse offsets turn each reflected silhouette into ripples.
    if (p.y<-.064) {
      vec2 ray=vec2(p.x,-p.y);
      vec2 mirror=vec2(cameraPosition.x,-.526-cameraPosition.y);
      vec2 pier=mirror+ray*(cameraPosition.z+7.993);
      pier+=vec2((wind-.5)*.343+(chop-.5)*.186,(wave-.5)*.227);
      float land=(1.-smoothstep(1.129,1.33,abs(pier.x+1.92)))*(1.-smoothstep(.126,.327,pier.y));
      float shadow=1.-smoothstep(.094,.21,abs(pier.x+1.94));
      vec3 wall=mix(vec3(.747,.538,.387),vec3(.639,.184,.109),step(.5,fract((pier.y-.163)*1.74)));
      col=mix(col,wall*(1.-.792*uNight),.419*shadow);
      col=mix(col,col*.314+vec3(.025,.033,.033),.741*land);
      float gold=exp(-7.026*abs(pier.x+1.94))*(.411+.589*streak)*uNight;
      col+=vec3(.938,.52,.138)*gold*(1.-land);
      vec2 boat=mirror+ray*(cameraPosition.z+6.69);
      boat.x+=-uSail+(chop-.5)*.229;
      boat.y+=.286+(wind-.5)*.163;
      if(abs(boat.x)<.684&&boat.y>-.034){
        float sail=1.-smoothstep(.916,1.015,abs(boat.x)*1.966+boat.y);
        col=mix(col,vec3(.793,.632,.389)*(1.-uNight*.734),.581*sail);
        col*=.421+.579*smoothstep(.118,.22,boat.y);
      }
      float waterZ=cameraPosition.z+(.263+cameraPosition.y)/p.y;
      float froth=exp(-abs(waterZ+7.634+(wind-.5)*.142)*23.)*land;
      froth+=exp(-abs(waterZ+6.569+(wind-.5)*.137)*26.)*(1.-smoothstep(.523,.819,abs(boat.x)));
      col+=vec3(.644,.75,.723)*(.713+.381*wave)*froth*(1.-.633*uNight);
      if(uVisit>.001){
        vec2 glow=mirror+ray*(cameraPosition.z+5.836);
        float path=exp(-abs(glow.x+.619+(wind-.5)*.479)*1.63)*smoothstep(-.573,.153,glow.y);
        col+=vec3(.039,.52,.631)*path*uVisit*(.221+1.281*streak);
      }
    }
    return col;
  }
  void main(){
    vec2 p=vLook.xy/max(.01,-vLook.z);
    vec3 result=p.y>-.004?sky(p):water(p);
    float mist=exp(-abs(p.y+.004)*126.);
    result+=mix(vec3(.368,.254,.17),vec3(.053,.107,.146),uNight)*mist;
    gl_FragColor=vec4(result,1.);
    #include <colorspace_fragment>
  }
`

export function coast(room:Room) {
  const t={value:0},night={value:0},sailX={value:0},visit={value:0}
  let visitor:ReturnType<typeof nightVisitor>|undefined
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array([-62,-36,-28,62,-36,-28,62,36,-28,-62,36,-28]),3))
  g.setIndex([0,1,2,0,2,3])
  const material=new ShaderMaterial({
    uniforms:{uTime:t,uNight:night,uSail:sailX,uVisit:visit},toneMapped:false,
    vertexShader:'varying vec3 vLook; void main(){vec4 world=modelMatrix*vec4(position,1.);vLook=world.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*world;}',
    fragmentShader:shader,
  })
  const backdrop=new Mesh(g,material)
  backdrop.name='窗外 · 海面与晚霞'
  room.root.add(backdrop)
  const sea=new Mesh(new PlaneGeometry(112,28),material)
  sea.name='外港 · 近岸水线'
  sea.position.set(0,-.263,-15.34)
  sea.rotation.x=-Math.PI*.5
  room.root.add(sea)
  const shore=room.parts(),random=randomStream(374)
  // Layered shelves of dark stone with lighter dry caps.
  for(let i=0;i<19;i++){
    const x=-4.167+.117*i,z=-8.046+random()*.252
    const h=.188+.127*random(),r=.131+.176*random(),n=6,start=shore.length
    const angle=random()*TAU
    for(let j=0;j<4;j++){
      for(let k=0;k<n;k++){
        const a=k*TAU/n+angle
        const w=r*[1.18,1.096,.897,.683][j]*(.921+.142*random())
        shore.point(x+w*Math.cos(a),-.291+h*[0,.41,.877,1][j]+.046*random(),z-w*1.24*Math.sin(a),
          [0x224145,0x3e5c5a,0x526d64,0x8c8667][j],.857+.172*random())
      }
      if(j)shore.join(start+(j-1)*n,start+j*n,n)
    }
    shore.cover(start+n*3,n)
    if(i<9&&i%2===0){
      const tree=x-.078
      shore.post([tree,.154,z],.203,.021,p.grain,6)
      for(let j=0;j<3;j++)shore.post([tree+.021*j,.208+.082*j,z],.274,.12-.023*j,
        j%2?0x396455:0x416d5c,8,.018)
    }
  }
  shore.at([-3.15,.066,-7.993],O,()=>{
    shore.post([0,-.017,0],.179,.268,0x69786b,15,.224)
    shore.post([0,.037,0],.073,.226,0xac967b,15)
    shore.post([0,.202,0],.414,.195,0xffe2ac,17,.173)
    shore.post([0,.548,0],.286,.173,0xbc4140,17,.152)
    shore.post([0,.825,0],.296,.152,0xffe2ac,17,.127)
    shore.post([0,1.104,0],.27,.127,0xbb3329,17,.115)
    shore.post([0,1.26,0],.076,.204,p.navy,18)
    shore.hoop([0,1.371,0],.204,.009,p.navy,17,5)
    shore.post([0,1.419,0],.266,.13,p.keeper,17)
    for(let j=0;j<6;j++){
      const a=TAU*j/6
      shore.post([.132*Math.sin(a),1.396,.132*Math.cos(a)],.219,.009,p.navy,5)
      shore.post([.204*Math.sin(a),1.319,.204*Math.cos(a)],.124,.007,p.navy,5)
    }
    shore.post([0,1.584,0],.157,.204,0x963623,17,.017)
    shore.post([0,1.687,0],.147,.012,p.navy,7)
    for(let i=0;i<3;i++)shore.panel([0,.293+i*.306,.177-i*.027],.045,.084,.029,p.navy,.008)
    shore.panel([0,.12,.194],.091,.151,.018,p.navy,.014)
    shore.post([0,1.518,0],.029,.201,p.navy,16)
    shore.tri([0,1.737,0],[.142,1.698,0],[0,1.662,0],p.vermilion)
  })
  for(let i=0;i<3;i++){
    const x=-2.742+.31*i,y=.014+.101*random(),z=-7.846-.13*i
    shore.at([x,y,z],[0,.16-.21*i,0],()=>{
      shore.box([0,.106,0],[.279,.316,.317],i===2?0xe8c18f:0xffe9bd)
      for(const s of [-1,1]) {
        shore.at([s*.085,.312,0],[0,0,-s*.626],()=>shore.box(O,[.214,.041,.379],0xbc4533,.009))
        shore.panel([s*.066,.146,.163],.064,.086,.01,p.keeper)
      }
      shore.post([.089,.342,0],.187,.024,p.pillar,6)
      shore.tri([-.136,.259,.158],[.136,.259,.158],[0,.382,.158],0xffdeae)
    })
  }
  for(let i=0;i<8;i++)shore.post([-3.114+i*.147,.103,-7.535],.09,.009,p.cream,6)
  shore.horizontal([-2.6,.144,-7.535],1.03,.011,p.cream,6)
  const tower=room.seal('防波堤 · 小灯塔',shore,room.root,false,true)
  tower.position.x=1.21
  const glow={value:0}
  const beam=new Mesh(new PlaneGeometry(4.26,.951),new ShaderMaterial({
    uniforms:{gain:glow},side:DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    blending:AdditiveBlending,forceSinglePass:true,
    vertexShader:`varying vec2 vUV;
      void main(){
        vUV=uv;
        vec3 v=position+vec3(2.13,0.,0.);
        v.y*=.196+.804*uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`varying vec2 vUV;uniform float gain;
      void main(){
        float a=(1.-smoothstep(.224,.502,abs(vUV.y-.5)))*(1.-smoothstep(.026,.97,vUV.x));
        gl_FragColor=vec4(1.,.669,.239,a*gain);
        #include <colorspace_fragment>
      }`,
  }))
  beam.name='扫过外港的灯光'
  beam.position.set(-1.94,1.486,-7.931)
  beam.frustumCulled=false
  room.root.add(beam)
  const sail=room.parts()
  sail.ball([0,0,0],[.612,.128,.128],p.navy,14,7)
  sail.box([0,.073,0],[1.063,.049,.188],p.ivory,.016)
  sail.post([0,.618,0],1.151,.016,p.pillar,7)
  for(const s of [-1,1]){
    const root:V=[s*.027,.167,0],up:V=[s*.027,s>0?.859:1.087,0],edge:V=[s*.459,.211,0]
    const bottom:V=[s*.241,.148,.061],peak:V=[s*.251,s>0?.521:.639,.047],full:V=[s*.148,.426,.098]
    const c=s>0?0xffe79b:0xfff5c7
    sail.tri(root,bottom,full,c,.84)
    sail.tri(bottom,edge,full,c,.968)
    sail.tri(edge,peak,full,c,1.117)
    sail.tri(peak,up,full,c)
    sail.tri(up,root,full,c,.889)
    sail.rod([s*.51,.087,0],[0,1.09,0],.005,p.pillar,4)
  }
  sail.box([-.223,.123,0],[.183,.077,.158],p.teak,.006)
  for(let i=0;i<4;i++)sail.disc([-.318+i*.176,.012,.118],.023,.011,p.light,7)
  sail.tri([-.219,1.127,0],[0,1.073,0],[0,1.191,0],0xc0392a)
  const boat=room.seal('海湾里的白帆',sail,room.root,false,true)
  const gulls=room.parts()
  for(let i=0;i<5;i++){
    const x=i*.64,y=.111*Math.sin(i*2.68)
    gulls.pipe([[x-.249,y+.071,0],[x-.113,y+.081,0],[x,y,0],[x+.133,y+.073,0],[x+.243,y+.041,0]],
      [.004,.026,.033,.024,.003],p.moss,5)
  }
  const flock=room.seal('窗前掠过的银鸥',gulls,room.root,false,true)
  room.pulses.push(f=>{
    const wind=f.still?0:f.time
    t.value=wind;night.value=f.night
    visit.value=f.glimmer
    if(f.glimmer>.001&&!visitor)visitor=nightVisitor(room)
    visitor?.(f)
    const turn=wind*.686-.549
    beam.rotation.y=turn
    beam.visible=f.night>.005
    glow.value=(.137+.161*Math.cos(turn)**2)*f.night
    sailX.value=(-.346+.652*Math.sin(wind*.091))*(1-f.glimmer)+2.48*f.glimmer
    boat.position.set(sailX.value,-.286+.012*Math.sin(wind*2.15),-6.69)
    boat.rotation.z=.034*Math.sin(wind*1.88)
    flock.visible=f.night<.66
    flock.position.set(-6.71+(wind*.71)%12.67,1.846+.127*Math.sin(wind*.76),-11.841)
    flock.rotation.z=.074*Math.sin(wind*1.172)
  })
}
