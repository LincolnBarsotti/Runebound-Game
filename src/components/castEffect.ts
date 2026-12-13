import * as THREE from 'three'
import type { Reaction } from '../domain/runes/reactions'

// Parameters are local to the projectile, so the hand animation and camera
// can change independently of the material recipe.
const looks = {
  wind: { color: 0x84e6bc, width: 1.45, height: 0.65, rise: 1.2, glow: 0.2, opacity: 0.7 },
  electric: { color: 0xffcf32, width: 0.55, height: 1.8, rise: 0.5, glow: 1.3, opacity: 1 },
  light: { color: 0xffefab, width: 1, height: 1.4, rise: 0.9, glow: 1.5, opacity: 0.9 },
  dark: { color: 0xac74e8, width: 1.3, height: 0.85, rise: -0.5, glow: 0.5, opacity: 0.8 },
  steam:       { color: 0xe1f5ff, width: 1.6, height: 1.4, rise: 1.3, glow: 0, opacity: 0.30 },
  lava:        { color: 0xfe5818, width: 1.1, height: 0.85, rise: -0.28, glow: 1.3, opacity: 1 },
  mud:         { color: 0x755132, width: 1.6, height: 0.55, rise: -0.65, glow: 0, opacity: 1 },
  fire:        { color: 0xff721d, width: 0.75, height: 1.6, rise: 0.85, glow: 1, opacity: 1 },
  greaterFire: { color: 0xffad29, width: 1.4, height: 2.3, rise: 1.4, glow: 1.6, opacity: 1 },
  earth:       { color: 0xa78655, width: 1, height: 0.9, rise: -0.3, glow: 0, opacity: 1 },
  water:       { color: 0x49baf0, width: 0.85, height: 1.1, rise: -0.1, glow: 0.2, opacity: 0.8 },
}

export function buildCastEffect(effect: Reaction) {
  const look = looks[effect.style]
  const { fire, water, earth } = effect.shares
  const group = new THREE.Group()
  const geometry = new THREE.IcosahedronGeometry(0.11, 0)
  const tint = new THREE.Color(look.color).lerp(new THREE.Color(0xff8530), fire * 0.23)
    .lerp(new THREE.Color(0xaadaff), water * 0.26).lerp(new THREE.Color(0x483523), earth * 0.4)
  const material = new THREE.MeshStandardMaterial({ color: tint, flatShading: true, emissive: tint,
    emissiveIntensity: look.glow * (0.45 + fire), transparent: look.opacity < 1,
    opacity: look.opacity, depthWrite: look.opacity === 1 })
  const count = Math.round(12 + effect.intensity * 3 + water * 6)
  const shards = new THREE.InstancedMesh(geometry, material, count)
  shards.frustumCulled = false
  group.add(shards)
  const pose = new THREE.Object3D()
  function update(t: number) {
    for (let i = 0; i < count; i++) {
      const age = (i / count + t * (0.6 + fire * 0.5)) % 1
      const angle = i * 2.4 + t
      const radius = age * (0.14 + water * 0.25) * look.width
      pose.position.set(Math.cos(angle) * radius, age * look.rise * 0.52 + Math.sin(angle) * radius,
        age * (0.35 + fire * 0.3))
      const size = (1.3 - age) * (0.85 + effect.intensity * 0.1)
      pose.scale.set(size * look.width, size * look.height, size)
      pose.rotation.set(angle, angle * 0.5, 0)
      pose.updateMatrix()
      shards.setMatrixAt(i, pose.matrix)
    }
    shards.instanceMatrix.needsUpdate = true
  }
  return { group, update, dispose() { shards.dispose(); geometry.dispose(); material.dispose() } }
}
