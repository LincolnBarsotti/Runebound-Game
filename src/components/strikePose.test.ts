/// <reference types="node" />
import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createStrikePose } from './strikePose'
import { strikes, type Strike } from '../domain/runes/melee'

it('connects each animated strike at close range and misses a distant target', async () => {
  const bytes = await readFile('public/models/RobotExpressive.glb')
  const { scene: actor, animations } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  const bounds = new THREE.Box3().setFromObject(actor)
  actor.scale.setScalar(1.8 / (bounds.max.y - bounds.min.y))
  const pose = createStrikePose(actor, actor.getObjectByName('Palm2R')!)
  const mixer = new THREE.AnimationMixer(actor)
  const target = new THREE.Sphere(new THREE.Vector3(0, 1.1, 1), .78)
  for (const kind of Object.keys(strikes) as Strike[]) {
    mixer.stopAllAction()
    const clip = THREE.AnimationClip.findByName(animations, kind === 'kick' ? 'Idle' : 'Punch')
    mixer.clipAction(clip!).reset().setDuration(.28 + strikes[kind].duration).play()
    let hit = false
    for (let i = 0; i <= 10; i++) {
      const t = .2 + .06 * i
      mixer.setTime(.28 + t * strikes[kind].duration)
      target.center.z = 1
      hit = pose.sample(kind, t, target) || hit
      pose.restore()
      target.center.z = 4
      expect(pose.sample(kind, t, target)).toBe(false)
      pose.restore()
    }
    expect(hit, kind).toBe(true)
  }
})
