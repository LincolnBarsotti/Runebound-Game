<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch, computed, reactive, shallowRef } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import VillagePanel from './VillagePanel.vue'
import { cycle } from '../domain/world/village'
import { createValley } from './valley'
import { World, distance, affinity, newSave, storageKey, type Save } from '../domain/world/world'
import { biomes, height, plans, prefab, TILE, type Tile, type Tool } from '../domain/world/terrain'
import { ELEMENT_LABEL } from '../domain/runes/config'
import type { Rune, RuneElement } from '../domain/runes/types'
import { components, nameOf, glyphSerial, type Move, type Technique } from '../domain/runes/soul'
import { createStrikePose } from './strikePose'
import { strikes, type Strike } from '../domain/runes/melee'
import { combatStats, resolvePower } from '../domain/runes/combat'
import { ELEMENT_COLOR as colors } from '../domain/runes/config'
import { createCompanion } from './companion'
import { elementSignature } from './elementSignature'
import { createSpellAnimation } from './spellAnimation'
import { buildCatalogEffect } from './catalogEffect'
import type { CatalogSpell } from '../domain/runes/catalog'
import { actions, slots, keyLabel, type Action } from './arenaControls'

const props = defineProps<{
  runes: Rune[]
  mana: number
  vitality: number
  ranks: Record<string, number>
  equipped: string
  loadout: string[]
  active: number
  pulse: number
  strike?: Strike
  technique?: Technique
  spell?: CatalogSpell
  moveType?: Move
  rank?: number
  observation: number
  engaged: boolean
  defeats: number
  enemySpell?: CatalogSpell
  controls: Record<Action, string>
}>()
const canvas = ref<HTMLCanvasElement | null>(null)
let renderer: THREE.WebGLRenderer | undefined
let scene: THREE.Scene | undefined
let camera: THREE.OrthographicCamera | undefined
let runeGroup: THREE.Group | undefined
let manifestation: THREE.Group | undefined
let castVisual: ReturnType<typeof buildCatalogEffect> | undefined
let frame = 0
let resizeObserver: ResizeObserver | undefined
let mixer: THREE.AnimationMixer | undefined
let idle: THREE.AnimationAction | undefined
let gesture: THREE.AnimationAction | undefined
let hand: THREE.Object3D | undefined
let lastTime = 0
const windup = 0.28
let releasing = false
let animation: ReturnType<typeof createSpellAnimation> | undefined
type Companion = ReturnType<typeof createCompanion>
let ally: Companion | undefined
let hostile: Companion | undefined
let summonSpell: CatalogSpell | undefined
const summonLabel = ref('')
let castTime = Infinity
const castOrigin = new THREE.Vector3()
const launch = new THREE.Vector3()
const target = new THREE.Vector3()
const enemyCenter = new THREE.Vector3(0, 1.1, -3.5)
const aim = enemyCenter.clone()
const collider = new THREE.Sphere(enemyCenter, 0.78)
const ray = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const heading = new THREE.Vector3()
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
let hasPointer = false
let player: THREE.Object3D | undefined
let groundHeight = 0
let jumpHeight = 0
let verticalSpeed = 0
let walk: THREE.AnimationAction | undefined
let enemy: THREE.Mesh | undefined
let hitGlow = 0
let shotHits = false
let reported = false
let currentSpell = ''
let castingMove: Move = 'projectile'
let strike: Strike | undefined
let strikePose: ReturnType<typeof createStrikePose> | undefined
let observing = false
let potency = 1
let liftVelocity = 0
let nextPulse = 0
let wardTime = 0
let boundTime = 0
const enemyHome = new THREE.Vector3(0, 1.1, -3.5)
const playerCenter = new THREE.Vector3()
const direction = new THREE.Vector3()
const beamPath = new THREE.Line3()
const closest = new THREE.Vector3()
const impact = ref('Aproxime-se e clique em um objeto.')
const held = new Set<Action>()
function input(code: string, down: boolean, repeat = false) {
  const action = actions.find((a) => props.controls[a] === code)
  if (!action) return false
  if (!down) held.delete(action)
  else if (['forward', 'back', 'left', 'right'].includes(action)) held.add(action)
  else if (!repeat && ready.value) {
    if (action === 'jump') {
      if (jumpHeight === 0 && verticalSpeed === 0) verticalSpeed = 5.6
    } else emit('shortcut', action)
  }
  return true
}
type Mode = 'Exploração' | 'Combate' | 'Construção'
const modes: Mode[] = ['Exploração', 'Combate', 'Construção']
const mode = ref<Mode>('Exploração')
const tool = ref<Tool>('home'),
  turn = ref(0),
  action = ref('interact'),
  surname = ref('')
const inscription = ref(''),
  zoom = ref(1)
const warning = ref('')
function loadWorld() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) {
      const save = JSON.parse(raw)
      if (save?.changes && Array.isArray(save.claims)) return { ...newSave(), ...save }
    }
  } catch {
    warning.value = 'Não foi possível ler o mundo salvo.'
  }
  return newSave()
}
const inventory = reactive<Save>(loadWorld())
const world = new World(inventory, (data) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data))
  } catch {
    warning.value = 'Sem espaço para salvar. Alterações apenas nesta sessão.'
  }
})
const here = shallowRef<Tile>(world.at(0, 0))
const selected = shallowRef<Tile>()
const panel = ref(false)
const remaining = ref(cycle / 1000)
const routes = shallowRef(world.deliveries())
function closePanel() {
  panel.value = false
  focus()
}
const runeId = computed(() => props.runes.find((r) => r.id === inscription.value)?.id ?? props.runes[0]?.id)
const cost = computed(() => {
  const k = tool.value
  if (k === 'remove') return 'Recupera parte da madeira'
  if (k === 'claim') return 'Torre própria · 3 pedras'
  if (k === 'lower' || k === 'raise') return 'Terra · 1 pedra'
  if (k === 'road') return '1 pedra'
  const p = prefab(k)
  return [p.cost && p.cost + ' madeira', p.mineral && p.mineral + ' pedra'].filter(Boolean).join(' · ')
})
const hasEarth = computed(() => props.runes.some((r) => components(r.id).includes('earth')))
let valley: ReturnType<typeof createValley> | undefined
let sun: THREE.DirectionalLight
let dodge = 0,
  cooldown = 0,
  nextTick = 0,
  dangerTime = 0
