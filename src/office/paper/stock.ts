import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh,
  ShaderMaterial, ShapeUtils, Vector2, type Material, type Object3D,
} from 'three'
import type { V } from '../../vessel/model'
export type XY=[number,number]
/** Source rectangle in local coordinates. A descending edge reverses that axis. */
export type Bounds=[number,number,number,number]

export function holder(parent:Object3D,name:string,pos:V=[0,0,0]){
  const g=new Group();g.name=name;g.position.set(...pos);parent.add(g);return g
}

interface Skin {
  points:XY[]
  triangles:number[]
  outer:number[]
}
/** A printed face, reverse face and a strip of edge stock sharing two draws.
 * Giving each panel a thickness lets a key light catch a moving edge. */
function stock(name:string,skin:Skin,bounds:Bounds,top:Material,back:Material,bottom:Bounds,d:number){
  const {points,triangles,outer}=skin,n=points.length
  const position:number[]=[],uv:number[]=[],index:number[]=[]
  for(let side=0;side<2;side++){
    const [x0,y0,x1,y1]=side?bottom:bounds
    for(const [x,y] of points){
      position.push(x,y,side?-d*.5:d*.5)
      uv.push((x-x0)/(x1-x0),(y-y0)/(y1-y0))
    }
  }
  for(let i=0;i<triangles.length;i+=3) {
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    const x=points[a],y=points[b],z=points[c]
    if((y[0]-x[0])*(z[1]-x[1])>(z[0]-x[0])*(y[1]-x[1]))index.push(a,b,c)
    else index.push(a,c,b)
  }
  const pivot=index.length
  for(let i=0;i<pivot;i+=3)index.push(n+index[i],n+index[i+2],n+index[i+1])
  for(let i=0;i<outer.length;i++){
    const a=outer[i],b=outer[(i+1)%outer.length]
    const base=position.length/3
    for(const k of [a,b]){
      position.push(points[k][0],points[k][1],d*.5,points[k][0],points[k][1],-d*.5)
      uv.push(.032,.056,.035,.054)
    }
    index.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(position),3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
  g.addGroup(0,pivot,0)
  g.addGroup(pivot,index.length-pivot,1)
  const mesh=new Mesh(g,[top,back])
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
export function rect(w:number,h:number,x=0,y=0):Bounds{return [x-w*.5,y-h*.5,x+w*.5,y+h*.5]}
export function corners([x0,y0,x1,y1]:Bounds):XY[]{return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]}
export function panel(name:string,points:XY[],bounds:Bounds,top:Material,back=top,bottom=bounds,d=.0027){
  const outline=points.map(x=>new Vector2(...x))
  if(ShapeUtils.isClockWise(outline)){
    points=points.slice().reverse();outline.reverse()
  }
  const triangles=ShapeUtils.triangulateShape(outline,[]).flat()
  return stock(name,{points,triangles,outer:points.map((_,i)=>i)},bounds,top,back,bottom,d)
}
export function grid(name:string,w:number,h:number,divisions:XY,top:Material,back:Material,source=rect(w,h),d=.0027){
  const [cols,rows]=divisions,n=cols+1
  const points:XY[]=[],triangles:number[]=[],outer:number[]=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=points.length
    points.push([w*(i/cols-.5),h*(j/rows-.5)])
    if(i<cols&&j<rows)triangles.push(k,k+1,k+n+1,k,k+n+1,k+n)
  }
  for(let i=0;i<cols;i++)outer.push(i)
  for(let j=0;j<rows;j++)outer.push(j*n+cols)
  for(let i=cols;i>0;i--)outer.push(rows*n+i)
  for(let j=rows;j>0;j--)outer.push(j*n)
  return stock(name,{points,triangles,outer},source,top,back,rect(w,h),d)
}

/** A postage stamp with real punched edges, including a continuous edge wall. */
export function perforatedStamp(w:number,h:number,front:Material,back:Material){
  const outline:XY[]=[]
  const shape=corners(rect(w,h))
  for(let i=0;i<4;i++){
    const [x,y]=shape[i],[bx,by]=shape[(i+1)%4]
    const n=i%2?13:12,dx=(bx-x)/n,dy=(by-y)/n
    for(let j=0;j<n;j++){
      outline.push([x+dx*j,y+dy*j])
      for(let u=0;u<=6;u++){
        const a=(u/6-1)*Math.PI,t=j+.5+.319*Math.cos(a),s=-.314*Math.sin(a)
        outline.push([x+dx*t-dy*s,y+dy*t+dx*s])
      }
    }
  }
  return panel('邮票 · 齿孔',outline,rect(w,h),front,back,rect(w,h),.0021)
}

export class Bend {
  private readonly attr:BufferAttribute
  private readonly original:Float32Array
  private key=Infinity
  constructor(private mesh:Mesh) {
    this.attr=mesh.geometry.getAttribute('position') as BufferAttribute
    this.attr.setUsage(DynamicDrawUsage)
    this.original=this.attr.array.slice() as Float32Array
    mesh.frustumCulled=false
  }
  deform(key:number,shape:(x:number,y:number,z:number,i:number,attr:BufferAttribute)=>void) {
    if(key===this.key)return
    this.key=key
    for(let i=0;i<this.attr.count;i++){
      const k=i*3
      shape(this.original[k],this.original[k+1],this.original[k+2],i,this.attr)
    }
    this.attr.needsUpdate=true
    this.mesh.geometry.computeVertexNormals()
  }
}

/** A soft contact patch remains under every sheet on devices where the world
 * renderer has disabled shadow maps. With shadows on, this covers sub-texel gaps. */
export function contact(parent:Object3D,name:string,w:number,h:number,r=.1,soft=.062,opacity=.468){
  const pad=soft*2,g=new BufferGeometry(),pos:number[]=[],uv:number[]=[]
  for(const [x,y] of corners(rect(w+pad*2,h+pad*2))){
    pos.push(x,y,0);uv.push(x,y)
  }
  g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  g.setIndex([0,1,2,0,2,3])
  const strength={value:opacity}
  const mat=new ShaderMaterial({
    transparent:true,toneMapped:false,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{gain:strength,size:{value:new Vector2(w*.5,h*.5)},radius:{value:r},falloff:{value:soft}},
    vertexShader:`varying vec2 vUV;void main(){
      vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 vUV;uniform float gain,radius,falloff;uniform vec2 size;
      void main(){
        vec2 q=abs(vUV)-size+radius;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
        float base=1.-smoothstep(-falloff,falloff,d);
        float penumbra=1.-smoothstep(-falloff,falloff*1.91,d);
        gl_FragColor=vec4(.028,.006,.003,gain*(base*.657+penumbra*.343));
        #include <colorspace_fragment>
      }`,
  })
  const mesh=new Mesh(g,mat);mesh.name=name;mesh.renderOrder=-1
  parent.add(mesh)
  return {mesh,strength}
}
