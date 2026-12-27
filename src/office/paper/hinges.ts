import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, FrontSide, LineBasicMaterial,
  LineSegments, Mesh, MeshPhongMaterial, Vector3, type Material, type Object3D,
} from 'three'
import { ink } from '../../vessel/model'
import type { Studio } from './studio'

export type Point=Vector3
export const v=(x:number,y:number,z=0)=>new Vector3(x,y,z)
export const between=(a:Point,b:Point,t:number)=>a.clone().lerp(b,t)
export function hinge(p:Point,from:Point,to:Point,angle:number) {
  return p.clone().sub(from).applyAxisAngle(to.clone().sub(from).normalize(),angle).add(from)
}
/** Four right triangles around a hollow pocket, pinched into a diamond.
 * For every angle |tip−rim|=|rim−corner|=a, |tip−corner|=sqrt(2)·a.
 * The rising rims and falling corners follow from the perpendicular edges. */
export function squash(a:number,theta:number){
  const top=a*Math.cos(theta),span=a*Math.sin(theta)
  const valley=-(span*span)/top
  const width=Math.sqrt(Math.max(0,a*a-span*span-valley*valley))
  return {tip:v(0,top),rim:(side:number)=>v(0,0,side*span),corner:(sign:number)=>v(sign*width,valley)}
}

function attribute(n:number,size:number){
  return new BufferAttribute(new Float32Array(n*size),size).setUsage(DynamicDrawUsage)
}
function commit(attr:BufferAttribute,count:number){
  attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
}
const ivory=0xfffcf2
/** The triangular facets retain straight creases and flat normals while the
 * hinges move. A shared vertex array keeps the animated folds to one draw. */
export class Facets {
  readonly geometry=new BufferGeometry()
  readonly glow={value:0}
  readonly node:Mesh<BufferGeometry,Material|Material[]>
  readonly lines:LineSegments<BufferGeometry,LineBasicMaterial>
  private readonly position=attribute(528,3)
  private readonly normal=attribute(528,3)
  private readonly color=attribute(528,3)
  private readonly uv=attribute(528,2)
  private readonly outline=attribute(422,3)
  private count=0
  private marks=0
  private cross=new Vector3()
  private arm=new Vector3()
  private back:boolean
  private cursor=0
  constructor(parent:Object3D,s:Studio,name:string,printed=false) {
    const g=this.geometry
    g.setAttribute('position',this.position);g.setAttribute('normal',this.normal)
    g.setAttribute('color',this.color);g.setAttribute('uv',this.uv)
    const stock=new MeshPhongMaterial({
      side:printed?FrontSide:DoubleSide,map:s.paint.plain.map,
      vertexColors:true,specular:0x221d18,shininess:11,
    })
    if(!printed) {
      stock.customProgramCacheKey=()=> 'tidepost-glowing-paper-1'
      stock.onBeforeCompile=shader=>{
        shader.uniforms.uLantern=this.glow
        shader.vertexShader='varying vec3 foldPos;\n'+shader.vertexShader.replace(
          '#include <project_vertex>','#include <project_vertex>\nfoldPos=position;')
        shader.fragmentShader='varying vec3 foldPos;uniform float uLantern;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
          float light=exp(-4.191*length((foldPos-vec3(.024,.073,.196))*vec3(.993,1.186,.743)));
          float trim=smoothstep(-.29,.34,foldPos.y);
          float paper=smoothstep(.279,.674,diffuseColor.g);
          vec3 warm=vec3(.993,.572,.173)*(.13+.814*light+.176*trim);
          outgoingLight+=uLantern*(warm+.058)*diffuseColor.rgb*(.18+.82*paper);
          #include <opaque_fragment>
        `)
      }
    }
    const mat=printed?[new MeshPhongMaterial({
      map:s.paint.letter.map,vertexColors:true,specular:0x241c17,shininess:14,
    }),stock]:stock
    const mesh=new Mesh(g,mat)
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    parent.add(mesh);this.node=mesh;this.back=printed
    const edges=new BufferGeometry()
    edges.setAttribute('position',this.outline)
    this.lines=new LineSegments(edges,new LineBasicMaterial({color:0x805439,opacity:.531,transparent:true,depthWrite:false}))
    this.lines.name=name+' · 压痕';this.lines.frustumCulled=false
    this.lines.renderOrder=2;parent.add(this.lines)
  }
  reset(){this.count=0;this.marks=0;this.cursor=0;this.geometry.clearGroups()}
  private point(p:Point,n:Point,uv:Point,c:Color,gain:number,offset:number){
    const i=this.count++
    this.position.setXYZ(i,p.x+n.x*offset,p.y+n.y*offset,p.z+n.z*offset)
    this.normal.setXYZ(i,n.x,n.y,n.z)
    this.uv.setXY(i,uv.x,uv.y)
    this.color.setXYZ(i,c.r*gain,c.g*gain,c.b*gain)
  }
  face(a:Point,b:Point,c:Point,paint=ivory,gain=1,offset=0,uvA=ua,uvB=ub,uvC=uc){
    const n=this.cross.subVectors(b,a).cross(this.arm.subVectors(c,a)).normalize()
    const color=ink(paint)
    this.point(a,n,uvA,color,gain,offset)
    this.point(b,n,uvB,color,gain,offset)
    this.point(c,n,uvC,color,gain,offset)
  }
  quad(a:Point,b:Point,c:Point,d:Point,paint=ivory,gain=1,offset=0){
    this.face(a,b,c,paint,gain,offset,ua,ub,uc)
    this.face(a,c,d,paint,gain,offset,ua,uc,ud)
  }
  edge(...path:Point[]){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      this.outline.setXYZ(this.marks++,a.x,a.y,a.z+.0017)
      this.outline.setXYZ(this.marks++,b.x,b.y,b.z+.0017)
    }
  }
  reverse(){
    this.cursor=this.count
    this.geometry.addGroup(0,this.cursor,0)
  }
  finish(){
    if(this.count>this.position.count||this.marks>this.outline.count)throw Error('Paper crease buffer too small')
    if(this.back)this.geometry.addGroup(this.cursor,this.count-this.cursor,1)
    this.geometry.setDrawRange(0,this.count)
    this.lines.geometry.setDrawRange(0,this.marks)
    this.node.visible=this.count>0
    this.lines.visible=this.marks>0
    if(this.count>0)for(const a of [this.position,this.normal,this.color,this.uv])commit(a,this.count)
    if(this.marks)commit(this.outline,this.marks)
  }
}
const ua=v(.023,.019),ub=v(.962,.022),uc=v(.963,.971),ud=v(.026,.964)