let pending: Tile | undefined
let castRune = ''
let walkTo: THREE.Vector3 | undefined
let storm = false
const dodgeVector = new THREE.Vector3()
const upAxis = new THREE.Vector3(0, 1, 0)
const destination = new THREE.Vector3()
let viewHeight = 0
let needsPick = false
function focus() {
  canvas.value?.focus({ preventScroll: true })
}
function chooseRune(event: Event) {
  inscription.value = (event.target as HTMLSelectElement).value
  focus()
}
function refreshPreview() {
  needsPick = true
  focus()
}
function rotatePreview() {
  turn.value = (turn.value + 1) % 4
  refreshPreview()
}
function chooseSlot(index: number) {
  emit('shortcut', slots[index]!)
  focus()
}
function castAtTarget() {
  leave()
  emit('cast')
  focus()
}
function recharge() {
  emit('shortcut', 'recharge')
  focus()
}
function changeMode(m: Mode) {
  panel.value = false
  mode.value = m
  walkTo = undefined
  needsPick = true
  impact.value =
    m === 'Combate'
      ? 'Mire e conjure com o Arsenal.'
      : m === 'Construção'
        ? 'Escolha uma obra e clique no terreno.'
        : 'Aproxime-se e clique em um objeto.'
  resize()
  focus()
}
function home() {
  if (!player || Number.isFinite(castTime)) return
  walkTo = undefined
  player.position.set(0, groundHeight, 1.4)
  impact.value = 'Retorno à vila.'
  clearHeld()
  focus()
}
function moveBy(vector: THREE.Vector3, step: number) {
  if (!player) return
  const pos = player.position
  destination.copy(pos)
  destination.x += vector.x * step
  if (world.canWalk(pos, destination)) pos.x = destination.x
  destination.x = pos.x
  destination.z += vector.z * step
  if (world.canWalk(pos, destination)) pos.z = destination.z
}
function invoke(cell: Tile, id: string, attack = false) {
  const root = components(id)[0]!
  const power = (1 + ((props.ranks[id] ?? 1) - 1) * 0.12) * (affinity(here.value) === root ? 1.25 : 1)
  const kills = inventory.kills
  impact.value = world.apply(world.at(cell.x, cell.z), root, nameOf(id), here.value, power, attack)
  if (inventory.kills > kills) {
    emit('reward')
    impact.value = 'Guardião vencido · +1 ponto de alma e 2 pedras.'
  }
  needsPick = true
}
function useCell(cell: Tile) {
  if (mode.value === 'Exploração' && cell.kind === 'merchant' && ['interact', 'trade'].includes(action.value)) {
    walkTo = undefined
    panel.value = true
    impact.value = 'Mercado de Iara'
    return
  }
  if (mode.value === 'Exploração' && action.value === 'interact' && !cell.kind && player) {
    walkTo = new THREE.Vector3(cell.x * TILE, 0, cell.z * TILE)
    impact.value = 'Caminhando até ' + cell.x + ', ' + cell.z + '.'
    return
  }
  if (mode.value === 'Construção') {
    impact.value = world.build(cell, tool.value, turn.value, here.value, hasEarth.value)
  } else if (action.value === 'rune') {
    if (!runeId.value) {
      impact.value = 'Adicione uma runa à alma.'
      return
    }
    if (distance(cell, here.value) > 5) {
      impact.value = 'Aproxime-se do terreno.'
      return
    }
    if (props.mana < 10) {
      impact.value = 'Medite para recuperar MP.'
      return
    }
    emit('spend')
    invoke(cell, runeId.value)
    gesture?.reset().play()
  } else {
    impact.value = world.interact(cell, here.value, action.value, surname.value, (e) => emit('discover', e))
  }
  needsPick = true
}
function simulate(dt: number) {
  if (!player || !valley) return
  const t = world.under(player.position)
  const movingCell = t.x !== here.value.x || t.z !== here.value.z
  here.value = t
  valley.update(t, Math.ceil(((span() * Math.max(1, aspect)) / TILE) * 0.72) + 3)
  if (movingCell) needsPick = true
  nextTick -= dt
  dangerTime -= dt
  if (nextTick <= 0) {
    const now = Date.now()
    world.tick(now, t)
    remaining.value = Math.ceil((cycle - Math.max(0, now - inventory.village.settled)) / 1000)
    routes.value = world.deliveries()
    nextTick = 0.35
    storm = t.biome === 'electric' && Date.now() % 25000 < 7000
    if (scene)
      scene.fog = t.mist ? new THREE.Fog(0xe5edf0, 43, 61) : storm ? new THREE.Fog(0x7372a2, 46, 74) : null
    sun.intensity = storm ? (Date.now() % 2100 < 400 ? 5 : 1) : 2.25
  }
  if (dangerTime <= 0) {
    dangerTime = 1.5
    let damage = t.fire || t.surface === 'lava' || (t.charged && t.surface === 'water') ? 8 : 0
    if (storm && t.surface === 'water') damage += 6
    let guard = false
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const other = world.at(t.x + i, t.z + j)
        if (other.tame) guard = true
        if (
          other.kind === 'monster' &&
          !other.tame &&
          Math.hypot(other.x * TILE - player.position.x, other.z * TILE - player.position.z) < 5 &&
          !world.cover(player.position, { x: other.x * TILE, z: other.z * TILE })
        )
          damage += other.cursed ? 12 : 7
      }
    if (damage && wardTime <= 0 && dodge <= 0) {
      damage = guard ? Math.ceil(damage / 2) : damage
      emit('vitality', -damage)
      impact.value = 'Perigo · −' + damage + ' de vitalidade'
    }
  }
}
let aspect = 1
function span() {
  return (mode.value === 'Construção' ? 32 : mode.value === 'Combate' ? 17 : 20) * zoom.value
}
function adjustZoom(delta: number) {
  zoom.value = THREE.MathUtils.clamp(zoom.value + delta, 0.65, 1.55)
  needsPick = true
  resize()
  focus()
}
function keyboard(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (input(e.code, e.type === 'keydown', e.repeat)) {
    e.preventDefault()
    return
  }
  if (e.type !== 'keydown' || e.repeat) return
  if (e.code === 'KeyQ' && mode.value === 'Construção') {
    turn.value = (turn.value + 1) % 4
    needsPick = true
  }
  if (e.code === 'ShiftLeft' && cooldown <= 0) {
    dodge = 0.22
    cooldown = 1.25
    dodgeVector.copy(heading)
    if (!dodgeVector.lengthSq()) dodgeVector.set(-1, 0, -1).normalize()
  }
}
function point(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  pointer.set((2 * (e.clientX - rect.left)) / rect.width - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height)
  hasPointer = true
  needsPick = true
}
function leave() {
  valley?.hide()
  hasPointer = false
  selected.value = undefined
}
function updateAim() {
  if (!camera || !hasPointer || !needsPick) return
  needsPick = false
  ray.setFromCamera(pointer, camera)
  const t = valley?.select(ray, mode.value === 'Construção' ? tool.value : undefined, turn.value)
  selected.value = t
  if (mode.value === 'Combate' && ray.ray.intersectSphere(collider, aim)) return
  if (t) {
    ground.constant = -height(t)
    ray.ray.intersectPlane(ground, aim)
    if (t.kind) aim.set(t.x * TILE, height(t) + 0.85, t.z * TILE)
  }
}

