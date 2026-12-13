<script setup lang="ts">
import { onBeforeUnmount,onMounted,ref,watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CatalogSpell } from '../domain/runes/catalog'
import { runeSpecimen } from './runeSpecimen'
import SoulGlyph from './SoulGlyph.vue'

const props=defineProps<{spell:CatalogSpell; runeId:string}>()
const canvas=ref<HTMLCanvasElement>()
const failed=ref(false)
const paused=ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
const scene=new THREE.Scene()
const camera=new THREE.PerspectiveCamera(32,1,.1,30)
let renderer:THREE.WebGLRenderer|undefined
let controls:OrbitControls|undefined
let specimen:ReturnType<typeof runeSpecimen>|undefined
let resize:ResizeObserver|undefined,visibility:IntersectionObserver|undefined
let frame=0,last=0,t=.48
let visible=false
const base=new THREE.Mesh(new THREE.CylinderGeometry(1.22,1.15,.12,12),new THREE.MeshStandardMaterial({color:0x514e3f,flatShading:true}))
base.position.y=-.075
function rebuild(){
  if(!renderer)return
  if(specimen){scene.remove(specimen.group);specimen.dispose()}
  specimen=runeSpecimen(props.spell)
  scene.add(specimen.group)
  t=.48
  specimen.update(t)
}
function draw(now:number){
  if(!visible||!renderer)return
  if(!paused.value)t+=Math.min(.06,(now-last)/1000)
  last=now
  specimen?.update(t)
  renderer.render(scene,camera)
  frame=requestAnimationFrame(draw)
}
onMounted(()=>{
  const el=canvas.value!
  try{renderer=new THREE.WebGLRenderer({canvas:el,antialias:true,alpha:true})}
  catch{failed.value=true;return}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
  scene.add(base,new THREE.HemisphereLight(0xffefd5,0x7c877b,1.9))
  const light=new THREE.DirectionalLight(0xffefd1,2.4)
  light.position.set(-3,5,3)
  scene.add(light)
  camera.position.set(2.5,2.05,3.7)
  controls=new OrbitControls(camera,el)
  controls.target.set(0,.91,0)
  controls.enablePan=false
  controls.enableZoom=false
  controls.maxPolarAngle=Math.PI*.48
  controls.update()
  resize=new ResizeObserver(()=>{
    const w=el.clientWidth,h=el.clientHeight
    if(!w||!h)return
    renderer!.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  })
  resize.observe(el)
  rebuild()
  visibility=new IntersectionObserver(([entry])=>{
    visible=!!entry?.isIntersecting
    cancelAnimationFrame(frame)
    if(visible){last=performance.now();frame=requestAnimationFrame(draw)}
  })
  visibility.observe(el)
})
watch(()=>props.spell.id,rebuild)
onBeforeUnmount(()=>{
  visible=false
  cancelAnimationFrame(frame)
  resize?.disconnect()
  visibility?.disconnect()
  controls?.dispose()
  specimen?.dispose()
  base.geometry.dispose()
  base.material.dispose()
  renderer?.dispose()
  renderer?.forceContextLoss()
})
</script>
<template>
<figure class="specimen">
  <canvas v-if="!failed" ref="canvas" role="img" :aria-label="'Manifestação low poly de '+spell.name"/>
  <div v-else class="fallback"><SoulGlyph :id="runeId"/><span>Prévia 3D indisponível neste dispositivo.</span></div>
  <figcaption v-if="!failed"><span>Arraste para girar</span><button type="button" @click="paused=!paused">{{ paused?'Animar':'Pausar' }}</button></figcaption>
</figure>
</template>
<style scoped>
.specimen{position:relative;overflow:hidden;margin:.7rem 0 1rem;border:1px solid var(--line);background:radial-gradient(ellipse at 50% 68%,#384137 0%,#232923 42%,#151915 85%)}
.specimen canvas{display:block;width:100%;height:clamp(220px,30vw,300px);cursor:grab}
.specimen canvas:active{cursor:grabbing}
figcaption{display:flex;align-items:center;justify-content:space-between;padding:.42rem .8rem;background:#191d19;color:#c7c8b8;font-size:.8rem}
figcaption button{color:#edd399;border:1px solid #75694a;background:#282920;padding:.3rem .7rem;cursor:pointer}
.fallback{display:flex;align-items:center;justify-content:center;gap:1rem;padding:2rem}
</style>
