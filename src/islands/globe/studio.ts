import * as THREE from 'three'
import {type Framing} from './framing'
import {faceGLSL,fragInput,studioGLSL} from './polish'
import {TABLE} from './motion'

const roomVS=/* glsl */`
  uniform mat4 uRay;
  varying vec3 vRay;
  varying vec2 vFrame;
  void main(){
    vFrame=uv;
    vec4 world=uRay*vec4(position.xy,1.,1.);
    vRay=world.xyz/world.w-cameraPosition;
    gl_Position=vec4(position.xy,.999999,1.);
  }
`

const roomFS=/* glsl */studioGLSL+`
  varying vec3 vRay;
  varying vec2 vFrame;
  uniform sampler2D uModel;
  vec3 embers(vec2 p,float spread,float intensity,float salt){
    vec2 tile=floor(p),offset=fract(p)-.5;
    float k=hash(tile+salt);
    vec2 p0=offset+.364*(vec2(k,hash(tile.yx-salt))-.5);
    float r=dot(p0,p0);
    float radius=.025*spread*(.561+.514*k);
    float g=exp(-5.4*r/radius)*.489+exp(-.5*r/radius)*.126;
    float b=1.-smoothstep(.64*radius,1.41*radius,r);
    float warm=smoothstep(.14,.89,k);
    float blink=.918+.082*cos(salt+k*62.+.37*uClock);
    return mix(vec3(.271,.682,.714),vec3(1.,.477,.128),warm)*(g+.24*b)
      *intensity*smoothstep(.557,1.,k)*blink;
  }
  vec3 wall(vec2 p){
    // A green-blue workshop wall and the unfocused glow of a sash window.
    vec3 cold=mix(vec3(.017,.083,.097),vec3(.009,.018,.048),uDusk);
    vec3 c=cold*(.567+.336*exp(-.54*dot(p,p)));
    float diffuse=exp(-.969*dot(p-vec2(.1,.28),p-vec2(.1,.28)));
    c+=mix(vec3(.036,.112,.111),vec3(.021,.054,.125),uDusk)*diffuse;
    vec2 w=p-vec2(1.22,1.037);
    w.x-=.076*w.y;
    float shafts=exp(-.958*sq(w.x-.084*w.y))*exp(-.664*sq(w.y));
    float shade=.593+.426*smoothstep(-.416,.472,sin(w.x*3.69+.52));
    float crossbar=1.-.74*exp(-sq(w.y+.583)*54.);
    c+=mix(vec3(.412,.299,.177),vec3(.066,.114,.224),uDusk)*shafts*shade*crossbar;
    c+=mix(vec3(.216,.115,.036),vec3(.151,.064,.021),uDusk)
      *exp(-sq(p.x+1.518)*2.36-sq(p.y+.489)*4.72);
    float shelves=exp(-8.*sq(p.y+.516))+.481*exp(-22.*sq(p.y-.317));
    c+=embers(p*vec2(1.86,2.27)+vec2(.087,.367),1.06,.8,2.49)*shelves;
    c+=embers(p*vec2(2.901,3.222)+vec2(.249,-.057),1.31,.71,3.99)*shelves;
    c+=embers(p*vec2(5.631,5.241),.86,.412,7.5)*shelves;
    c+=embers(p*vec2(7.582,6.411)+vec2(.12,-.03),.089,.53,43.784);
    c+=vec3(.153,.099,.051)*(.037+.134*soft(p*2.523))*shafts;
    return c;
  }
  vec3 desk(vec3 world,vec3 view){
    vec2 p=world.xz;
    float r=length(p);
    float angle=atan(p.x,p.y);
    vec2 plank=vec2(p.x+.112*p.y,p.y-.096*p.x);
    float curl=grain(plank*vec2(1.436,3.593));
    float knot=soft(plank*vec2(1.41,8.926));
    vec3 body=mix(vec3(.081,.025,.012),vec3(.312,.135,.047),.159+curl*.51+knot*.314);
    vec3 room=studio(reflect(view,vec3(0.,1.,0.)));
    vec3 c=body*mix(1.,.417,uDusk)*(.612+.643*exp(-r*.678));
    c+=room*vec3(.182,.102,.047)*(.64+.217*curl)*max(.07,1.-abs(view.y));
    // Fine radial inlay and a soft shadow under the turned foot.
    float inscribed=thin(r-1.374,.0027,.009)+thin(r-1.418,.0021,.007);
    inscribed+=thin(r-1.394,.013,.001)*smoothstep(.941,.999,cos(112.*angle));
    c=mix(c,c*.4+vec3(.242,.113,.048),.498*clamp(inscribed,0.,1.));
    vec2 ghost=p-.143*vec2(.744,-.666);
    float softShadow=1.-smoothstep(.53,1.81,length(ghost));
    float shadow=1.-smoothstep(.767,1.042,r);
    c*=1.-softShadow*.664;
    c*=1.-shadow*.863;
    // An approximate blurred reflection of the polished brass ring.
    float gloss=exp(-sq(r-.98)*31.)*max(0.,cos(angle));
    c+=vec3(.164,.058,.013)*gloss*(.424+curl*.654);
    c+=vec3(.136,.083,.039)*exp(-sq(r-1.096)*169.)*max(0.,-sin(3.*angle));
    vec3 reflected=reflect(view,vec3(0.,1.,0.));
    vec3 origin=world-uCenter;
    float b=dot(origin,reflected);
    float h=b*b-dot(origin,origin)+1.;
    if(h>0.&&b<0.) {
      vec3 hit=origin+(-b-sqrt(h))*reflected;
      vec4 projection=uLensVP*vec4(hit,1.);
      vec2 uv=.5+.5*projection.xy/projection.w;
      uv+=.027*vec2(knot-.5,curl-.5);
      vec3 sky=texture2D(uModel,uv).rgb;
      float visible=smoothstep(.891,1.41,r)*smoothstep(-.78,.15,hit.y)*smoothstep(.002,.692,h);
      c+=sky*vec3(.081,.067,.055)*visible;
    }
    return c;
  }
  void main(){
    vec2 p=(vFrame-uOrb.xy)/max(uOrb.zw,vec2(.002));
    vec3 direction=normalize(vRay);
    vec3 col=wall(p);
    if(direction.y<-.002){
      float t=(${TABLE.toFixed(3)}-cameraPosition.y)/direction.y;
      vec3 pt=cameraPosition+t*direction;
      if(pt.z> -4.1)col=mix(col,desk(pt,direction),smoothstep(-4.016,-1.936,pt.z));
    }
    float vignette=clamp(dot(vFrame-.5,vFrame-.5),0.,.5);
    col*=1.-.81*vignette;
    float label=mix(1.-smoothstep(.233,.587,vFrame.x),smoothstep(.66,.919,vFrame.y),uTall);
    col*=1.-.608*label*(1.-uPrint);
    col+=vec3(.0022)*(hash(gl_FragCoord.xy)-.5);
    gl_FragColor=vec4(max(col,vec3(.0003)),1.);
    #include <colorspace_fragment>
  }
`

