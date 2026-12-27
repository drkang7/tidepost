import * as THREE from 'three'
import {ports} from '../../content/world'
import type {Quality} from '../../contracts'
import type {HarborIsland} from '../index'
import type {Framing} from './framing'
import {WATERLINE,type Turntable} from './motion'
import {seaGLSL} from './surface'
import {studioGLSL} from './polish'

// Daylight glazes, sun bearing above the horizon, and lunar phase.
const almanac=[
  [0x68c0eb,-.212,.262,.46], // windmill
  [0x56c8c7,-.151,.309,1],   // bell
  [0x98c8e9,.237,.216,.23],  // garden
  [0x64a7d7,.213,.314,.83],  // whale
  [0x718cd4,.219,.282,.31],  // stars
  [0xfab584,-.229,.141,.08], // dawn
  [0x60cfeb,.238,.298,1],    // lighthouse
] as const

const skyVS=/* glsl */`
  varying vec2 vUV;
  void main(){vUV=uv;gl_Position=vec4(position.xy,.999999,1.);}
`
const skyFS=/* glsl */studioGLSL+`
  varying vec2 vUV;
  uniform vec2 uBearing;
  uniform float uHorizon;
  uniform float uTheme;
  uniform vec3 uClear;
  uniform vec3 uSun;
  uniform float uRouteTime;
  uniform int uPort;
  uniform vec2 uRoute[7];
  uniform vec3 uBeacons[7];

  // All seven positions are the actual voyage, foreshortened over the island.
  // The shooting star lays the route a leg at a time, finishing at this seal.
  vec3 nightPost(vec2 uv,float px){
    vec3 result=vec3(0.);
    float trace=1.-smoothstep(4.9,6.4,uRouteTime);
    float last=1.-smoothstep(7.6,9.32,uRouteTime);
    for(int i=0;i<7;i++){
      int j=(i+uPort+1)%7;
      int k=(j+6)%7;
      vec2 a=uRoute[k];
      vec2 segment=uRoute[j]-a;
      vec2 d=uv-uRoute[j];
      float age=uRouteTime-.481*float(i);
      if(age<0.)break;
      float blink=smoothstep(.342,.523,age)*(i==6?last:trace);
      float beam=1.+.71*exp(-sq(age-.61)*8.);
      float size=(i==6?.012:.008)*beam;
      vec2 f=abs(d)/max(size,.001);
      float four=exp(-8.5*min(f.x,f.y)-.69*max(f.x,f.y));
      float glow=exp(-dot(f,f)*.154);
      float core=exp(-dot(f,f)*2.71);
      vec3 ink=mix(uBeacons[j],vec3(1.),.217);
      result+=ink*(.32*glow+1.48*four+.94*core)*blink;
      vec2 q=uv-a;
      float u=clamp(dot(q,segment)/dot(segment,segment),0.,1.);
      float v=length(q-segment*u);
      float covered=smoothstep(0.,1.,age/.481);
      float dashed=.67+.33*cos(62.832*u);
      float line=thin(v,.00073,px)*smoothstep(-.016,.017,covered-u);
      result+=ink*(.422*dashed*line+.071*exp(-118.*v)*line)*trace;
      vec2 head=q-segment*covered;
      result+=vec3(1.,.774,.356)*exp(-dot(head,head)*13530.)*trace*(1.-smoothstep(.42,.61,age));
    }
    return result;
  }

  float bank(vec2 p,float s){
    float haze=soft(p*vec2(6.,9.))-.5;
    float lip=(.475+.392*sin(p.x*11.27+s)+.21*cos(p.x*19.1+s))*.071;
    return 1.-smoothstep(lip-.007,lip+.002,p.y+.021*haze);
  }
  float cloud(vec2 p){
    vec2 k=vec2(p.x,p.y*1.22);
    float a=length(k-vec2(-.11,.017))-.064;
    float b=length(k-vec2(-.047,.048))-.094;
    float c=length(k-vec2(.041,.029))-.087;
    float d=length(k-vec2(.118,.016))-.063;
    float e=length(k-vec2(.189,.006))-.033;
    float f=min(min(a,b),min(min(c,d),e));
    return (1.-smoothstep(-.009,.005,f+.018*(soft(k*41.)-.5)))*smoothstep(-.06,-.021,k.y);
  }
  float stars(vec2 p,float salt){
    vec2 coord=floor(p),f=fract(p)-.5;
    float rnd=hash(coord+salt);
    f+=vec2(rnd-.5,hash(coord.yx-salt)-.5)*.735;
    float scale=.014+.026*rnd;
    float r2=dot(f,f)/(scale*scale);
    return (exp(-r2)+.16*exp(-.093*r2))*smoothstep(.676,.968,rnd);
  }
  void main(){
    vec2 uv=vUV;
    vec2 p=uv-vec2(.5,uHorizon);
    float t=.116*uClock+1.957*uBearing.y;
    float skyY=clamp(p.y+.054,0.,1.);
    vec3 oat=mix(vec3(.937,.731,.462),vec3(.993,.459,.242),uTheme);
    vec3 day=mix(oat,vec3(.251,.72,.822),smoothstep(-.061,.233,skyY));
    day=mix(day,vec3(.038,.361,.632),smoothstep(.183,.623,skyY));
    day=mix(day,uClear,.417*smoothstep(.041,.387,skyY));
    day+=.027*uAccent;
    vec3 dark=mix(vec3(.084,.266,.369),vec3(.011,.047,.159),smoothstep(-.028,.393,skyY));
    dark=mix(dark,vec3(.009,.015,.079),smoothstep(.184,.648,skyY));
    float glow=pow(max(0.,sin(p.x*11.8+t*.491+1.843*sin(p.y*4.362+t*.263))),2.);
    float wave=exp(-sq(p.y-.41-.084*sin(t*.191+p.x*6.751))*41.);
    float bands=.53+.198*sin(66.*p.x-4.*p.y+1.414*sin(28.*p.x+t))+.247*soft(vec2(28.*p.x,p.y+t));
    dark+=mix(vec3(.019,.337,.278),uClear*.419,.4)*bands*(.781*glow+.314)*wave;
    dark+=vec3(.507,.793,1.)*(stars(uv*21.81,1.732)+stars(uv*38.71,27.713))*smoothstep(.139,.391,p.y);
    vec3 sky=mix(day,dark,uDusk);
    vec2 skyPos=vec2(uSun.x+.046*uBearing.y,uSun.y+.82*uHorizon-.416);
    skyPos*=min(1.,.373/length(skyPos));
    vec2 delta=uv-.5-skyPos;
    float sun=length(delta);
    vec3 disc=mix(vec3(1.,.968,.703),vec3(.895,.933,1.),uDusk);
    float moon=length(delta+vec2(.022+.106*uSun.z,-.009));
    float phase=mix(1.,.047+.953*smoothstep(.049,.054,moon),uDusk);
    sky+=disc*exp(-58.*sun*sun)*mix(.382,.091,uDusk);
    sky+=disc*(.054+.024*uDusk)*thin(sun-.075,.0002,.0026);
    sky=mix(sky,disc,(1.-smoothstep(.052,.054,sun))*phase);
    vec2 q=p;
    q.x+=.073*sin(.321*t);
    float wisps=max(cloud((q-vec2(-.32,.168))*vec2(.826,1.17)),cloud((q-vec2(.308,.201))*vec2(1.056,1.727)));
    vec3 fluff=mix(vec3(.812,.859,.891),vec3(.127,.225,.393),uDusk);
    sky=mix(sky,fluff,wisps*.66);
    sky=mix(sky,mix(vec3(.417,.634,.672),vec3(.039,.116,.226),uDusk),bank(p+vec2(.056*sin(t),.009),3.2)*.802);
    sky=mix(sky,mix(vec3(.215,.511,.562),vec3(.027,.083,.167),uDusk),bank(p+vec2(.102*uBearing.y,.035),.938)*.797);
    float line=exp(-sq(p.y+.042)*1469.);
    sky+=vec3(.341,.232,.163)*line*(1.-.852*uDusk);
    float pixel=fwidth(vUV.x);
    if(uRouteTime>0.&&vUV.y>.61)sky+=nightPost(vUV,pixel)*uDusk;
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }
`