function rangeMessage(mode: Technique | undefined, distance: number) {
  if (mode === 'medium' && (distance < 1.8 || distance > 6)) return 'Médio alcance · mire entre 1,8 e 6 m.'
  if (mode === 'long' && distance < 4) return 'Longo alcance · mire a pelo menos 4 m.'
  return ''
}
function rangeError(mode: Technique) {
  if (!player) return ''
  if (!hasPointer) aim.copy(enemyCenter)
  updateAim()
  return rangeMessage(mode, Math.hypot(aim.x - player.position.x, aim.z - player.position.z))
}
defineExpose({
  rangeError,
  notify: (text: string) => {
    impact.value = text
  },
  focus: () => canvas.value?.focus({ preventScroll: true }),
})
function mouseDown(e: PointerEvent) {
  canvas.value?.focus({ preventScroll: true })
  point(e)
  updateAim()
  if (e.button === 0 && mode.value !== 'Combate') {
    if (selected.value && player) useCell(selected.value)
    return
  }
  input('Mouse' + e.button, true)
}
function release(e: PointerEvent) {
  input('Mouse' + e.button, false)
}
function clearHeld() {
  held.clear()
  walkTo = undefined
}
function move(dt: number) {
  if (!player || !camera) return
  heading
    .set(
      Number(held.has('right')) - Number(held.has('left')),
      0,
      Number(held.has('back')) - Number(held.has('forward')),
    )
    .normalize()
    .applyAxisAngle(upAxis, Math.PI / 4)
  if (heading.lengthSq()) walkTo = undefined
  if (walkTo) {
    heading.subVectors(walkTo, player.position).setY(0)
    if (heading.length() < 0.22) {
      walkTo = undefined
      heading.setScalar(0)
      impact.value = 'Destino alcançado.'
    } else heading.normalize()
  }
  const beforeX = player.position.x,
    beforeZ = player.position.z
  const moving = heading.lengthSq() > 0
  cooldown -= dt
  dodge -= dt
  if (dodge > 0) moveBy(dodgeVector, dt * 14)
  else moveBy(heading, dt * (here.value.surface === 'mud' ? 2.2 : 5.6))
  if (walkTo && dt > 0 && player.position.x === beforeX && player.position.z === beforeZ) {
    walkTo = undefined
    impact.value = 'Passagem bloqueada. Escolha outro caminho.'
  }
  simulate(dt)
  if (verticalSpeed !== 0 || jumpHeight > 0) {
    verticalSpeed -= 15 * dt
    jumpHeight = Math.max(0, jumpHeight + verticalSpeed * dt)
    if (jumpHeight === 0) verticalSpeed = 0
  }
  const pos = player.position
  pos.y = groundHeight + height(here.value) + jumpHeight
  const y = (viewHeight = THREE.MathUtils.damp(viewHeight, height(here.value), 10, dt))
  camera.position.set(pos.x + 32, y + 32, pos.z + 32)
  camera.lookAt(pos.x, y, pos.z)
  camera.updateMatrixWorld()
  sun.position.set(pos.x - 14, 23, pos.z + 6)
  sun.target.position.set(pos.x, 0, pos.z)
  if (moving || dodge > 0 || Math.abs(viewHeight - height(here.value)) > 0.005) needsPick = true
  updateAim()
  if (moving && mode.value !== 'Combate') player.rotation.y = Math.atan2(heading.x, heading.z)
  else if (mode.value === 'Combate') player.rotation.y = Math.atan2(aim.x - pos.x, aim.z - pos.z)
  if (!gesture?.isRunning()) {
    if (moving && walk) {
      idle?.stop()
      walk.play()
    } else {
      walk?.stop()
      idle?.play()
    }
  }
}
const ready = ref(false)
const loadError = ref(false)
const emit = defineEmits<{
  cast: []
  spend: []
  discover: [element: RuneElement]
  reward: []
  hit: [damage: number]
  vitality: [amount: number]
  ready: []
  shortcut: [Action]
  busy: [boolean]
}>()
let disposed = false

