<script setup lang="ts">
import { computed, ref } from 'vue'
import { geometries, outline, rings, type Formula, type Geometry } from '../domain/runes/formula'
import { ELEMENT_LABEL } from '../domain/runes/config'
import type { Rune } from '../domain/runes/types'
const f = defineModel<Formula>({ required: true })
const props = defineProps<{ runes: Rune[]; error: string; summary: string; ready: boolean }>()
const emit = defineEmits<{ cast: [] }>()
const picked = ref(0)
const connecting = ref(false)
function chooseNode(id: number) {
  if (connecting.value && vertex.value && id !== picked.value) {
    vertex.value.to = id
    connecting.value = false
  } else {
    picked.value = id
    connecting.value = false
  }
}
let sequence = 0
const vertex = computed(() => f.value.vertices.find(v => v.id === picked.value))
const available = computed(() => props.runes.filter(r => r.state !== 'transferred'))
const unused = computed(() => available.value.filter(r => r.id !== f.value.core && !f.value.vertices.some(v => v.runeId === r.id)))
const glyph = computed(() => f.value.geometry ? outline(f.value.geometry).map(([x,y]) => [120+x!*64,100+y!*64].join(',')).join(' ') : '')
function label(id: string) {
  const r = available.value.find(r => r.id === id)
  return r ? r.name ?? ELEMENT_LABEL[r.element] : 'Vazio'
}
function position(id: number) {
  const index = f.value.vertices.findIndex(v => v.id === id)
  if (index < 0) return { x: 120, y: 100 }
  const angle = -Math.PI/2 + index * 2*Math.PI / f.value.vertices.length
  return { x: 120 + 64*Math.cos(angle), y: 100 + 64*Math.sin(angle) }
}
function addVertex() {
  const rune = unused.value[0]
  if (!rune) return
  connecting.value = false
  picked.value = ++sequence
  f.value.vertices.push({ id: sequence, runeId: rune.id, to: 0, link: 'mix' })
}
function removeVertex(id: number) {
  f.value.vertices = f.value.vertices.filter(v => v.id !== id)
  for (const v of f.value.vertices) if (v.to === id) v.to = null
  connecting.value = false
  picked.value = 0
}
</script>
<template>
  <section class="formula-panel">
    <h2>Editor de fórmula</h2>
    <div class="formula-grid">
      <div class="diagram">
        <svg viewBox="0 0 240 200" aria-label="Estrutura da fórmula">
          <circle v-for="(_, i) in f.rings" :key="i" cx="120" cy="100" :r="76+i*8" class="ring"/>
          <polyline :points="glyph" class="outline"/>
          <line v-for="v in f.vertices.filter(v => v.to !== null)" :key="v.id" :x1="position(v.id).x" :y1="position(v.id).y" :x2="position(v.to!).x" :y2="position(v.to!).y" :class="{ boost: v.link==='boost' }"/>
          <g v-for="node in [{id:0,runeId:f.core}, ...f.vertices]" :key="node.id" :transform="'translate('+position(node.id).x+' '+position(node.id).y+')'" role="button" tabindex="0" :aria-label="(node.id ? 'Vértice ' : 'Núcleo ') + label(node.runeId)" @click="chooseNode(node.id)" @keydown.enter="chooseNode(node.id)" @keydown.space.prevent="chooseNode(node.id)">
            <circle r="10" :class="{ chosen: picked===node.id }"/><text y="23">{{ label(node.runeId) }}</text>
          </g>
        </svg>
        <button class="ghost" :disabled="!unused.length" @click="addVertex">+ Vértice</button>
      </div>
      <div class="inspector">
        <label v-if="!vertex">Núcleo<select v-model="f.core" aria-label="Núcleo"><option value="">Sem núcleo</option><option v-for="r in available.filter(r=>!f.vertices.some(v=>v.runeId===r.id))" :key="r.id" :value="r.id">{{ label(r.id) }}</option></select></label>
        <template v-else>
          <label>Elemento do vértice<select v-model="vertex.runeId"><option v-for="r in [ ...unused, ...available.filter(r=>r.id===vertex!.runeId) ]" :key="r.id" :value="r.id">{{ label(r.id) }}</option></select></label>
          <button class="ghost" @click="connecting=!connecting">{{ connecting ? 'Cancelar ligação' : 'Ligar no diagrama' }}</button>
          <small v-if="connecting">Selecione o núcleo ou outro vértice no diagrama.</small>
          <label>Conectar a<select v-model="vertex.to"><option :value="null">Desconectado</option><option :value="0">Núcleo</option><option v-for="v in f.vertices.filter(v=>v.id!==picked)" :key="v.id" :value="v.id">{{ label(v.runeId) }}</option></select></label>
          <label>Interação<select v-model="vertex.link"><option value="mix">Fundir elementos</option><option value="boost">Amplificar o núcleo</option></select></label>
          <button class="ghost" @click="removeVertex(vertex.id)">Remover vértice</button>
        </template>
        <label>Geometria<select v-model="f.geometry"><option value="">Sem geometria</option><option v-for="(g,key) in geometries" :key="key" :value="key">{{ g[0] }} · {{ g[1] }}</option></select></label>
        <small v-if="f.geometry">{{ geometries[f.geometry as Geometry][2] }}</small>
        <div v-for="(_,i) in f.rings" :key="i" class="ring-row"><select v-model="f.rings[i]" :aria-label="'Anel '+(i+1)"><option v-for="(name,key) in rings" :key="key" :value="key">{{ name }}</option></select><button class="ghost" :aria-label="'Remover anel '+(i+1)" @click="f.rings.splice(i,1)">×</button></div>
        <button class="ghost" :disabled="f.rings.length>=2" @click="f.rings.push('stabilize')">+ Anel</button>
      </div>
    </div>
    <p v-if="summary">{{ summary }}</p>
    <p v-if="error" role="status">{{ error }}</p>
    <button class="primary" :disabled="!!error || !ready" @click="emit('cast')">Conjurar fórmula</button>
  </section>
</template>
<style scoped>
.formula-panel{margin-top:1.5rem}.formula-panel h2{font-size:1.6rem}.formula-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.8rem}
.diagram{background:radial-gradient(ellipse,#292c26,#151814);border:1px solid var(--line);align-self:start;text-align:center;padding-bottom:.5rem}.diagram svg{width:100%;display:block}
svg circle,svg line,svg polyline{stroke:#d5af70;fill:none;stroke-width:1.5}svg .outline{stroke:#6b8e87}svg .ring{stroke:#ae9560;stroke-dasharray:3 3}svg .boost{stroke-dasharray:4 2}
svg g{cursor:pointer}svg g circle{fill:#433b30}svg .chosen{fill:#e7b75f}svg text{text-anchor:middle;fill:white;font:11px sans-serif;paint-order:stroke;stroke:#24241e;stroke-width:3px}
.inspector{display:grid;gap:.4rem;align-content:start}.inspector select{width:100%;min-width:0}.ring-row{display:flex}.formula-panel p,.inspector small{color:var(--muted);font-size:.86rem}
</style>
