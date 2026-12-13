<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { disposeSculpture, fusionSolid } from './fusionSolid'
import { nameOf } from '../domain/runes/soul'

const props=defineProps<{sources:string[]; result?:string; known:boolean; revision:number}>()
const host=ref<HTMLElement>()
const canvas=ref<HTMLCanvasElement>()
const failed=ref(false)
const phase=ref<'sources'|'fusing'|'result'>('sources')
const caption=computed(()=>phase.value==='sources' ? props.sources.map(nameOf).join(' + ') :
  phase.value==='fusing' ? 'Fusão em andamento' : props.known ? nameOf(props.result??'') : 'Forma resultante')
const scene=new THREE.Scene()
const stage=new THREE.Group()
scene.add(stage)
const camera=new THREE.OrthographicCamera()
let renderer:THREE.WebGLRenderer|undefined,controls:OrbitControls|undefined
let resize:ResizeObserver|undefined,visibility:IntersectionObserver|undefined
let disposed=false,visible=true,frame=0,elapsed=0,last=0,age=0
const inputs:THREE.Group[]=[]
let product:THREE.Group|undefined
let pulse:THREE.Mesh<THREE.TorusGeometry,THREE.MeshBasicMaterial>|undefined
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
function rebuild(){
  for(const mesh of inputs)disposeSculpture(mesh)
  inputs.length=0
  if(product)disposeSculpture(product)
  for(const id of props.sources){
    const mesh=fusionSolid(id)
    inputs.push(mesh);scene.add(mesh)
  }
  product=props.result ? fusionSolid(props.result) : undefined
  if(product)scene.add(product)
  phase.value='sources'
  age=0
}
function play(){
  if(!props.result || !props.sources.length)return
  age=0
  phase.value=reduced.matches?'result':'fusing'
}
watch([()=>props.sources.join('/'),()=>props.result],rebuild)
watch(()=>props.revision,play,{flush:'post'})
function tick(now:number){
  frame=requestAnimationFrame(tick)
  const dt=Math.min(.06,(now-last)/1000)
  last=now
  if(!visible||!renderer)return
  if(!reduced.matches)elapsed+=dt
  if(phase.value==='fusing'){
    age+=dt
    if(age>=1.7)phase.value='result'
  }
  const t=phase.value==='sources'?0:phase.value==='result'?1:Math.min(1,age/1.7)
  const merge=THREE.MathUtils.smoothstep(t,.12,.68)
  inputs.forEach((src,i)=>{
    const n=inputs.length
    const a=i*2*Math.PI/n+merge*1.25
    const r=n===1?0:(n===2?1.12:1.47)
    const size=(n>3?Math.min(.75,2.3/Math.sqrt(n)):.93)*(1-merge)
    src.visible=size>.001
    src.position.set(Math.cos(a)*r*(1-merge),.68+Math.sin(elapsed*1.55+i)*.05+Math.sin(merge*Math.PI)*.37,Math.sin(a)*r*(1-merge))
    src.rotation.y=elapsed*.48+i+merge*2.6
    src.scale.setScalar(size*(1+.12*Math.sin(t*Math.PI*3)))
  })
  if(product){
    product.visible=t>.52
    product.position.y=.8+.05*Math.sin(elapsed*1.55)
    product.rotation.y=elapsed*.45+(1-merge)*2.4
    product.scale.setScalar(1.32*THREE.MathUtils.smoothstep(t,.52,.83)+.13*Math.sin(THREE.MathUtils.smoothstep(t,.65,1)*Math.PI))
  }
  if(pulse){
    const wave=THREE.MathUtils.clamp((t-.51)/.44,0,1)
    pulse.visible=wave>0 && wave<1
    pulse.scale.setScalar(.25+wave*1.8)
    pulse.material.opacity=(1-wave)*.82
  }
  controls?.update()
  renderer.render(scene,camera)
}
onMounted(()=>{
  if(!canvas.value||!host.value)return
  try{renderer=new THREE.WebGLRenderer({canvas:canvas.value,alpha:true,antialias:true})}
  catch{failed.value=true;return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  camera.position.set(.1,2.8,6.4)
  controls=new OrbitControls(camera,canvas.value)
  controls.target.set(0,.55,0);controls.enableZoom=false;controls.enablePan=false
  controls.minPolarAngle=.5;controls.maxPolarAngle=1.48
  controls.update()
  scene.add(new THREE.HemisphereLight(0xfff0c7,0x706f68,2.05))
  const key=new THREE.DirectionalLight(0xffe8cb,2.7);key.position.set(-3,5,3)
  const rim=new THREE.DirectionalLight(0xa1d4ff,2);rim.position.set(2,3,-4)
  scene.add(key,rim)
  function plinth(top:number,bottom:number,h:number,y:number,color:number){
    const m=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,12),new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.82}))
    m.position.y=y;stage.add(m)
  }
  plinth(2.05,1.9,.18,-.24,0x323a39)
  plinth(2.08,2.05,.045,-.13,0x9e8151)
  plinth(1.99,2.08,.115,-.055,0x53605c)
  const trim=new THREE.Mesh(new THREE.TorusGeometry(1.76,.012,4,12),new THREE.MeshStandardMaterial({color:0xb7a37b}))
  trim.rotation.x=Math.PI/2;trim.position.y=.01;stage.add(trim)
  pulse=new THREE.Mesh(new THREE.TorusGeometry(1,.029,4,24), new THREE.MeshBasicMaterial({color:0xffe2a1,transparent:true,depthWrite:false}))
  pulse.rotation.x=Math.PI/2;pulse.position.y=.07;stage.add(pulse)
  // The local Quaternius mineral accents anchor the forge in the arena's existing art set.
  new GLTFLoader().load(import.meta.env.BASE_URL+'models/runic/Crystal1.glb',({scene:mineral})=>{
    if(disposed){disposeSculpture(mineral);return}
    const box=new THREE.Box3().setFromObject(mineral)
    const scale=.43/box.getSize(new THREE.Vector3()).length()
    const pivot=new THREE.Group()
    mineral.position.sub(box.getCenter(new THREE.Vector3()));pivot.add(mineral)
    pivot.scale.setScalar(scale);pivot.position.set(-1.58,.14,-.56);stage.add(pivot)
    const twin=pivot.clone();twin.position.set(1.64,.11,-.4);twin.rotation.y=2;twin.scale.multiplyScalar(.8);stage.add(twin)
  })
  resize=new ResizeObserver(()=>{
    if(!renderer||!host.value)return
    const w=host.value.clientWidth,h=host.value.clientHeight
    if(!w||!h)return
    const half=Math.max(1.38,2.48*h/w)
    camera.left=-half*w/h;camera.right=-camera.left;camera.top=half;camera.bottom=-half
    camera.near=.1;camera.far=40;camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
  })
  resize.observe(host.value)
  visibility=new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting})
  visibility.observe(host.value)
  rebuild()
  if(props.revision>0)play()
  frame=requestAnimationFrame(tick)
})
onBeforeUnmount(()=>{
  disposed=true
  cancelAnimationFrame(frame);resize?.disconnect();visibility?.disconnect();controls?.dispose()
  disposeSculpture(scene);renderer?.dispose()
})
</script>
<template>
  <figure class="fusion-view">
    <div ref="host" class="forge-stage"><canvas ref="canvas" aria-label="Esculturas rúnicas em 3D. Arraste para girar."/>
      <small v-if="failed">Visualização 3D indisponível neste navegador.</small></div>
    <figcaption><span>{{ caption || 'Selecione as fontes' }}</span>
      <button v-if="result && sources.length && !failed" type="button" class="text-btn" :disabled="phase==='fusing'" @click="play">{{ phase==='result'?'Rever fusão':'Visualizar fusão' }}</button></figcaption>
  </figure>
</template>
<style scoped>
.fusion-view{margin:1rem 0;background:radial-gradient(ellipse at 48% 70%,#303c38,#171d1b 72%);border:1px solid #39443d;border-radius:5px;overflow:hidden}
.forge-stage{position:relative;height:clamp(185px,19vw,245px)}.forge-stage canvas{width:100%;height:100%;display:block;touch-action:none;cursor:grab}.forge-stage canvas:active{cursor:grabbing}.forge-stage small{position:absolute;inset:40% 0;text-align:center}
figcaption{display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:.5rem .8rem;color:#e8dfc7;background:#151b18;font-size:.84rem;min-height:38px}
</style>