function rebuildRunes() {
  if (!runeGroup) return
  runeGroup.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Line) {
      node.geometry.dispose()
      node.material.dispose()
    }
  })
  runeGroup.clear()
  props.runes.forEach((rune, index) => {
    const angle = (index / props.runes.length) * Math.PI * 2
    const serial = glyphSerial(rune.id)
    const sides = 3 + (serial % 6)
    const mesh = new THREE.Group()
    const color = colors[rune.element]
    const rim = Array.from(
      { length: sides },
      (_, i) =>
        new THREE.Vector3(
          0.31 * Math.cos((i * 2 * Math.PI) / sides),
          0.31 * Math.sin((i * 2 * Math.PI) / sides),
          0,
        ),
    )
    mesh.add(
      new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rim), new THREE.LineBasicMaterial({ color })),
    )
    components(rune.id).forEach((e, i, all) => {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12),
        new THREE.MeshStandardMaterial({ color: colors[e], flatShading: true }),
      )
      shard.rotation.z = (i * Math.PI * 2) / all.length
      shard.scale.set(0.6, 1.55, 0.6)
      shard.position.set(-0.13 * Math.sin(shard.rotation.z), 0.13 * Math.cos(shard.rotation.z), 0)
      mesh.add(shard)
    })
    for (let bit = 0; bit < 9; bit++)
      if (serial & (1 << bit)) {
        const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.026), new THREE.MeshBasicMaterial({ color }))
        bead.position.set(0.37 * Math.cos((bit * 2 * Math.PI) / 9), 0.37 * Math.sin((bit * 2 * Math.PI) / 9), 0)
        mesh.add(bead)
      }
    mesh.position.set(Math.cos(angle) * 2.1, 0.25, Math.sin(angle) * 2.1)
    mesh.rotation.set(angle * 0.3, angle, 0)
    runeGroup?.add(mesh)
  })
}

function resize() {
  if (!canvas.value || !renderer || !camera) return
  const { clientWidth, clientHeight } = canvas.value
  renderer.setSize(clientWidth, clientHeight, false)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  aspect = clientWidth / Math.max(clientHeight, 1)
  const half = span() / 2
  camera.left = -half * aspect
  camera.right = half * aspect
  camera.top = half
  camera.bottom = -half
  needsPick = true
  camera.updateProjectionMatrix()
}

