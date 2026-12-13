import * as THREE from 'three'
import { normalizeName, type CatalogSpell } from '../domain/runes/catalog'
import { buildCatalogEffect } from './catalogEffect'

function sculpture(){
  const group=new THREE.Group()
  const geometries=new Set<THREE.BufferGeometry>()
  const materials=new Map<number,THREE.MeshStandardMaterial>()
  function piece(geometry:THREE.BufferGeometry,color:number,parent:THREE.Object3D=group){
    geometries.add(geometry)
    if(!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.95}))
    const mesh=new THREE.Mesh(geometry,materials.get(color)!)
    parent.add(mesh)
    return mesh
  }
  function dispose(){
    geometries.forEach(g=>g.dispose())
    materials.forEach(m=>m.dispose())
  }
  return {group,piece,dispose}
}

function tree(){
  const {group,piece,dispose}=sculpture()
  const crown=new THREE.Group()
  group.add(crown)
  crown.position.y=.57
  function branch(base:number[],end:number[],r:number,parent:THREE.Group){
    const a=new THREE.Vector3(...base),b=new THREE.Vector3(...end)
    const axis=b.clone().sub(a)
    const mesh=piece(new THREE.CylinderGeometry(r*.55,r,axis.length(),5),0x805139,parent)
    mesh.position.copy(a).lerp(b,.5)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize())
  }
  branch([0,0,0],[.015,.63,0],.14,group)
  branch([.015,0,0],[-.05,.93,0],.11,crown)
  const shape=new THREE.IcosahedronGeometry(1,0)
  const tips=[[-.52,.54,.05],[.41,.72,.22],[.14,.57,-.46],[-.1,1.03,-.02]]
  tips.forEach(([x,y,z],i)=>{
    branch([0,.09+i*.06,0],[x!,y!,z!],.075,crown)
    const leaves=piece(shape,[0x65964c,0x88ad58,0x49794b,0xa1bf65][i]!,crown)
    leaves.position.set(x!,y!+.09,z!)
    leaves.scale.set(.47,.45+i*.015,.44)
    leaves.rotation.y=i*2.1
  })
  const leaf=piece(shape,0xd2b064)
  function update(t:number){
    crown.rotation.z=.05*Math.sin(t*1.8)
    crown.rotation.x=.025*Math.cos(t*1.3)
    const phase=(t*.32)%1
    leaf.position.set(-.43-.45*phase+.12*Math.sin(phase*9),1.3*(1-phase)+.06,.17+.2*phase)
    leaf.rotation.set(phase*6,phase*10,.5)
    leaf.scale.set(.08,.024,.05).multiplyScalar(Math.min(1,phase*12,(1-phase)*12))
  }
  return {group,update,dispose}
}

function fire(){
  const {group,piece,dispose}=sculpture()
  const coal=new THREE.IcosahedronGeometry(1,0)
  for(let i=0;i<9;i++){
    const a=i*2.4
    const rock=piece(coal,i%3===0?0x9b4025:0x473934)
    rock.position.set(.39*Math.cos(a),.09,.31*Math.sin(a))
    rock.scale.set(.2,.11,.17)
  }
  // Offset the upper rings so each tongue bends to a different tip.
  const flame=new THREE.LatheGeometry([
    new THREE.Vector2(.09,0),new THREE.Vector2(.29,.24),new THREE.Vector2(.19,.66),
    new THREE.Vector2(.09,.94),new THREE.Vector2(0,1.22),
  ],5)
  const points=flame.getAttribute('position')
  for(let i=0;i<points.count;i++)points.setX(i,points.getX(i)+.17*points.getY(i)**2)
  flame.computeVertexNormals()
  const tongues=Array.from({length:8},(_,i)=>{
    const mesh=piece(flame,[0xe3471c,0xff8528,0xffbc48,0xffda6a][i%4]!)
    const angle=i*2.4
    mesh.position.set(Math.cos(angle)*.28,.08,Math.sin(angle)*.25)
    mesh.material.emissive.copy(mesh.material.color)
    mesh.material.emissiveIntensity=.42
    return mesh
  })
  const sparks=Array.from({length:12},()=>piece(coal,0xffa247))
  function update(t:number){
    tongues.forEach((mesh,i)=>{
      const pulse=Math.sin(t*4.3+i*1.7)
      mesh.rotation.set(.07*pulse,i*2.4,.11*Math.sin(t*3+i))
      mesh.scale.set(.76+.08*pulse,.79+.33*(i%3)+.12*pulse,.86)
    })
    sparks.forEach((spark,i)=>{
      const p=(t*(.46+.04*(i%4))+i/12)%1,a=i*2.4+t
      spark.position.set(Math.cos(a)*(.24+p*.26),.57+p*1.42,Math.sin(a)*(.26+p*.16))
      spark.scale.setScalar(.035*Math.sin(p*Math.PI)).y*=1.6
    })
  }
  return {group,update,dispose}
}

export function runeSpecimen(spell:CatalogSpell){
  const name=normalizeName(spell.name)
  if(name==='fogo')return fire()
  if(/^(madeira|vegetacao|arvore|floresta)$/.test(name))return tree()
  const effect=buildCatalogEffect(spell)
  effect.group.scale.setScalar(1.65)
  effect.group.position.y=.94
  return effect
}