const waterVS=/* glsl */`
  uniform float uClock;
  uniform float uFocus;
  uniform vec2 uSlope;
  uniform mat4 uMirrorVP;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec4 vMirror;
  varying float vWall;
  varying float vRadius;
  vec3 swell(vec2 p,vec2 freq,float phase,float amp){
    float v=dot(p,freq)+phase;
    return vec3(sin(v),freq*cos(v))*amp;
  }
  void main(){
    float depth=position.y;
    float t=uClock;
    vec2 p=position.xz;
    ${seaGLSL}
    vPosition=vec3(p.x*k,y,p.y*k);
    vRadius=r;
    vWall=step(.0001,depth);
    vec2 slope=(w.yz+uSlope)/k;
    vNormal=normalize(vec3(-slope.x,1.,-slope.y));
    vMirror=uMirrorVP*vec4(vPosition,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
  }
`

const waterFS=/* glsl */studioGLSL+`
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec4 vMirror;
  varying float vWall;
  varying float vRadius;
  uniform vec2 uBearing;
  uniform sampler2D uShore;
  uniform sampler2D uMirror;
  uniform float uReflective;
  float caustic(vec2 p,float t){
    float j=sin(p.x*11.97+t*.961)+sin(p.y*19.74-t*.76);
    float k=cos(p.x*32.84+j*1.49+t*.776)+cos(p.y*29.149-t*.912+j);
    return 1.-smoothstep(.057,.364,abs(k+j*.398));
  }
  float bubble(vec2 p,float seed){
    vec2 f=fract(p)-.5;
    vec2 cell=floor(p);
    float k=hash(cell+seed);
    f+=vec2(.831*(k-.5),.416*cos(72.*k));
    float d=length(f),r=.036+.089*k;
    float body=(1.-smoothstep(.57*r,r,d))*.083;
    float rim=thin(d-r,.0021,.043)*(.43+2.22*f.y);
    float gleam=1.-smoothstep(.012,.036,length(f-vec2(-.47,.63)*r));
    return smoothstep(.784,.948,k)*(rim+body+gleam*.881);
  }
  void main(){
    vec3 eye=normalize(cameraPosition-vPosition);
    float t=uClock;
    vec3 p=vPosition;
    vec2 shore=vec2(dot(p.xz,vec2(uBearing.x,-uBearing.y)),dot(p.xz,uBearing.yx));
    float wash=texture2D(uShore,.5+.5*shore).r;
    float glare=caustic(p.xz,t);
    vec3 water;
    if(vWall<.5){
      vec3 n=normalize(vNormal);
      float small=.009*cos(t*3.82+p.z*139.+sin(p.x*77.+t))+ .017*sin(p.x*163.+1.422*t);
      n.xz+=vec2(small,-.49*small);
      vec3 rx=reflect(-eye,n);
      float facing=clamp(dot(eye,n),0.,1.);
      vec3 shoal=mix(vec3(.014,.679,.693),vec3(.021,.294,.364),uDusk);
      vec3 deep=mix(vec3(.011,.237,.431),vec3(.009,.074,.199),uDusk);
      water=mix(deep,shoal,clamp(.263+.61*wash-.15*p.z+.844*n.x,0.,1.));
      water+=mix(vec3(.011,.066,.082),vec3(.004,.039,.061),uDusk)*glare;
      vec3 reflection=mix(vec3(.551,.825,.911),vec3(.063,.137,.31),uDusk)*(.857-.116*rx.z);
      if(uReflective>.5){
        vec2 coord=.5+.5*vMirror.xy/vMirror.w+vec2(n.x,n.z)*vec2(.064,.116)+vec2(.0,small*.24);
        vec4 sampleColor=texture2D(uMirror,coord);
        vec2 cut=smoothstep(vec2(.489),vec2(.5),abs(coord-.5));
        reflection=mix(reflection,sampleColor.rgb,sampleColor.a*(1.-max(cut.x,cut.y)));
      }
      float fresnel=.146+.668*pow(1.-facing,2.137);
      water=mix(water,reflection,clamp(fresnel,.12,.853));
      vec3 sun=normalize(vec3(.261,.162,-1.));
      water+=vec3(1.,.833,.461)*pow(max(0.,dot(rx,sun)),168.)*(.412+.354*(1.-uDusk));
      float crest=.599+.224*sin(t*2.18+27.*p.x+14.*p.z)+.148*glare;
      float foam=smoothstep(.506,.933,wash+small*4.636)*crest+.257*smoothstep(.866,.962,wash);
      float lip=smoothstep(.97,1.,vRadius);
      vec3 white=mix(vec3(.778,.989,.938),vec3(.178,.516,.617),uDusk);
      water=mix(water,white,clamp(foam+lip*.613,0.,1.));
      water+=vec3(.41,.88,.865)*smoothstep(.972,.997,vRadius)*.137;
    }else{
      // The underwater half is the concave side of the same displaced mesh.
      float k=clamp((-${Math.abs(WATERLINE)}-p.y)*1.793,0.,1.);
      vec2 q=vec2(atan(p.x,p.z),p.y);
      float caustics=caustic(q*vec2(1.229,1.114)+vec2(.0,smoothstep(.084,.733,k)*.12),.632*t);
      vec3 shallows=mix(vec3(.027,.494,.592),vec3(.014,.209,.317),uDusk);
      vec3 depth=mix(vec3(.014,.059,.142),vec3(.004,.016,.059),uDusk);
      water=mix(shallows,depth,smoothstep(-.082,.969,k));
      water+=vec3(.036,.174,.149)*(.063+.39*caustics)*(1.-k);
      float ripples=sin(76.*p.y+2.51*sin(21.*q.x+t)+t);
      water+=vec3(.013,.056,.064)*pow(max(.0,ripples),3.)*exp(-6.*k);
      water+=vec3(.363,.823,.886)*(bubble(q*9.7-vec2(.0,t*.312),4.336)+bubble(q*22.54-vec2(.0,t*.627),2.131))*.473;
      water+=vec3(.127,.447,.439)*exp(-21.*k);
    }
    gl_FragColor=vec4(max(vec3(0.),water),1.);
    #include <colorspace_fragment>
  }
`