function animate(time: number) {
  frame = requestAnimationFrame(animate)
  if (!renderer || !scene || !camera || !runeGroup || !manifestation) return
  const dt = Math.min((time - lastTime) / 1000, 0.06)
  lastTime = time
  wardTime = Math.max(0, wardTime - dt)
  boundTime = Math.max(0, boundTime - dt)
  if (liftVelocity || enemyCenter.y > enemyHome.y) {
    liftVelocity -= 12 * dt
    enemyCenter.y = Math.max(enemyHome.y, enemyCenter.y + liftVelocity * dt)
    if (enemyCenter.y === enemyHome.y) liftVelocity = 0
  }
  enemy?.position.copy(enemyCenter)
  hitGlow = Math.max(0, hitGlow - dt * 4)
  if (enemy && enemy.material instanceof THREE.MeshStandardMaterial)
    enemy.material.emissiveIntensity = hitGlow * 0.9
  move(dt)
  if (player) {
    const damage = ally?.update(dt, player.position, props.engaged ? enemyCenter : undefined)
    if (damage) {
      emit('hit', damage)
      hitGlow = 1
      impact.value = summonLabel.value + ' · Ataque aliado (−' + damage + ')'
    }
    playerCenter.copy(player.position).y += 0.9
    const retaliation = hostile?.update(dt, enemyCenter, props.engaged ? playerCenter : undefined)
    if (retaliation && wardTime <= 0 && boundTime <= 0) emit('vitality', -retaliation)
  }
  strikePose?.restore()
  mixer?.update(dt)
  castTime += dt
  const stats = strike ? strikes[strike] : combatStats[castingMove]
  if (releasing && hand) {
    if (observing) launch.copy(enemyCenter)
    else hand.getWorldPosition(launch)
    if (castTime < 0) animation?.gather(launch, target, 1 + castTime / windup, castingMove)
    else {
      releasing = false
      manifestation.position.copy(launch)
      animation?.release(launch, target, castingMove)
      if (!strike && castingMove === 'seeker' && summonSpell && castVisual && player) {
        const companion = createCompanion(summonSpell, castVisual.accent, Math.round(stats.damage * potency))
        const owner = observing ? enemyCenter : player.position
        companion.root.position.set(owner.x + 0.8, 0, owner.z)
        scene.add(companion.root)
        if (observing) {
          hostile?.dispose()
          hostile = companion
        } else {
          ally?.dispose()
          ally = companion
          summonLabel.value = summonSpell.name
        }
        impact.value = summonSpell.name + ' · Invocação em campo'
        castTime = stats.duration
      }
    }
  }
  manifestation.visible = castTime >= 0 && castTime < stats.duration
  if (manifestation.visible && player) {
    playerCenter.copy(player.position).y += 0.9
    const victim = observing ? playerCenter : enemyCenter
    const caster = observing ? enemyCenter : playerCenter
    const t = castTime / stats.duration
    const fade = Math.min(1, t * 14, (1 - t) * 7) * potency
    const pos = manifestation.position
    const scale = manifestation.scale
    scale.setScalar(fade)
    castVisual?.update(castTime)
    let contact = false
    const radius = stats.radius * potency
    if (strike && strikePose) {
      const intersects = strikePose.sample(strike, t, collider)
      pos.copy(strikePose.tip)
      scale.setScalar(0.35 * fade)
      animation?.trace(pos, dt)
      contact = t >= 0.18 && t <= 0.84 && intersects
    } else
      switch (castingMove) {
        case 'eruption': {
          // The spout grows from the terrain, independently of the aimed surface height.
          const height = 3.4 * Math.sin(Math.PI * t)
          pos.set(target.x, target.y + height * 0.48, target.z)
          scale.set(fade * 1.5, fade * height * 2, fade * 1.5)
          contact =
            Math.hypot(target.x - victim.x, target.z - victim.z) <= radius + 0.65 && victim.y <= height + 0.55
          break
        }
        case 'cloud':
        case 'blast':
        case 'bind':
        case 'pull':
          pos.copy(target)
          scale.setScalar(fade * (castingMove === 'blast' ? 0.4 + t * 5 : 2.3))
          contact = pos.distanceTo(victim) <= radius + 0.65
          if (castingMove === 'pull' && contact) {
            direction.subVectors(pos, victim).setY(0)
            if (observing) moveBy(direction, dt * 2)
            else enemyCenter.addScaledVector(direction, dt * 2)
          }
          break
        case 'beam':
          beamPath.set(launch, target)
          beamPath.closestPointToPoint(victim, true, closest)
          pos.lerpVectors(launch, target, 0.5)
          manifestation.lookAt(target)
          scale.set(fade * 0.6, fade * 0.6, fade * Math.max(1, launch.distanceTo(target) * 2))
          contact = closest.distanceTo(victim) <= radius + 0.65
          break
        case 'ward':
        case 'heal':
          pos.copy(caster)
          scale.setScalar(fade * 2)
          if (!reported) {
            animation?.contact(caster, caster, castingMove, false, 0.2, observing ? enemy : player)
            if (!observing && castingMove === 'heal') emit('vitality', 25)
            if (!observing && castingMove === 'ward') wardTime = 8
            impact.value =
              currentSpell + (castingMove === 'heal' ? ' · Vitalidade restaurada' : ' · Proteção por 8 s')
            reported = true
          }
          break
        case 'dash':
          if (!observing) {
            direction.subVectors(target, launch).setY(0).normalize()
            moveBy(direction, dt * 6)
          }
          pos.copy(caster)
          break
        case 'wave':
        case 'projectile':
          pos.lerpVectors(launch, target, Math.min(1, t / 0.75))
          if (castingMove === 'wave') scale.set((1 + t * 5) * fade, fade, (0.8 + t) * fade)
          contact = pos.distanceTo(victim) <= radius + 0.65
          break
      }
    const traveling = !strike && castingMove === 'projectile'
    if ((traveling && !reported) || castingMove === 'dash') animation?.trace(pos, dt)
    const repeated = !strike && (castingMove === 'cloud' || castingMove === 'pull')
    if (
      !observing &&
      contact &&
      (props.technique === 'support' ||
        rangeMessage(props.technique, Math.hypot(victim.x - castOrigin.x, victim.z - castOrigin.z)))
    )
      contact = false
    if (contact && (!reported || (repeated && castTime >= nextPulse))) {
      reported = true
      nextPulse = castTime + 0.65
      shotHits = true
      const blocked =
        observing && (wardTime > 0 || boundTime > 0 || dodge > 0 || !!world.cover(enemyCenter, player.position))
      animation?.contact(
        victim,
        castingMove === 'beam' ? launch : pos,
        castingMove,
        blocked,
        observing ? 0.44 : collider.radius,
        observing ? player : enemy,
      )
      if (!observing && enemy && enemy.material instanceof THREE.MeshStandardMaterial && castVisual) {
        enemy.material.emissive.copy(castVisual.accent)
        hitGlow = 1
      }
      if (blocked) impact.value = currentSpell + ' · Bloqueado'
      else {
        if (castingMove === 'eruption') {
          if (observing) verticalSpeed = 6.2
          else liftVelocity = 6.2
        }
        if (strike && castingMove === 'heal') emit('vitality', 25)
        if (strike && castingMove === 'ward') wardTime = 8
        if (castingMove === 'bind' && !observing) boundTime = 6
        const damage = Math.round(stats.damage * potency)
        if (observing) emit('vitality', -damage)
        else emit('hit', damage)
        impact.value =
          currentSpell +
          (castingMove === 'eruption'
            ? ' · Lançado ao ar'
            : castingMove === 'bind'
              ? ' · Alvo contido'
              : ' · Impacto') +
          ' (−' +
          damage +
          ')'
      }
    }
    if (pending && t >= (traveling ? 0.73 : 0.3)) {
      if (!shotHits && castRune) invoke(pending, castRune, true)
      pending = undefined
    }
    if (traveling && reported) manifestation.visible = false
    if (!observing && enemy && shotHits) enemy.rotation.z = Math.sin(t * 12) * 0.12
  }
  animation?.update(dt)
  if (castTime >= stats.duration && Number.isFinite(castTime)) {
    if (pending && castRune && !shotHits) invoke(pending, castRune, true)
    pending = undefined
    if (strike && !reported) impact.value = currentSpell + ' · Sem contato'
    if (strikePose) strikePose.root.visible = false
    strike = undefined
    castTime = Infinity
    if (enemy) enemy.rotation.z = 0
    emit('busy', false)
  }
  runeGroup.rotation.y = time * 0.00018
  runeGroup.children.forEach((child, index) => {
    child.rotation.y += 0.006 + index * 0.001
    child.position.y = 0.25 + Math.sin(time * 0.0015 + index) * 0.08
  })
  renderer.render(scene, camera)
}

