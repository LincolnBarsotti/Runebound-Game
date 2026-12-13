import * as THREE from 'three'
import { strikes, type Strike } from '../domain/runes/melee'

// Apply the kick over the animated pose. The robot's foot has its own control bone.
export function createStrikePose(actor: THREE.Object3D, hand: THREE.Object3D) {
  const thigh = actor.getObjectByName('UpperLegR')!
  const foot = actor.getObjectByName('FootR')!
  const root = new THREE.Group()
  const material = new THREE.MeshBasicMaterial()
  const blade = new THREE.Mesh(new THREE.OctahedronGeometry(1), material)
  blade.scale.set(.09, .54, .035)
  blade.position.y = .54
  const guard = new THREE.Mesh(new THREE.BoxGeometry(.32, .06, .08), material)
  root.add(blade, guard)
  root.visible = false
  const origin = new THREE.Vector3()
  const tip = new THREE.Vector3()
  const path = new THREE.Line3(origin, tip)
  const closest = new THREE.Vector3()
  const axis = new THREE.Vector3()
  const pivot = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const parentRotation = new THREE.Quaternion()
  const baseRotation = new THREE.Quaternion()
  const baseFoot = new THREE.Vector3()
  let posed = false

  function restore() {
    if (!posed) return
    thigh.quaternion.copy(baseRotation)
    foot.position.copy(baseFoot)
    posed = false
  }

  function sample(kind: Strike, t: number, victim: THREE.Sphere) {
    const extension = Math.sin(Math.PI * t)
    axis.set(1, 0, 0).applyQuaternion(actor.quaternion)
    if (kind === 'kick') {
      baseRotation.copy(thigh.quaternion)
      baseFoot.copy(foot.position)
      thigh.getWorldPosition(pivot)
      foot.getWorldPosition(tip)
      rotation.setFromAxisAngle(axis, -1.65 * extension)
      tip.sub(pivot).applyQuaternion(rotation).add(pivot)
      foot.position.copy(foot.parent!.worldToLocal(tip.clone()))
      thigh.parent!.getWorldQuaternion(parentRotation)
      thigh.quaternion.premultiply(parentRotation.clone().invert().multiply(rotation).multiply(parentRotation))
      posed = true
      foot.getWorldPosition(tip)
      origin.copy(tip)
    } else {
      hand.getWorldPosition(origin)
      tip.copy(origin)
    }
    root.visible = kind === 'sword'
    if (root.visible) {
      root.position.copy(origin)
      const angle = actor.rotation.y + 1.25 - 2.5 * t
      tip.set(Math.sin(angle), .6 - t, Math.cos(angle)).normalize()
      root.quaternion.setFromUnitVectors(axis.set(0, 1, 0), tip)
      tip.multiplyScalar(1.08).add(origin)
    }
    if (kind === 'sword') path.closestPointToPoint(victim.center, true, closest)
    // For an unarmed strike the contact shape is a sphere around the limb.
    const contact = kind === 'sword' ? closest : tip
    return contact.distanceTo(victim.center) <= victim.radius + strikes[kind].radius
  }
  return { root, material, tip, restore, sample }
}
