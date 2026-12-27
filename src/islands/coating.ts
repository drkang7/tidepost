import * as THREE from 'three'

/** Pigment channels, packed as one byte per vertex. The same tile supplies broad
 * washes, dry-brush edges, woodgrain and salt stipple to every island. */
export const enum Ground {
  Matte=0, Rock=1, Turf=2, Wood=3, Plaster=4, Clay=5, Foliage=6, Grass=7,
  Canvas=8, Brass=9, Porcelain=10, Blossom=11, Seashell=12, Path=13, Pennant=14, Bunting=15,
}

const N=384
const clamp=(x:number)=>Math.round(Math.min(255,Math.max(0,x)))
function atlas(){
  const data=new Uint8Array(4*N*N)
  let seed=0x35a429a
  function rand(){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/4294967296
  }
  function clouds(nx:number,ny:number){
    const field=Float32Array.from({length:nx*ny},rand)
    const out=new Float32Array(N*N)
    for(let y=0;y<N;y++){
      const v=y/N*ny,j=Math.floor(v),s=v-j,t=s*s*(3-2*s)
      const r0=j*nx,r1=(j+1)%ny*nx
      for(let x=0;x<N;x++){
        const u=x/N*nx,i=Math.floor(u),f=u-i,h=f*f*(3-2*f),k=(i+1)%nx
        const a=field[r0+i]+(field[r0+k]-field[r0+i])*h
        const b=field[r1+i]+(field[r1+k]-field[r1+i])*h
        out[y*N+x]=a+(b-a)*t
      }
    }
    return out
  }
  const wash=clouds(5,6),sponge=clouds(13,17),fleck=clouds(35,31),dust=clouds(84,74)
  const grain=clouds(11,133),gouache=clouds(24,43)
  for(let i=0;i<N*N;i++){
    const j=4*i,y=Math.floor(i/N)/N
    const variation=rand()-.5
    const pattern=wash[i]*.488+sponge[i]*.302+fleck[i]*.146+dust[i]*.064
    const paint=gouache[i]*.47+sponge[i]*.197+fleck[i]*.226+dust[i]*.107
    const vein=Math.sin(2*Math.PI*(y*45+.441*pattern+.32*wash[i]+.075*fleck[i]))
    data[j]=clamp(128+(pattern-.5)*318+variation*5)
    data[j+1]=clamp(128+(paint-.5)*267+variation*8)
    data[j+2]=clamp(128+(grain[i]-.5)*143+vein*39+variation*14)
    data[j+3]=clamp(128+(dust[i]-.5)*163+variation*82)
  }
  // Scatter tapering oval strokes, wrapping the tile to keep its seams invisible.
  for(let i=0;i<1936;i++){
    const px=rand()*N,py=rand()*N,angle=(rand()-.5)*.812+.387
    const u=Math.cos(angle),v=Math.sin(angle)
    const r=1.54+rand()**2*9.761,h=.641+rand()*2.574
    const rise=(rand()-.467)*132
    const extent=Math.ceil(r+h)
    for(let j=-extent;j<=extent;j++)for(let k=-extent;k<=extent;k++){
      const x=(k*u+j*v)/r,y=(j*u-k*v)/h
      const length=x*x+y*y*(1+x*.542)
      if(length>=1||Math.abs(x)>1)continue
      const index=4*((Math.floor(py+j+N)%N)*N+(Math.floor(px+k+N)%N))
      const w=(1-length)**.36
      data[index+1]=clamp(data[index+1]+w*rise)
      if(i%3===0)data[index+3]=clamp(data[index+3]+w*rise*.91)
    }
  }
  const tex=new THREE.DataTexture(data,N,N,THREE.RGBAFormat)
  tex.name='Tidepost · mineral wash, gouache, fibres and salt'
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.magFilter=THREE.LinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

let shared:THREE.DataTexture|undefined
let references=0
export function pigments(){
  if(!shared)shared=atlas()
  references++
  return shared
}
export function releasePigments(){
  if(--references===0){shared?.dispose();shared=undefined}
}

export interface PaintState {
  atlas: THREE.DataTexture
  phase:THREE.Vector4
}
const vertex=/* glsl */`
  attribute vec2 aInk;
  uniform vec4 pigmentClock;
  varying vec4 vPigment;
  varying vec3 vPigmentNormal;
`
const wind=/* glsl */`
  vPigment=vec4(position,aInk.x);
  vPigmentNormal=normal;
  if(aInk.y>.001 && pigmentClock.z>.001){
    float t=pigmentClock.x;
    float w=t*1.971+position.x*.536+position.z*.747+position.y*.061;
    float breeze=.633*sin(w)+.262*sin(2.03*w+position.y*.62)+.118*cos(t*5.38+position.x*3.3);
    float sway=(.00019+pigmentClock.y*.00044)*aInk.y*pigmentClock.z;
    transformed += sway*vec3(-.42-breeze,.129*cos(w*.85),.424*sin(w*.73));
  }
  if(aInk.x>13.5&&aInk.x<14.5){
    float reach=clamp(-position.x*.44,0.,1.);
    float phase=pigmentClock.x*(5.17+pigmentClock.y*3.369)+position.x*3.176;
    transformed.y+=sin(phase)*reach*.118;
    transformed.z+=reach*(.259*sin(phase*1.127+position.y*1.161)+.117*sin(phase));
  }
  if(aInk.x>14.5&&aInk.x<15.5&&aInk.y>0.){
    float v=pigmentClock.x*3.76+position.x*.81+position.z*.38;
    transformed+=vec3(-.168+.087*cos(v),.078-.061*cos(v*1.41),.166*sin(v));
  }
`
const fragment=/* glsl */`
  uniform sampler2D uPigments;
  uniform vec4 pigmentClock;
  varying vec4 vPigment;
  varying vec3 vPigmentNormal;

  vec3 handPainted(vec3 pigment) {
    if(pigmentClock.z<.003)return pigment;
    float kind=vPigment.w;
    vec3 p=vPigment.xyz;
    vec3 n=abs(vPigmentNormal);
    vec2 uv=n.y>max(n.x,n.z)?p.xz:n.x>n.z?p.zy:p.xy;
    if(kind>2.5&&kind<3.5) uv=vec2(uv.x*.61,uv.y*1.56);
    if((kind>7.5&&kind<8.5)||kind>13.5) uv*=2.38;
    vec2 base=uv*.123+vec2(.37,.583);
    vec4 field=texture2D(uPigments,base);
    if(pigmentClock.w>1.5){
      float mark=kind>2.5&&kind<3.5 ? field.b : field.r;
      return pigment*(1.+(mark-.5)*.481*pigmentClock.z);
    }
    vec4 detail=texture2D(uPigments,base*2.87+vec2(.173,.293));
    float broad=field.r-.5;
    float dab=field.g-.5;
    float tooth=detail.g-.5;
    float grit=detail.a-.5;
    float dapple=smoothstep(.615,.751,field.g*.71+detail.g*.29);
    float salt=smoothstep(.649,.814,detail.a);
    vec3 result=pigment*(1.+.093*broad+.062*dab+.094*tooth+.061*grit);
    if(kind>.5 && kind<1.5) {
      // Seawater stains the foot of a cliff. Soft mineral veins follow its strata.
      float y=p.y+.43*broad+.15*dab+.061*tooth;
      float damp=1.-smoothstep(.131,.993,y);
      float vein=smoothstep(.854,.946,sin(y*4.407+broad*4.737+.817*dab));
      result*=vec3(1.)+vec3(.45,.364,.269)*broad+vec3(.153,.21,.267)*dab+.207*tooth+.108*grit;
      result*=mix(vec3(1.),vec3(.46,.61,.683),damp);
      result*=1.+.093*salt+.081*vein-.149*smoothstep(.187,.258,-tooth);
      result+=vec3(.028,.041,.013)*dapple*max(0.,vPigmentNormal.y);
    } else if(kind>1.5 && kind<2.5){
      result*=vec3(1.)+vec3(.48,.359,.22)*broad+.224*dab+.131*tooth;
      result+=vec3(.045,.043,.006)*dapple+vec3(.024,.017,.004)*salt;
      result*=1.-.112*smoothstep(.177,.289,-dab);
    } else if(kind>2.5 && kind<3.5){
      float rings=(field.b-.5)*.531+(detail.b-.5)*.271;
      float knot=smoothstep(.627,.846,field.b);
      result*=1.+.251*broad+.127*tooth+rings+.064*grit;
      result+=vec3(.031,.016,.006)*knot;
    } else if(kind>3.5 && kind<4.5){
      result*=vec3(1.)+.156*broad+.106*dab+.068*grit;
      result*=1.+.036*dapple-.067*smoothstep(.168,.271,-tooth);
    } else if(kind>4.5 && kind<5.5){
      result*=vec3(1.)+vec3(.311,.415,.455)*broad+.196*dab+.169*tooth;
      result+=vec3(.041,.027,.012)*dapple;
    } else if((kind>5.5&&kind<7.5)||(kind>10.5&&kind<11.5)){
      float upper=clamp(.52+.53*vPigmentNormal.y,0.,1.);
      float point=smoothstep(.591,.738,field.g*.697+detail.a*.303);
      result*=.791+.316*upper+.483*broad+.357*tooth+.268*dab;
      vec3 glint=kind>10.5?vec3(.162,.061,.05):vec3(.069,.096,.012);
      result+=glint*(point*.738+salt*.288)*(.21+.796*upper);
      result*=1.-.137*smoothstep(.172,.273,-dab);
    } else if((kind>7.5&&kind<8.5)||kind>13.5) {
      result*=1.+.147*broad+.247*grit+.115*tooth+.137*(detail.b-.5);
    } else if(kind>8.5&&kind<9.5) {
      float patina=smoothstep(.586,.721,.37*field.g+.63*field.r);
      result*=1.+.315*broad+.141*grit;
      result=mix(result,vec3(.163,.271,.211),patina*.166);
    } else if(kind>9.5&&kind<10.5) {
      result=pigment*(1.+.027*broad+.03*grit+.023*dab);
    } else if(kind>11.5&&kind<12.5){
      result*=1.+.227*broad+.18*tooth;
      result+=vec3(.038,.044,.065)*salt;
    } else if(kind>12.5&&kind<13.5){
      result*=1.+.334*broad+.156*dab+.136*grit+.17*tooth;
      result*=1.-.116*smoothstep(.183,.294,-dab);
      result+=vec3(.055,.047,.021)*salt;
    }
    return max(vec3(0.),mix(pigment,result,pigmentClock.z));
  }
`

export function coat(shader:THREE.WebGLProgramParametersWithUniforms,state:PaintState){
  shader.uniforms.uPigments={value:state.atlas}
  shader.uniforms.pigmentClock={value:state.phase}
  shader.vertexShader=vertex+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+wind)
  shader.fragmentShader=fragment+shader.fragmentShader.replace(
    '#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb = handPainted(diffuseColor.rgb);')
}