onMounted(() => {
  if (!canvas.value) return
  window.addEventListener('blur', clearHeld)
  window.addEventListener('pointerup', release)
  renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  scene = new THREE.Scene()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  valley = createValley(scene, world)
  camera = new THREE.OrthographicCamera(-20, 20, 10, -10, 0.1, 160)
  camera.position.set(32, 32, 32)
  camera.lookAt(0, 0, 0)
  const stage = scene
  new GLTFLoader().load(
    import.meta.env.BASE_URL + 'models/RobotExpressive.glb',
    ({ scene: actor, animations }) => {
      if (disposed) return
      const bounds = new THREE.Box3().setFromObject(actor)
      const scale = 1.8 / (bounds.max.y - bounds.min.y)
      actor.scale.setScalar(scale)
      actor.position.set(0, -bounds.min.y * scale, 1.4)
      groundHeight = actor.position.y
      actor.rotation.y = Math.PI - 0.2
      actor.traverse((part) => {
        if (part instanceof THREE.Mesh) part.castShadow = true
      })
      stage.add(actor)
      player = actor
      hand = actor.getObjectByName('Palm2R') ?? actor.getObjectByName('HandR') ?? actor
      strikePose = createStrikePose(actor, hand)
      stage.add(strikePose.root)
      mixer = new THREE.AnimationMixer(actor)
      const rest = THREE.AnimationClip.findByName(animations, 'Idle')
      const cast = THREE.AnimationClip.findByName(animations, 'Punch')
      if (!rest || !cast) {
        loadError.value = true
        return
      }
      idle = mixer.clipAction(rest).play()
      const walking = THREE.AnimationClip.findByName(animations, 'Walking')
      if (walking) walk = mixer.clipAction(walking)
      gesture = mixer.clipAction(cast)
      gesture.setLoop(THREE.LoopOnce, 1).setDuration(0.8)
      mixer.addEventListener('finished', () => idle?.reset().play())
      ready.value = true
      emit('ready')
    },
    undefined,
    () => {
      loadError.value = true
    },
  )

  scene.add(new THREE.HemisphereLight(0xfff5ed, 0xa6adc9, 1.65))
  const key = (sun = new THREE.DirectionalLight(0xffebcf, 2.25))
  key.position.set(-14, 19, 6)
  key.target.position.z = -5
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 65 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.025
  scene.add(key, key.target)
  enemy = new THREE.Mesh(
    new THREE.IcosahedronGeometry(collider.radius, 0),
    new THREE.MeshStandardMaterial({ color: 0xb74945, flatShading: true }),
  )
  enemy.position.copy(enemyCenter)
  const eye = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.23),
    new THREE.MeshStandardMaterial({ color: 0xffde83, emissive: 0xffaa33, emissiveIntensity: 1.2 }),
  )
  eye.position.set(0, 0.08, 0.61)
  enemy.add(eye)
  enemy.castShadow = true
  scene.add(enemy)

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.045, 5, 48),
    new THREE.MeshStandardMaterial({ color: 0xd9b779, emissive: 0xb27a36, emissiveIntensity: 0.5 }),
  )
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.065
  scene.add(ring)

  runeGroup = new THREE.Group()
  scene.add(runeGroup)
  manifestation = new THREE.Group()
  manifestation.position.y = 0.45
  scene.add(manifestation)
  animation = createSpellAnimation()
  scene.add(animation.group)
  rebuildRunes()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
  resize()
  frame = requestAnimationFrame(animate)
})

watch(() => props.runes, rebuildRunes)
function startCast(spell: CatalogSpell, enemyCast: boolean) {
  if (!manifestation || !hand || !player) return
  castVisual?.dispose()
  manifestation.clear()
  const power = resolvePower(spell, enemyCast ? undefined : props.moveType)
  castVisual = buildCatalogEffect(power.visual)
  manifestation.add(castVisual.group)
  summonSpell = power.visual
  strike = enemyCast ? undefined : props.strike
  strikePose?.material.color.copy(castVisual.accent)
  castingMove = power.move
  potency = enemyCast ? 1 : 1 + 0.08 * ((props.rank ?? 1) - 1)
  castRune = enemyCast ? '' : props.equipped
  pending = undefined
  if (castRune && components(castRune)[0] === affinity(here.value)) potency *= 1.25
  castOrigin.copy(player.position)
  observing = enemyCast
  if (enemyCast) {
    launch.copy(enemyCenter)
    target.copy(player.position)
    target.y += 0.9
  } else {
    hand.getWorldPosition(launch)
    updateAim()
    if (!hasPointer) aim.copy(enemyCenter)
    target.copy(aim)
    if (selected.value && aim.distanceTo(enemyCenter) > 0.8 && !['heal', 'ward', 'seeker'].includes(castingMove)) {
      if (!strike || player.position.distanceTo(aim) < 3) pending = selected.value
    }
    if (!strike && ['projectile', 'beam', 'wave'].includes(castingMove)) {
      const barrier = world.cover(player.position, target)
      if (barrier) {
        pending = barrier
        target.set(barrier.x * TILE, height(barrier) + 1, barrier.z * TILE)
      }
    }
    walk?.stop()
    idle?.stop()
    if (strike === 'kick') idle?.play()
    else
      gesture
        ?.reset()
        .setDuration(strike ? strikes[strike].duration + windup : 0.8)
        .play()
  }
  manifestation.position.copy(launch)
  manifestation.quaternion.identity()
  nextPulse = 0
  currentSpell = power.label === spell.name ? spell.name : spell.name + ' · ' + power.label
  if (strike) currentSpell = strikes[strike].label + ' · ' + currentSpell
  impact.value = enemyCast ? 'Alvo manifestou ' + spell.name : currentSpell
  shotHits = false
  reported = false
  emit('busy', true)
  animation?.begin(castVisual.accent, potency, elementSignature(spell, power.visual), Number(spell.id.slice(4)))
  releasing = true
  castTime = -windup
}
watch(
  () => props.pulse,
  () => {
    if (props.spell) startCast(props.spell, false)
  },
)
watch(
  () => props.defeats,
  () => {
    walkTo = undefined
    if (player) player.position.set(0, groundHeight, 1.4)
    ally?.dispose()
    ally = undefined
    summonLabel.value = ''
  },
)
watch(
  () => props.engaged,
  (active) => {
    if (!active) {
      hostile?.dispose()
      hostile = undefined
    }
  },
)
watch(
  () => props.enemySpell?.id,
  () => {
    hostile?.dispose()
    hostile = undefined
    animation?.clearAttachments()
    liftVelocity = 0
    boundTime = 0
    enemyCenter.copy(enemyHome)
  },
)
watch(
  () => props.observation,
  () => {
    if (props.enemySpell) startCast(props.enemySpell, true)
  },
)

