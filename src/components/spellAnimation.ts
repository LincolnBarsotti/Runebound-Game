import * as THREE from 'three'
import { createElementEffects } from './elementEffects'
import type { Signature } from './elementSignature'
import type { Move } from '../domain/runes/combat'

// All transient geometry belongs to the arena. Bursts can finish after the cast ends.
export function createSpellAnimation() {
  const group = new THREE.Group()
  const elements=createElementEffects()
  group.add(elements.group)
  let signature:Signature='fire'
  let seed=0
  const crystal = new THREE.OctahedronGeometry(1)
  const ring = new THREE.TorusGeometry(1, .045, 4, 24)
  const color = new THREE.Color()
  const axis = new THREE.Vector3(0, 0, 1)
  const up = new THREE.Vector3(0, 1, 0)
  const normal = new THREE.Vector3()
  const white = new THREE.Color(0xfff4dd)
  const charge = new THREE.Group()
  group.add(charge)
  const glow = () => new THREE.MeshBasicMaterial({transparent:true, depthWrite:false, toneMapped:false})
  const ink = glow()
  const core = new THREE.Mesh(crystal, ink)
  const seal = new THREE.Mesh(ring, ink)
  charge.add(core, seal)
  const motes = Array.from({length:7}, () => {
    const mesh = new THREE.Mesh(crystal, ink)
    charge.add(mesh)
    return mesh
  })
  const groundInk = glow()
  const groundSeal = new THREE.Mesh(ring, groundInk)
  groundSeal.rotation.x = -Math.PI/2
  group.add(groundSeal)
  charge.visible = groundSeal.visible = false

  function makeBurst() {
    const root = new THREE.Group()
    const material = glow()
    const halo = new THREE.Mesh(ring, material)
    root.add(halo)
    const pieces = Array.from({length:14}, (_,i) => {
      const shard = new THREE.Mesh(crystal, material)
      const angle = i * 2.39996
      const velocity = new THREE.Vector3(Math.cos(angle), Math.sin(angle), .35 + (i%4)*.23).normalize()
      root.add(shard)
      return {shard, velocity}
    })
    root.visible = false
    group.add(root)
    return {root,material,halo,pieces,age:0,duration:.42,size:1}
  }
  const bursts = [makeBurst(),makeBurst(),makeBurst()]
  let burstIndex = 0
  function burst(origin:THREE.Vector3, facing:THREE.Vector3, size:number, duration:number, blocked=false) {
    const b = bursts[burstIndex++ % bursts.length]!
    b.root.position.copy(origin)
    b.root.quaternion.setFromUnitVectors(axis, facing)
    b.root.visible = true
    b.material.color.copy(blocked ? white : color).lerp(white,.25)
    b.age = 0
    b.duration = duration
    b.size = size
  }

  // Sample in world space so turns, movement and impact never drag the trail.
  const smoke = glow()
  const trail = new THREE.InstancedMesh(crystal,smoke,16)
  trail.frustumCulled = false
  trail.count = 0
  group.add(trail)
  const samples = Array.from({length:16},()=>({point:new THREE.Vector3(),age:Infinity}))
  const pose = new THREE.Object3D()
  let cursor = 0
  let untilSample = 0
  let size = 1
  function begin(tint:THREE.Color, strength:number, kind:Signature, variation:number) {
    color.copy(tint)
    signature=kind
    seed=variation
    size = strength
    ink.color.copy(color).lerp(white,.4)
    groundInk.color.copy(color)
    smoke.color.copy(color)
    untilSample = 0
    for (const s of samples) s.age = Infinity
  }
  function gather(origin:THREE.Vector3,target:THREE.Vector3,p:number,move:Move) {
    charge.visible = true
    charge.position.copy(origin)
    normal.subVectors(target,origin).normalize()
    if (!normal.lengthSq()) normal.copy(up)
    charge.quaternion.setFromUnitVectors(axis,normal)
    charge.scale.setScalar(size)
    ink.opacity = Math.min(1,p*7)
    core.scale.setScalar(.05+.13*p*p)
    core.rotation.set(p*2,p*4,0)
    seal.scale.setScalar(.44-.25*p)
    seal.rotation.y = p*2.2
    seal.visible = signature==='water'||signature==='light'||signature==='wind'||signature==='dark'
    core.scale.y*=signature==='ice'?2:signature==='earth'?.7:1
    motes.forEach((m,i)=>{
      const a = i*2*Math.PI/motes.length+p*3.1
      const r = .57*(1-p)+.09
      m.position.set(r*Math.cos(a),r*Math.sin(a),-.12*(1-p))
      m.scale.setScalar(.025+.025*p)
      m.rotation.set(0,0,a)
      switch(signature){
        case 'ice':
          m.position.set(r*Math.cos(a-p*3.1),r*Math.sin(a-p*3.1),p*.16)
          m.scale.set(.035,.035,.19*(.3+p))
          break
        case 'electric':
          m.position.x+=.11*Math.sin(i*3+Math.floor(p*6))
          m.rotation.z+=Math.floor(p*5)
          m.scale.set(.022,.16,.022)
          break
        case 'fire':
          m.position.y+=(p-.5)*.3
          m.scale.set(.035,.09*(1+.3*Math.sin(i+p*12)),.035)
          break
        case 'water': case 'wind': m.scale.x*=3;break
        case 'earth': m.scale.multiplyScalar(1.9);break
        case 'dark': m.position.z-=r*.65;break
        case 'growth': m.scale.y*=2.6;break
        case 'light': m.scale.y*=3.8;break
        case 'mist': m.scale.multiplyScalar(1+p);break
      }
    })
    groundSeal.visible = move==='eruption'
    if(groundSeal.visible){
      groundSeal.position.set(target.x,.015,target.z)
      groundSeal.scale.setScalar((.45+.6*p)*size)
      groundInk.opacity=p*.85
    }
  }
  function release(origin:THREE.Vector3,target:THREE.Vector3,move:Move) {
    charge.visible = groundSeal.visible = false
    normal.subVectors(target,origin).normalize()
    if(!normal.lengthSq())normal.copy(up)
    elements.emit(signature,origin,normal,color,size,false,seed)
    if(move==='eruption') burst(groundSeal.position,up,.9*size,.38)
  }
  function contact(victim:THREE.Vector3,source:THREE.Vector3,move:Move,blocked:boolean,surfaceRadius:number,anchor?:THREE.Object3D) {
    normal.subVectors(source,victim).normalize()
    if(move==='eruption'||!normal.lengthSq())normal.copy(up)
    pose.position.copy(victim).addScaledVector(normal,surfaceRadius)
    if(blocked)burst(pose.position,normal,.72*size,.36,true)
    else elements.emit(signature,pose.position,normal,color,size,true,seed,anchor)
  }
  function trace(position:THREE.Vector3,dt:number) {
    untilSample-=dt
    if(untilSample>0)return
    untilSample=.025
    const sample=samples[cursor++%samples.length]!
    sample.point.copy(position)
    sample.age=0
  }
  function update(dt:number) {
    elements.update(dt)
    trail.count=0
    for(const s of samples){
      s.age+=dt
      if(s.age>=.25)continue
      pose.position.copy(s.point)
      pose.scale.setScalar(.12*size*(1-s.age/.25))
      pose.updateMatrix()
      trail.setMatrixAt(trail.count++,pose.matrix)
    }
    if(trail.count)trail.instanceMatrix.needsUpdate=true
    smoke.opacity=.55
    for(const b of bursts){
      if(!b.root.visible)continue
      b.age+=dt
      const t=Math.min(1,b.age/b.duration)
      const spread=1-(1-t)**2
      b.halo.scale.setScalar((.14+spread*.94)*b.size)
      b.material.opacity=(1-t)**1.3
      for(const {shard,velocity} of b.pieces){
        shard.position.copy(velocity).multiplyScalar(spread*b.size*1.3)
        shard.scale.set(.055,.06,.19).multiplyScalar(b.size*(1-t))
        shard.quaternion.setFromUnitVectors(axis,velocity)
      }
      b.root.visible=t<1
    }
  }
  return {group,begin,gather,release,contact,trace,update,clearAttachments:elements.clearAttachments,dispose(){
    group.removeFromParent()
    elements.dispose()
    crystal.dispose()
    ring.dispose()
    ink.dispose()
    smoke.dispose()
    groundInk.dispose()
    trail.dispose()
    bursts.forEach(b=>b.material.dispose())
  }}
}
