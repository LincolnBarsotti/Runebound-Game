<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Rune } from '../domain/runes/types'
import { components, glyphSerial, type Move, type Technique } from '../domain/runes/soul'
import { createStrikePose } from './strikePose'
import { strikes, type Strike } from '../domain/runes/melee'
import { combatStats, resolvePower } from '../domain/runes/combat'
import { ELEMENT_COLOR as colors } from '../domain/runes/config'
import { createCompanion } from './companion'
import { elementSignature } from './elementSignature'
import { createSpellAnimation } from './spellAnimation'
import { buildCatalogEffect } from './catalogEffect'
import type { CatalogSpell } from '../domain/runes/catalog'
import { actions, keyLabel, type Action } from './arenaControls'

const props = defineProps<{ runes: Rune[]; pulse: number; strike?: Strike; technique?: Technique; spell?: CatalogSpell; moveType?: Move; rank?: number; observation: number; engaged: boolean; defeats: number; enemySpell?: CatalogSpell; controls: Record<Action,string> }>()
const canvas = ref<HTMLCanvasElement | null>(null)
let renderer: THREE.WebGLRenderer | undefined
let scene: THREE.Scene | undefined
let camera: THREE.PerspectiveCamera | undefined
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
const windup = .28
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
let liftVelocity=0
let nextPulse=0
let wardTime=0
let boundTime=0
const enemyHome=new THREE.Vector3(0,1.1,-3.5)
const playerCenter=new THREE.Vector3()
const direction=new THREE.Vector3()
const beamPath=new THREE.Line3()
const closest=new THREE.Vector3()
const impact = ref('Alvo de treino')
const held = new Set<Action>()
function input(code: string, down: boolean, repeat = false) {
  const action = actions.find(a => props.controls[a] === code)
  if (!action) return false
  if (!down) held.delete(action)
  else if (['forward','back','left','right'].includes(action)) held.add(action)
  else if (!repeat && ready.value) {
    if (action === 'jump') {
      if (jumpHeight === 0 && verticalSpeed === 0) verticalSpeed = 5.6
    } else emit('shortcut', action)
  }
  return true
}
function keyboard(e: KeyboardEvent) {
  if (!e.ctrlKey && !e.metaKey && !e.altKey && input(e.code, e.type === 'keydown', e.repeat)) e.preventDefault()
}
function point(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  pointer.set(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height)
  hasPointer = true
  updateAim()
}
function updateAim() {
  if (!camera || !hasPointer) return
  ray.setFromCamera(pointer, camera)
  if (!ray.ray.intersectSphere(collider, aim) && !ray.ray.intersectPlane(ground, aim)) ray.ray.at(24, aim)
}
function rangeMessage(mode: Technique | undefined, distance: number) {
  if (mode === 'medium' && (distance < 1.8 || distance > 6)) return 'Médio alcance · mire entre 1,8 e 6 m.'
  if (mode === 'long' && distance < 4) return 'Longo alcance · mire a pelo menos 4 m.'
  return ''
}
function rangeError(mode: Technique) {
  if (!player) return ''
  updateAim()
  return rangeMessage(mode, Math.hypot(aim.x-player.position.x, aim.z-player.position.z))
}
defineExpose({ rangeError, notify: (text:string) => { impact.value=text }, focus: () => canvas.value?.focus({preventScroll:true}) })
function mouseDown(e: PointerEvent) {
  canvas.value?.focus({preventScroll:true})
  point(e)
  input('Mouse' + e.button, true)
}
function release(e: PointerEvent) { input('Mouse' + e.button, false) }
function clearHeld() { held.clear() }
function move(dt: number) {
  if (!player || !camera) return
  heading.set(Number(held.has('right')) - Number(held.has('left')), 0,
    Number(held.has('back')) - Number(held.has('forward'))).normalize()
  const moving = heading.lengthSq() > 0
  player.position.addScaledVector(heading, dt * 3.5)
  if (verticalSpeed !== 0 || jumpHeight > 0) {
    verticalSpeed -= 15 * dt
    jumpHeight = Math.max(0, jumpHeight + verticalSpeed * dt)
    if (jumpHeight === 0) verticalSpeed = 0
    player.position.y = groundHeight + jumpHeight
  }
  player.position.x = THREE.MathUtils.clamp(player.position.x, -7, 7)
  player.position.z = THREE.MathUtils.clamp(player.position.z, -7, 7)
  camera.position.set(player.position.x + 1.25, 2.85, player.position.z + 5)
  camera.lookAt(player.position.x, 1.0, player.position.z - 2.6)
  camera.updateMatrixWorld()
  updateAim()
  player.rotation.y = Math.atan2(aim.x - player.position.x, aim.z - player.position.z)
  if (!gesture?.isRunning()) {
    if (moving && walk) { idle?.stop(); walk.play() }
    else { walk?.stop(); idle?.play() }
  }
}
const ready = ref(false)
const loadError = ref(false)
const emit = defineEmits<{ cast: []; hit: [damage:number]; vitality: [amount:number]; ready: []; shortcut: [Action]; busy: [boolean] }>()
let disposed = false