onBeforeUnmount(() => {
  disposed = true
  valley?.dispose()
  ally?.dispose()
  hostile?.dispose()
  window.removeEventListener('blur', clearHeld)
  window.removeEventListener('pointerup', release)
  castVisual?.dispose()
  manifestation?.clear()
  animation?.dispose()

  mixer?.stopAllAction()
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  scene?.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.DirectionalLight) object.dispose()
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => material.dispose())
    }
  })
  renderer?.dispose()
})
</script>

<template>
  <div class="toolbar">
    <nav aria-label="Modo de jogo">
      <button v-for="m in modes" :key="m" :aria-pressed="mode === m" @click="changeMode(m)">{{ m }}</button>
    </nav>
    <div class="stock">
      <span
        >Madeira <b>{{ inventory.wood }}</b></span
      ><span
        >Pedra <b>{{ inventory.stone }}</b></span
      ><span
        >Alimento <b>{{ inventory.food }}</b></span
      >
    </div>
    <button :aria-expanded="panel" @click="panel = !panel">Mercado e família</button>
    <a href="#laboratorio">Laboratório ↓</a>
  </div>
  <div class="viewport">
    <canvas
      ref="canvas"
      tabindex="0"
      aria-label="Mundo isométrico de Runebound"
      @pointermove="point"
      @pointerleave="leave"
      @pointerdown.prevent="mouseDown"
      @contextmenu.prevent
      @auxclick.prevent
      @keydown="keyboard"
      @keyup="keyboard"
      @blur="clearHeld"
      @pointercancel="clearHeld"
    ></canvas>
    <div class="place">
      <strong>{{ here.hybrid ?? biomes[here.biome][0] }}</strong>
      <span>{{ here.x }}, {{ here.z }} · {{ ELEMENT_LABEL[affinity(here)] }} +25%</span>
    </div>
    <div class="zoom">
      <button aria-label="Aproximar" @click="adjustZoom(-0.15)">+</button
      ><button aria-label="Afastar" @click="adjustZoom(0.15)">−</button><button @click="home">Vila</button>
    </div>
    <div class="statusbar">
      <div class="meters">
        <span>Vida {{ vitality }}</span
        ><meter :value="vitality" max="100"></meter> <span>MP {{ mana }}</span
        ><meter :value="mana" max="60"></meter>
      </div>
      <div class="notice" role="status">
        {{ loadError ? 'Falha ao carregar personagem' : !ready ? 'Preparando o vale…' : impact }} {{ summonLabel }}
      </div>
    </div>
    <VillagePanel
      v-if="panel"
      :world="world"
      :here="here"
      :remaining="remaining"
      :deliveries="routes"
      @close="closePanel"
      @notice="impact = $event"
    />
    <div v-if="selected && !panel" class="inspect">
      {{
        selected.kind
          ? prefab(selected.kind).label
          : {
              grass: 'Solo',
              water: 'Água',
              ice: 'Gelo',
              lava: 'Lava',
              road: 'Estrada',
              ash: 'Cinzas',
              mud: 'Lama',
            }[selected.surface]
      }}
      <template v-if="selected.kind"> · {{ selected.hp ?? prefab(selected.kind).hp }} PV</template>
      · {{ selected.x }}, {{ selected.z }} {{ selected.locked ? '· Trancado' : '' }}
      {{ selected.irrigated ? '· Irrigado' : '' }} {{ selected.owned ? '· Sua propriedade' : '' }}
    </div>
  </div>
  <div class="tools">
    <template v-if="mode === 'Exploração'">
      <select v-model="action" aria-label="Interação" @change="focus">
        <option value="interact">Interagir / Coletar</option>
        <option value="rune">Aplicar runa</option>
        <option value="trade">Trocar com Iara</option>
        <option value="deposit">Guardar madeira</option>
        <option value="lock">Trancar / Destrancar</option>
        <option value="family">Fundar família</option>
      </select>
      <template v-if="action === 'rune'">
        <select :value="runeId" aria-label="Runa ambiental" @change="chooseRune">
          <option v-for="r in runes" :key="r.id" :value="r.id">{{ nameOf(r.id) }} · 10 MP</option>
        </select>
      </template>
      <input
        v-if="action === 'family'"
        v-model="surname"
        maxlength="24"
        placeholder="Sobrenome"
        aria-label="Sobrenome"
      />
      <span v-if="action === 'family'">Clique na sua casa em território conquistado · 3 alimentos</span>
      <span v-else-if="action === 'trade'">Clique na banca de Iara em −1, −1.</span>
      <span v-else-if="action === 'deposit'">Clique em um baú para guardar 1 madeira.</span>
      <span v-else-if="action === 'rune'">Clique no terreno ou em um objeto.</span>
      <span v-else>Clique no chão para andar ou em um objeto próximo para interagir.</span>
    </template>
    <template v-else-if="mode === 'Construção'">
      <select v-model="tool" aria-label="Obra" @change="refreshPreview">
        <option v-for="k in plans" :value="k" :key="k">{{ prefab(k).label }}</option>
        <option value="road">Estrada</option>
        <option value="raise">Elevar terreno</option>
        <option value="lower">Baixar terreno</option>
        <option value="claim">Conquistar território</option>
        <option value="remove">Remover obra</option>
      </select>
      <button @click="rotatePreview">Girar · {{ turn * 90 }}°</button>
      <span>{{ cost }} · Clique para aplicar</span>
    </template>
    <template v-else>
      <button v-for="(label, i) in loadout" :key="i" :aria-pressed="i === active" @click="chooseSlot(i)">
        {{ i + 1 }} · {{ label }}
      </button>
      <button :disabled="!ready" @click="castAtTarget">Acionar runa</button>
      <a href="#arsenal">Arsenal ↓</a>
    </template>
    <button v-if="mode !== 'Construção'" class="meditate" @click="recharge">Meditar +20 MP</button>
  </div>
  <div class="help">
    <span
      >{{ [controls.forward, controls.left, controls.back, controls.right].map(keyLabel).join(' / ') }} mover ·
      Shift esquivar · {{ keyLabel(controls.jump) }} pular · {{ keyLabel(controls.recharge) }} meditar</span
    >
    <span
      >{{ inventory.claims.length }} territórios · {{ inventory.family || 'Sem família' }} ·
      {{ inventory.kills }} guardiões vencidos</span
    >
  </div>
  <p v-if="warning">{{ warning }}</p>
  <details>
    <summary>Diário do vale</summary>
    <p>
      Para fundar uma família, construa uma torre, reivindique a região e erga uma casa. Em Exploração, escolha
      Fundar família.
    </p>
    <p v-for="(entry, i) in inventory.history" :key="i">{{ entry }}</p>
  </details>