const glassFS=/* glsl */fragInput+studioGLSL+`
  uniform sampler2D uModel;
  void main(){
    vec3 world=vPosition-uCenter;
    vec3 n=normalize(world);
    vec3 eye=normalize(vPosition-cameraPosition);
    vec3 reflected=reflect(eye,n);
    float cosine=clamp(dot(-eye,n),0.,1.);
    float edge=1.-cosine;
    float fresnel=.012+.85*pow(edge,3.84);
    vec4 clip=uLensVP*vec4(world,1.);
    vec2 disc=clip.xy/clip.w;
    // A thin blown-glass wall with a meniscus and slight dispersion at its rim.
    float lens=.964+.023*edge+.022*edge*edge;
    vec2 samplePoint=.5+disc*.5*lens;
    float spread=.00012+.00147*edge*edge;
    vec3 scene=texture2D(uModel,samplePoint).rgb;
    scene.r=texture2D(uModel,samplePoint+spread*disc).r;
    scene.b=texture2D(uModel,samplePoint-spread*disc).b;
    vec3 env=studio(reflected);
    vec3 absorb=mix(vec3(1.),vec3(.331,.821,.917),edge*edge*.603);
    vec3 c=mix(scene*absorb,env*.897,fresnel);
    // One mullioned key light and two reflected strips on the opposite wall.
    vec2 key=pane(reflected,vec3(-.771,.871,-.307));
    float box=boxLight(key,vec2(.498,.714),.111,.038);
    float panes=(1.-thin(key.x-.095,.011,.019))*(1.-thin(key.y-.078,.016,.018));
    float softbox=boxLight(key,vec2(.737,.947),.214,.383);
    c+=vec3(.974,.911,.816)*(box*panes*(.128+.137*edge)+.054*softbox)*mix(1.,.751,uDusk);
    vec2 strip=pane(reflected,vec3(.748,.494,-.742));
    float slit=boxLight(strip,vec2(.093,.947),.092,.028);
    float slash=boxLight(strip+vec2(.168,.153),vec2(.033,.623),.03,.017);
    c+=vec3(.659,.917,1.)*(.483*slit+.21*slash);
    vec2 glaze=pane(reflected,vec3(-.814,-.152,-.675));
    c+=vec3(1.,.876,.641)*boxLight(glaze,vec2(.092,.751),.09,.081)*.394;
    vec2 crest=pane(reflected,vec3(.102,.681,-.741));
    c+=vec3(1.,.874,.669)*boxLight(crest+vec2(.037,.138),vec2(.813,.049),.047,.031)*.482;
    float sunspot=dot(reflected,normalize(vec3(-.576,.733,.138)));
    c+=vec3(1.,.968,.837)*(.21*pow(max(0.,sunspot),55.)+1.681*pow(max(0.,sunspot),1296.));
    c+=vec3(.686,.967,1.)*(thin(cosine-.17,.014,.034)*.361+thin(cosine-.283,.003,.011)*.178);
    c+=vec3(.947,.732,.423)*pow(edge,6.4)*(.289+.278*max(0.,n.y));
    c+=vec3(.02,.04,.048)*edge*(.71+.235*uFocus);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }
`