function bath(quality:Quality){
  const g=new THREE.BufferGeometry()
  const n=quality==='high'?120:quality==='medium'?96:72
  const rings=quality==='high'?52:quality==='medium'?42:30
  const pos:number[]=[0,0,0],index:number[]=[]
  for(let i=1;i<=rings+14;i++){
    const depth=Math.max(0,(i-rings)/14)
    const r=Math.min(i/rings,1)
    const begin=pos.length/3
    for(let j=0;j<n;j++){
      const a=j/n*Math.PI*2
      pos.push(r*Math.sin(a),depth,r*Math.cos(a))
      const here=begin+j,next=begin+(j+1)%n
      if(i===1)index.push(0,here,next)
      else index.push(here-n,here,next,next,next-n,here-n)
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setIndex(index)
  return g
}

export class Cove {
  readonly sky:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>
  readonly water:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private canvas=document.createElement('canvas')
  private chart:THREE.CanvasTexture
  private bearings={value:new THREE.Vector2(1,0)}
  private slope={value:new THREE.Vector2(0,0)}
  private mirror={value:null as THREE.Texture|null}
  private enabled={value:0}
  private horizon={value:.323}
  private theme={value:0}
  private clear={value:new THREE.Color()}
  private sun={value:new THREE.Vector3()}
  private routeTime={value:0}
  private port={value:0}
  private matrix={value:new THREE.Matrix4()}
  constructor(frame:Framing,private quality:Quality){
    this.canvas.width=this.canvas.height=384
    this.chart=new THREE.CanvasTexture(this.canvas)
    this.chart.name='Bottle · the actual coastline'
    this.chart.flipY=false
    const uniforms={...frame.studio,uBearing:this.bearings,uSlope:this.slope,uHorizon:this.horizon,
      uRouteTime:this.routeTime,uPort:this.port,uClear:this.clear,uSun:this.sun,
      uRoute:{value:ports.map(p=>new THREE.Vector2(.5+p.x*.000617,.792-p.z*.000313))},
      uBeacons:{value:ports.map(p=>new THREE.Color(p.light))},
      uShore:{value:this.chart},uReflective:this.enabled,uMirror:this.mirror,uMirrorVP:this.matrix,uTheme:this.theme}
    this.sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
      name:'Bottle · hand-tinted sky',vertexShader:skyVS,fragmentShader:skyFS,uniforms,depthWrite:false,depthTest:false}))
    this.sky.renderOrder=-999
    this.sky.frustumCulled=false
    this.sky.layers.set(1)
    this.water=new THREE.Mesh(bath(quality),new THREE.ShaderMaterial({
      name:'Bottle · rocking seawater',vertexShader:waterVS,fragmentShader:waterFS,uniforms,side:THREE.DoubleSide,
    }))
    this.water.frustumCulled=false
    this.water.layers.set(1)
  }
  setQuality(quality:Quality){
    if(quality===this.quality)return
    this.quality=quality
    this.water.geometry.dispose()
    this.water.geometry=bath(quality)
  }
  /** Intersect the original shoreline triangles with the sea plane once per
   * selection and bake the result into a small foam falloff texture. */
  trace(model:HarborIsland,scale:number,zOffset:number){
    const terrain=model.root.getObjectByName('littoral') as THREE.Mesh
    const attr=terrain.geometry.getAttribute('position')
    const ctx=this.canvas.getContext('2d',{alpha:false})!
    const n=this.canvas.width
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,n,n)
    ctx.lineJoin='round';ctx.lineCap='round'
    ctx.beginPath()
    for(let i=0;i<attr.count;i+=3){
      let pen=false
      for(let k=0;k<3;k++){
        const a=i+k,b=i+(k+1)%3
        const y=attr.getY(a),v=attr.getY(b)
        if((y>0)===(v>0))continue
        const f=y/(y-v)
        const x=(attr.getX(a)*(1-f)+f*attr.getX(b))*scale
        const z=(attr.getZ(a)*(1-f)+f*attr.getZ(b))*scale+zOffset
        if(!pen)ctx.moveTo((x+1)*n*.5,(z+1)*n*.5)
        else ctx.lineTo((x+1)*n*.5,(z+1)*n*.5)
        pen=true
      }
    }
    for(const [width,tone] of [[31,16],[21,28],[14,47],[9,81],[6,137],[4,195],[2.4,254]]){
      ctx.strokeStyle='rgb('+tone+',0,0)'
      ctx.lineWidth=width
      ctx.stroke()
    }
    this.chart.needsUpdate=true
  }
  reflect(texture:THREE.Texture|null,matrix:THREE.Matrix4){
    this.mirror.value=texture
    this.enabled.value=texture?1:0
    this.matrix.value.copy(matrix)
  }
  tick(dial:Turntable){
    const [tint,x,y,phase]=almanac[dial.selected]
    this.clear.value.setHex(tint)
    this.sun.value.set(x,y,phase)
    this.routeTime.value=dial.postalSky
    this.port.value=dial.selected
    this.bearings.value.set(Math.cos(dial.yaw),Math.sin(dial.yaw))
    this.slope.value.set(dial.sloshX+.25*dial.shakeTilt,dial.sloshZ)
    this.horizon.value=.408+Math.sin(dial.pitch)*.397
    this.theme.value=dial.selected===5?1:dial.selected===0?.36:0
  }
  dispose(){
    this.sky.geometry.dispose();this.sky.material.dispose()
    this.water.geometry.dispose();this.water.material.dispose()
    this.chart.dispose()
    this.canvas.width=this.canvas.height=1
  }
}
