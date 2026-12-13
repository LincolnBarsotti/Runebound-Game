import * as THREE from 'three'
import { components, glyphSerial } from '../domain/runes/soul'
import type { RuneElement } from '../domain/runes/types'
import { ELEMENT_COLOR } from '../domain/runes/config'

const up=new THREE.Vector3(0,1,0)
function surface(color:THREE.ColorRepresentation) {
  return new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.48,metalness:.16})
}
function elementalSolid(element:RuneElement) {
  const solid=new THREE.Group()
  const color=new THREE.Color(ELEMENT_COLOR[element])
  const base=surface(color)
  const bright=surface(color.clone().lerp(new THREE.Color(0xfff5dc),.43))
  function part(geometry:THREE.BufferGeometry, material=base,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(geometry,material)
    mesh.position.set(x,y,z)
    solid.add(mesh)
    return mesh
  }
  if(element==='fire'){
    for(const [x,y,h,lean] of [[0,0,1.35,-.15],[-.29,-.17,.83,.27],[.28,-.2,.75,-.32]] as const){
      const flame=part(new THREE.ConeGeometry(.38,h,5),x===0?base:bright,x,y)
      flame.rotation.z=lean
    }
  }else if(element==='water'){
    const profile=[[0,-.59],[.34,-.45],[.48,-.17],[.42,.09],[.23,.36],[0,.78]]
    part(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r!,y!)),7))
    part(new THREE.OctahedronGeometry(.105),bright,.39,-.37,.12)
  }else if(element==='earth'){
    const stone=part(new THREE.DodecahedronGeometry(.57))
    stone.scale.set(1,.82,.93);stone.rotation.z=.22
    const vein=part(new THREE.CylinderGeometry(.08,.17,.72,5),bright,-.24,.27,.15)
    vein.rotation.z=.32
  }else if(element==='electric'){
    const bolt=new THREE.Shape()
    bolt.moveTo(.28,.76);bolt.lineTo(-.4,.02);bolt.lineTo(-.05,.02)
    bolt.lineTo(-.29,-.76);bolt.lineTo(.44,.16);bolt.lineTo(.09,.16);bolt.closePath()
    part(new THREE.ExtrudeGeometry(bolt,{depth:.18,bevelEnabled:true,bevelThickness:.04,bevelSize:.035,bevelSegments:1}),base,0,0,-.09)
  }else if(element==='wind'){
    for(let i=0;i<3;i++){
      const band=part(new THREE.TorusGeometry(.37+i*.04,.067,3,10,Math.PI*1.65),i===1?bright:base,0,(i-1)*.25)
      band.rotation.set(1.08,.12,i*1.8)
    }
  }else if(element==='light'){
    const star=part(new THREE.OctahedronGeometry(.56))
    star.scale.set(.7,1.36,.7)
    const halo=part(new THREE.TorusGeometry(.49,.042,4,8),bright)
    halo.rotation.set(.62,.16,.2)
  }else{
    part(new THREE.IcosahedronGeometry(.34),bright)
    const cage=part(new THREE.TorusGeometry(.53,.11,3,5))
    cage.rotation.y=.3
    part(new THREE.TorusGeometry(.52,.07,3,5)).rotation.y=1.7
  }
  // Some silhouettes use only one of the two materials.
  if(!solid.children.some(p=>(p as THREE.Mesh).material===bright)) bright.dispose()
  return solid
}
export function fusionSolid(id:string) {
  const root=new THREE.Group()
  const mix=components(id)
  const serial=glyphSerial(id)
  if(mix.length===1 && !id.includes('-'))return elementalSolid(mix[0]!)
  const tone=new THREE.Color(0,0,0)
  mix.forEach(e=>tone.add(new THREE.Color(ELEMENT_COLOR[e])))
  tone.multiplyScalar(1/mix.length)
  const heart=new THREE.Mesh(new THREE.OctahedronGeometry(.54),surface(tone))
  heart.scale.set(.85,1.24,.85)
  root.add(heart)
  mix.forEach((element,i)=>{
    const a=i*2*Math.PI/mix.length+serial*.17
    const part=elementalSolid(element)
    part.scale.setScalar(.58)
    part.position.set(Math.cos(a)*.41,.1*Math.sin(a),Math.sin(a)*.41)
    part.rotation.z=-.28*Math.cos(a)
    root.add(part)
  })
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.49,.045,4,5+serial%5),surface(tone.clone().lerp(new THREE.Color(0xffedb9),.45)))
  collar.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),up)
  collar.rotation.z+=serial*.16
  collar.position.y=-.21
  root.add(collar)
  return root
}

export function disposeSculpture(root:THREE.Object3D){
  const geometries=new Set<THREE.BufferGeometry>()
  const materials=new Set<THREE.Material>()
  root.traverse(node=>{
    if(node instanceof THREE.Mesh){
      geometries.add(node.geometry)
      for(const m of [node.material].flat())materials.add(m)
    }
  })
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
  root.removeFromParent()
}
