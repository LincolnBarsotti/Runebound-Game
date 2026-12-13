import * as THREE from 'three'
import { outline, type Program } from '../domain/runes/formula'
import { buildCastEffect } from './castEffect'

import { ELEMENT_COLOR as palette } from '../domain/runes/config'
import { buildCatalogEffect } from './catalogEffect'
export function buildFormulaEffect(program: Program) {
  const particles = program.discovery ? buildCatalogEffect(program.discovery) : buildCastEffect(program.reaction)
  const group = new THREE.Group()
  const sigil = new THREE.Group()
  group.add(sigil, particles.group)
  const { geometry: shape } = program
  const tint = { ...palette, steam: 0xd2ecff, lava: 0xff4a19, mud: 0x926749, greaterFire: 0xffb32e }[program.reaction.style]
  const wire = new THREE.LineBasicMaterial({ color: tint })
  const surface = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: .35, flatShading: true })
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = [wire, surface]
  function mesh(geometry: THREE.BufferGeometry, material = surface) {
    geometries.push(geometry)
    const m = new THREE.Mesh(geometry, material)
    sigil.add(m)
    return m
  }
  function stroke(points: THREE.Vector3[]) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    geometries.push(geometry)
    sigil.add(new THREE.Line(geometry, wire))
  }
  const rim = outline(shape).map(([x,y]) => new THREE.Vector3(x!,0,y!))
  if (rim.length > 1) stroke(rim)
  mesh(new THREE.OctahedronGeometry(.18))
  const location = (id: number) => {
    const index = program.vertices.findIndex(v => v.id === id)
    const a = index * 2*Math.PI/program.vertices.length
    return index < 0 ? new THREE.Vector3() : new THREE.Vector3(Math.cos(a),0,Math.sin(a))
  }
  for (const v of program.vertices) {
    const mat = new THREE.MeshStandardMaterial({ color: palette[v.element], flatShading: true })
    materials.push(mat)
    mesh(new THREE.OctahedronGeometry(.12),mat).position.copy(location(v.id))
    stroke([location(v.id), location(v.to ?? 0)])
  }
  program.rings.forEach((_,i) => {
    mesh(new THREE.TorusGeometry(1.13+i*.13,.022,4,32)).rotation.x = Math.PI/2
  })
  if (shape === 'square') {
    const top = rim.map(v => v.clone().setY(1.45))
    stroke(top)
    rim.slice(0,-1).forEach((v,i) => stroke([v,top[i]!]))
  }
  if (shape === 'pentagon') {
    mesh(new THREE.IcosahedronGeometry(.48)).scale.set(.85,1.4,.8)
    mesh(new THREE.OctahedronGeometry(.29)).position.y = .75
    for (const side of [-1,1]) {
      mesh(new THREE.IcosahedronGeometry(.21)).position.set(side*.54,.26,0)
      mesh(new THREE.IcosahedronGeometry(.22)).position.set(side*.25,-.52,0)
    }
  }
  if (shape === 'line') {
    mesh(new THREE.OctahedronGeometry(.28)).scale.set(3,.55,.55)
  }
  function update(t: number) {
    const p = Math.min(1,t/program.duration)
    particles.update(t)
    const wobble = (1-program.stability/100)*.24
    sigil.rotation.z = wobble*Math.sin(t*13)
    sigil.rotation.x = wobble*Math.cos(t*11)
    if (shape !== 'square' && shape !== 'line') sigil.rotation.y = t
    particles.group.position.y = shape === 'hexagon' ? .25 : 0
    const growth = shape === 'triangle' ? .25+2.5*p : shape === 'spiral' ? .3+1.6*Math.min(p/.72,1) : 1
    group.scale.setScalar(program.radius*growth*Math.min(1,p*15,(1-p)*12))
    if (shape === 'circle' || shape === 'hexagon') particles.group.position.x = Math.cos(t*4)*.8
    if (shape === 'circle' || shape === 'hexagon') particles.group.position.z = Math.sin(t*4)*.8
  }
  particles.update(0)
  return { group, update, dispose() {
    particles.dispose()
    geometries.forEach(g=>g.dispose())
    materials.forEach(m=>m.dispose())
  } }
}