</template>
<style scoped>
.toolbar,
.tools,
.help,
.stock,
nav,
.zoom,
.statusbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.toolbar {
  padding: 16px 0;
  justify-content: space-between;
}
nav {
  gap: 3px;
}
button,
select,
input {
  font-size: 14px;
  border: 1px solid #ffffff24;
  color: #eee8d6;
  background: #20231f;
  padding: 0 15px;
  height: 40px;
  border-radius: 4px;
  cursor: pointer;
  width: auto;
  margin: 0;
}
button:hover,
select:hover {
  border-color: var(--gold);
}
button[aria-pressed='true'] {
  background: var(--gold);
  color: #191710;
  font-weight: 700;
}
a,
b,
.place span {
  color: var(--gold);
}
a {
  text-decoration: none;
  font-size: 14px;
}
.stock {
  gap: 22px;
  color: #c4c2b8;
  font-size: 14px;
}
.stock b {
  margin-left: 5px;
}
.viewport {
  position: relative;
  height: clamp(430px, 66vh, 820px);
  overflow: hidden;
  border-radius: 7px;
  background: #222c25;
}
canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  cursor: crosshair;
  outline: none;
}
.place,
.zoom,
.statusbar,
.inspect {
  position: absolute;
}
.place,
.notice,
.meters,
.inspect {
  color: white;
  background: #101c1bec;
  border: 1px solid #ffffff35;
  padding: 10px 15px;
  border-radius: 5px;
  pointer-events: none;
  font-size: 13px;
}
.place {
  left: 16px;
  top: 16px;
}
.place strong {
  display: block;
  font-size: 17px;
  margin-bottom: 3px;
}
.zoom {
  right: 16px;
  top: 16px;
  gap: 4px;
}
.zoom button {
  background: #101c1bec;
  padding: 0 12px;
}
.statusbar {
  bottom: 16px;
  left: 16px;
  right: 16px;
  pointer-events: none;
}
.meters {
  display: grid;
  grid-template-columns: 62px 95px;
  align-items: center;
  gap: 4px;
}
meter {
  width: 100%;
  height: 13px;
}
meter::-webkit-meter-optimum-value {
  background: #e47b6a;
}
meter:last-child::-webkit-meter-optimum-value {
  background: #6dcafa;
}
.inspect {
  bottom: 16px;
  right: 16px;
}
.tools {
  padding: 14px 0;
  font-size: 14px;
}
.meditate {
  margin-left: auto;
}
.help {
  justify-content: space-between;
  font-size: 13px;
  color: #b5bcad;
}
details {
  color: #c2bfaf;
  font-size: 14px;
}
@media (max-width: 980px) {
  .inspect {
    bottom: 104px;
    right: 8px;
  }
  .statusbar {
    left: 8px;
    bottom: 8px;
    gap: 4px;
  }
  .notice {
    max-width: 100%;
    padding: 6px;
  }
  .place {
    left: 8px;
    top: 8px;
    padding: 7px;
  }
  .zoom {
    right: 8px;
    top: 8px;
  }
  .zoom button,
  nav button {
    padding: 0 8px;
    font-size: 12px;
  }
  .meters {
    grid-template-columns: 50px 65px 47px 65px;
    padding: 7px;
  }
  .toolbar,
  .stock {
    gap: 10px;
  }
  .tools {
    gap: 6px;
  }
  .meditate {
    margin: 0;
  }
}
</style>