function rebuildRunes() {
  if (!runeGroup) return
  runeGroup.traverse(node => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Line) {
      node.geometry.dispose()
      node.material.dispose()
    }
  })
  runeGroup.clear()
  props.runes.forEach((rune,index) => {
    const angle = index / props.runes.length * Math.PI * 2
    const serial = glyphSerial(rune.id)
    const sides = 3 + serial % 6
    const mesh = new THREE.Group()
    const color = colors[rune.element]
    const rim = Array.from({length:sides},(_,i)=>new THREE.Vector3(.31*Math.cos(i*2*Math.PI/sides),.31*Math.sin(i*2*Math.PI/sides),0))
    mesh.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rim), new THREE.LineBasicMaterial({color})))
    components(rune.id).forEach((e,i,all) => {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshStandardMaterial({color:colors[e],flatShading:true}))
      shard.rotation.z=i*Math.PI*2/all.length
      shard.scale.set(.6,1.55,.6)
      shard.position.set(-.13*Math.sin(shard.rotation.z),.13*Math.cos(shard.rotation.z),0)
      mesh.add(shard)
    })
    for(let bit=0;bit<9;bit++) if(serial & (1<<bit)){
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(.026),new THREE.MeshBasicMaterial({color}))
      bead.position.set(.37*Math.cos(bit*2*Math.PI/9),.37*Math.sin(bit*2*Math.PI/9),0)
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
  camera.aspect = clientWidth / Math.max(clientHeight, 1)
  camera.updateProjectionMatrix()
}