export class Studio {
  readonly scene=new THREE.Scene()
  readonly product=new THREE.Group()
  private wall:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>
  private globe:THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>
  constructor(private frame:Framing,texture:THREE.Texture){
    const uniforms={...frame.studio,uModel:{value:texture}}
    const wallShader=new THREE.ShaderMaterial({name:'Defocused workshop',uniforms,vertexShader:roomVS,fragmentShader:roomFS,
      depthTest:false,depthWrite:false})
    this.wall=new THREE.Mesh(new THREE.PlaneGeometry(2,2),wallShader)
    this.wall.frustumCulled=false
    this.wall.renderOrder=-1000
    this.scene.add(this.wall,this.product)
    this.globe=new THREE.Mesh(new THREE.SphereGeometry(1,112,75,0,Math.PI*2,0,Math.acos(-.761)),
      new THREE.ShaderMaterial({name:'Hand-blown glass',uniforms,vertexShader:faceGLSL,fragmentShader:glassFS}))
    this.globe.name='Bottle · refracting wall'
    this.product.add(this.globe)
  }
  place(){
    this.product.position.copy(this.frame.center)
    this.product.rotation.z=this.frame.angle
  }
  dispose(){
    this.wall.geometry.dispose();this.wall.material.dispose()
    this.globe.geometry.dispose();this.globe.material.dispose()
    this.product.clear();this.scene.clear()
  }
}
