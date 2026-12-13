import * as THREE from 'three'
import { normalizeName, type CatalogSpell } from '../domain/runes/catalog'

export function companionKind(spell: CatalogSpell) {
  const name = normalizeName(spell.name)
  if (/esquelet|osseo/.test(name)) return 'skeleton'
  if (/zumbi|cadaver|mortos|morto-vivo|necromancia/.test(name)) return 'undead'
  if (/animal|fera|matilha|enxame/.test(normalizeName(spell.family + ' ' + name))) return 'beast'
  return 'spirit'
}

export function createCompanion(spell: CatalogSpell, accent: THREE.Color, damage: number) {
  const kind = companionKind(spell)
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const stone = new THREE.IcosahedronGeometry(1, 0)
  const skin = new THREE.MeshStandardMaterial({
    color: kind === 'skeleton' ? 0xe3d8bd : kind === 'undead' ? 0x768660 : accent,
    flatShading: true, transparent: kind === 'spirit', opacity: kind === 'spirit' ? .82 : 1,
  })
  const glow = new THREE.MeshBasicMaterial({color: accent.clone().lerp(new THREE.Color(0xffffff), .45)})
  function part(x:number,y:number,z:number,w:number,h:number,d:number, bright=false) {
    const mesh = new THREE.Mesh(stone, bright ? glow : skin)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    body.add(mesh)
    return mesh
  }
  const legs: THREE.Object3D[] = []
  if (kind === 'beast') {
    part(0,.53,0,.34,.32,.6)
    part(0,.82,.43,.29,.31,.34)
    for(const x of [-.18,.18]){
      part(x,1.05,.39,.1,.21,.1)
      for(const z of [-.31,.31]) legs.push(part(x,.26,z,.12,.29,.13))
    }
    part(0,.61,-.59,.12,.14,.36).rotation.x=.55
  } else {
    const thin = kind === 'skeleton'
    part(0,1.17,.03,.26,.27,.23)
    part(0,.72,0,thin?.12:.3,.41,.22)
    for(const x of [-1,1]){
      part(x*.31,.72,.07,.09,.32,.12)
      if(kind !== 'spirit') legs.push(part(x*.14,.28,0,thin?.077:.14,.31,.13))
    }
    if(thin) for(const y of [.63,.76,.89]) part(0,y,.02,.27,.065,.16)
    if(kind === 'spirit') part(0,.3,-.03,.2,.35,.16,true)
  }
  const beast = kind === 'beast'
  for(const x of [-.1,.1]) part(x,beast?.86:1.2,beast?.67:.22,.047,.05,.045,true)
  let untilAttack = .45
  let phase = 0
  function update(dt:number, owner:THREE.Vector3, target?:THREE.Vector3) {
    const x = target?.x ?? owner.x + .95
    const z = target?.z ?? owner.z + .35
    const dx=x-root.position.x, dz=z-root.position.z
    const distance=Math.hypot(dx,dz)
    const stop = target ? .85 : .08
    const travel = Math.min(Math.max(0,distance-stop),dt*3.6)
    if(distance>.01){
      root.rotation.y=Math.atan2(dx,dz)
      root.position.x+=dx/distance*travel
      root.position.z+=dz/distance*travel
    }
    phase+=dt*(travel>0?10:3)
    untilAttack=Math.max(0,untilAttack-dt)
    const strike=!!target && distance-travel<=1.12 && Math.abs(target.y-1)<1.55 && untilAttack===0
    if(strike) untilAttack=1.35
    const lunge=Math.max(0,(untilAttack-1.05)/.3)
    body.position.set(0,(kind==='spirit'?.22:.045)*(1+Math.sin(phase)),lunge*.32)
    body.rotation.x=lunge*.36
    legs.forEach((leg,i)=>{leg.rotation.x=travel>0?Math.sin(phase+i*Math.PI*.75)*.3:0})
    return strike ? damage : 0
  }
  function dispose(){
    root.removeFromParent()
    stone.dispose()
    skin.dispose()
    glow.dispose()
  }
  return {root,update,dispose}
}