function animate(time: number) {
  frame = requestAnimationFrame(animate)
  if (!renderer || !scene || !camera || !runeGroup || !manifestation) return
  const dt = Math.min((time - lastTime) / 1000, 0.06)
  lastTime = time
  wardTime=Math.max(0,wardTime-dt)
  boundTime=Math.max(0,boundTime-dt)
  if(liftVelocity || enemyCenter.y>enemyHome.y){
    liftVelocity-=12*dt
    enemyCenter.y=Math.max(enemyHome.y,enemyCenter.y+liftVelocity*dt)
    if(enemyCenter.y===enemyHome.y)liftVelocity=0
  }
  enemy?.position.copy(enemyCenter)
  hitGlow=Math.max(0,hitGlow-dt*4)
  if(enemy && enemy.material instanceof THREE.MeshStandardMaterial) enemy.material.emissiveIntensity=hitGlow*.9
  move(dt)
  if(player){
    const damage=ally?.update(dt,player.position,props.engaged ? enemyCenter : undefined)
    if(damage){
      emit('hit',damage)
      hitGlow=1
      impact.value=summonLabel.value+' · Ataque aliado (−'+damage+')'
    }
    playerCenter.copy(player.position).y+=.9
    const retaliation=hostile?.update(dt,enemyCenter,props.engaged ? playerCenter : undefined)
    if(retaliation && wardTime<=0 && boundTime<=0)emit('vitality',-retaliation)
  }
  strikePose?.restore()
  mixer?.update(dt)
  castTime += dt
  const stats=strike ? strikes[strike] : combatStats[castingMove]
  if(releasing && hand){
    if(observing)launch.copy(enemyCenter)
    else hand.getWorldPosition(launch)
    if(castTime<0) animation?.gather(launch,target,1+castTime/windup,castingMove)
    else {
      releasing=false
      manifestation.position.copy(launch)
      animation?.release(launch,target,castingMove)
      if(!strike && castingMove==='seeker' && summonSpell && castVisual && player){
        const companion=createCompanion(summonSpell,castVisual.accent,Math.round(stats.damage*potency))
        const owner=observing ? enemyCenter : player.position
        companion.root.position.set(owner.x+.8,0,owner.z)
        scene.add(companion.root)
        if(observing){ hostile?.dispose(); hostile=companion }
        else { ally?.dispose(); ally=companion; summonLabel.value=summonSpell.name }
        impact.value=summonSpell.name+' · Invocação em campo'
        castTime=stats.duration
      }
    }
  }
  manifestation.visible = castTime >= 0 && castTime < stats.duration
  if (manifestation.visible && player) {
    playerCenter.copy(player.position).y+=.9
    const victim=observing ? playerCenter : enemyCenter
    const caster=observing ? enemyCenter : playerCenter
    const t=castTime/stats.duration
    const fade=Math.min(1,t*14,(1-t)*7)*potency
    const pos=manifestation.position
    const scale=manifestation.scale
    scale.setScalar(fade)
    castVisual?.update(castTime)
    let contact=false
    const radius=stats.radius*potency
    if (strike && strikePose) {
      const intersects = strikePose.sample(strike, t, collider)
      pos.copy(strikePose.tip)
      scale.setScalar(.35 * fade)
      animation?.trace(pos, dt)
      contact = t >= .18 && t <= .84 && intersects
    } else switch(castingMove){
      case 'eruption': {
        // The spout grows from the terrain, independently of the aimed surface height.
        const height=3.4*Math.sin(Math.PI*t)
        pos.set(target.x,height*.48,target.z)
        scale.set(fade*1.5,fade*height*2,fade*1.5)
        contact=Math.hypot(target.x-victim.x,target.z-victim.z)<=radius+.65 && victim.y<=height+.55
        break
      }
      case 'cloud': case 'blast': case 'bind': case 'pull':
        pos.copy(target)
        scale.setScalar(fade*(castingMove==='blast' ? .4+t*5 : 2.3))
        contact=pos.distanceTo(victim)<=radius+.65
        if(castingMove==='pull' && contact){
          direction.subVectors(pos,victim).setY(0)
          if(observing) player.position.addScaledVector(direction,dt*2)
          else enemyCenter.addScaledVector(direction,dt*2)
        }
        break
      case 'beam':
        beamPath.set(launch,target)
        beamPath.closestPointToPoint(victim,true,closest)
        pos.lerpVectors(launch,target,.5)
        manifestation.lookAt(target)
        scale.set(fade*.6,fade*.6,fade*Math.max(1,launch.distanceTo(target)*2))
        contact=closest.distanceTo(victim)<=radius+.65
        break
      case 'ward': case 'heal':
        pos.copy(caster)
        scale.setScalar(fade*2)
        if(!reported){
          animation?.contact(caster,caster,castingMove,false,.2,observing ? enemy : player)
          if(!observing && castingMove==='heal')emit('vitality',25)
          if(!observing && castingMove==='ward')wardTime=8
          impact.value=currentSpell+(castingMove==='heal'?' · Vitalidade restaurada':' · Proteção por 8 s')
          reported=true
        }
        break
      case 'dash':
        if(!observing){
          direction.subVectors(target,launch).setY(0).normalize()
          player.position.addScaledVector(direction,dt*6)
          player.position.x=THREE.MathUtils.clamp(player.position.x,-7,7)
          player.position.z=THREE.MathUtils.clamp(player.position.z,-7,7)
        }
        pos.copy(caster)
        break
      case 'wave': case 'projectile':
        pos.lerpVectors(launch,target,Math.min(1,t/.75))
        if(castingMove==='wave')scale.set((1+t*5)*fade,fade,(.8+t)*fade)
        contact=pos.distanceTo(victim)<=radius+.65
        break
    }
    const traveling=!strike && castingMove==='projectile'
    if((traveling && !reported) || castingMove==='dash')animation?.trace(pos,dt)
    const repeated=!strike && (castingMove==='cloud'||castingMove==='pull')
    if (!observing && contact && (props.technique === 'support' ||
      rangeMessage(props.technique, Math.hypot(victim.x-castOrigin.x,victim.z-castOrigin.z)))) contact=false
    if(contact && (!reported || (repeated && castTime>=nextPulse))){
      reported=true
      nextPulse=castTime+.65
      shotHits=true
      const blocked=observing && (wardTime>0 || boundTime>0)
      animation?.contact(victim,castingMove==='beam' ? launch : pos,castingMove,blocked,observing ? .44 : collider.radius,observing ? player : enemy)
      if(!observing && enemy && enemy.material instanceof THREE.MeshStandardMaterial && castVisual){
        enemy.material.emissive.copy(castVisual.accent)
        hitGlow=1
      }
      if(blocked) impact.value=currentSpell+' · Bloqueado'
      else {
        if(castingMove==='eruption'){
          if(observing) verticalSpeed=6.2
          else liftVelocity=6.2
        }
        if(strike && castingMove==='heal')emit('vitality',25)
        if(strike && castingMove==='ward')wardTime=8
        if(castingMove==='bind' && !observing)boundTime=6
        const damage=Math.round(stats.damage*potency)
        if(observing)emit('vitality',-damage)
        else emit('hit',damage)
        impact.value=currentSpell+(castingMove==='eruption'?' · Lançado ao ar':castingMove==='bind'?' · Alvo contido':' · Impacto')+' (−'+damage+')'
      }
    }
    if(traveling && reported)manifestation.visible=false
    if (!observing && enemy && shotHits) enemy.rotation.z=Math.sin(t*12)*.12
  }
  animation?.update(dt)
  if (castTime >= stats.duration && Number.isFinite(castTime)) {
    if (strike && !reported) impact.value=currentSpell+' · Sem contato'
    if (strikePose) strikePose.root.visible=false
    strike=undefined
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
  scene.fog = new THREE.FogExp2(0x10110f, 0.09)
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(1.05, 2.15, 5.8)
  camera.lookAt(0, 1.02, 0)
  const stage = scene
  new GLTFLoader().load(import.meta.env.BASE_URL + 'models/RobotExpressive.glb', ({scene: actor, animations}) => {
    if (disposed) return
    const bounds = new THREE.Box3().setFromObject(actor)
    const scale = 1.8 / (bounds.max.y - bounds.min.y)
    actor.scale.setScalar(scale)
    actor.position.set(-0.55, -bounds.min.y * scale - 0.07, 1.95)
    groundHeight = actor.position.y
    actor.rotation.y = Math.PI - 0.2
    stage.add(actor)
    player = actor
    hand = actor.getObjectByName('Palm2R') ?? actor.getObjectByName('HandR') ?? actor
    strikePose = createStrikePose(actor, hand)
    stage.add(strikePose.root)
    mixer = new THREE.AnimationMixer(actor)
    const rest = THREE.AnimationClip.findByName(animations, 'Idle')
    const cast = THREE.AnimationClip.findByName(animations, 'Punch')
    if (!rest || !cast) { loadError.value = true; return }
    idle = mixer.clipAction(rest).play()
    const walking = THREE.AnimationClip.findByName(animations, 'Walking')
    if (walking) walk = mixer.clipAction(walking)
    gesture = mixer.clipAction(cast)
    gesture.setLoop(THREE.LoopOnce, 1).setDuration(0.8)
    mixer.addEventListener('finished', () => idle?.reset().play())
    ready.value = true
    emit('ready')
  }, undefined, () => { loadError.value = true })

  scene.add(new THREE.HemisphereLight(0xffefd4, 0x29352c, 2.2))
  const key = new THREE.DirectionalLight(0xffbb77, 3.5)
  key.position.set(4, 7, 5)
  scene.add(key)

  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12.3, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b352b, roughness: 0.95, flatShading: true }),
  )
  table.position.y = -0.28
  scene.add(table)
  enemy = new THREE.Mesh(new THREE.IcosahedronGeometry(collider.radius, 0),
    new THREE.MeshStandardMaterial({color: 0xb74945, flatShading: true}))
  enemy.position.copy(enemyCenter)
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.23),
    new THREE.MeshStandardMaterial({color: 0xffde83, emissive: 0xffaa33, emissiveIntensity: 1.2}))
  eye.position.set(0, 0.08, 0.61)
  enemy.add(eye)
  scene.add(enemy)

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.045, 5, 48),
    new THREE.MeshStandardMaterial({ color: 0xd9b779, emissive: 0xb27a36, emissiveIntensity: 0.5 }),
  )
  ring.rotation.x = Math.PI / 2
  ring.position.y = -0.02
  scene.add(ring)

  runeGroup = new THREE.Group()
  scene.add(runeGroup)
  manifestation = new THREE.Group()
  manifestation.position.y = 0.45
  scene.add(manifestation)
  animation=createSpellAnimation()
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
  const power=resolvePower(spell,enemyCast ? undefined : props.moveType)
  castVisual = buildCatalogEffect(power.visual)
  manifestation.add(castVisual.group)
  summonSpell = power.visual
  strike = enemyCast ? undefined : props.strike
  strikePose?.material.color.copy(castVisual.accent)
  castingMove = power.move
  potency = enemyCast ? 1 : 1+.08*((props.rank??1)-1)
  castOrigin.copy(player.position)
  observing = enemyCast
  if (enemyCast) {
    launch.copy(enemyCenter)
    target.copy(player.position)
    target.y += .9
  } else {
    hand.getWorldPosition(launch)
    updateAim()
    target.copy(aim)
    walk?.stop()
    idle?.stop()
    if (strike === 'kick') idle?.play()
    else gesture?.reset().setDuration(strike ? strikes[strike].duration + windup : .8).play()
  }
  manifestation.position.copy(launch)
  manifestation.quaternion.identity()
  nextPulse=0
  currentSpell = power.label===spell.name ? spell.name : spell.name + ' · ' + power.label
  if (strike) currentSpell = strikes[strike].label+' · '+currentSpell
  impact.value = enemyCast ? 'Alvo manifestou ' + spell.name : currentSpell
  shotHits = false
  reported = false
  emit('busy', true)
  animation?.begin(castVisual.accent,potency,elementSignature(spell,power.visual),Number(spell.id.slice(4)))
  releasing=true
  castTime = -windup
}
watch(() => props.pulse, () => { if (props.spell) startCast(props.spell,false) })
watch(() => props.defeats,()=>{
  ally?.dispose(); ally=undefined; summonLabel.value=''
})
watch(() => props.engaged,active=>{
  if(!active){ hostile?.dispose(); hostile=undefined }
})
watch(() => props.enemySpell?.id,()=>{
  hostile?.dispose(); hostile=undefined
  animation?.clearAttachments()
  liftVelocity=0
  boundTime=0
  enemyCenter.copy(enemyHome)
})
watch(() => props.observation, () => { if (props.enemySpell) startCast(props.enemySpell,true) })

onBeforeUnmount(() => {
  disposed = true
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
  <canvas ref="canvas" tabindex="0" aria-label="Arena de treino em terceira pessoa"
    @pointermove="point" @pointerdown.prevent="mouseDown" @contextmenu.prevent @auxclick.prevent
    @keydown="keyboard" @keyup="keyboard" @blur="clearHeld" @pointercancel="clearHeld"></canvas>
  <div class="target-hud" role="status">{{ impact }}<small v-if="summonLabel"> · Aliado em campo: {{ summonLabel }}</small><br><small>{{ [controls.forward, controls.left, controls.back, controls.right].map(keyLabel).join(' / ') }} · {{ keyLabel(controls.cast) }} usa o espaço selecionado</small></div>
  <button class="primary cast-control" :disabled="!ready || !runes.length" @click="emit('cast')">{{ loadError ? 'Falha ao carregar personagem' : ready ? 'Acionar runa' : 'Carregando personagem…' }}</button>
</template>
<style scoped>
.cast-control { position: absolute; bottom: 20px; left: 20px; }
canvas { cursor: crosshair; touch-action: none }
.target-hud { position: absolute; bottom: 74px; left: 20px; background: #151713db; padding: 8px 12px; pointer-events: none }
.target-hud small { color: #d9b779 }
</style>
