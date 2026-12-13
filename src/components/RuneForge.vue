<script setup lang="ts">
import { computed, ref } from 'vue'
import { VueFlow, Background, Controls, Position, addEdge, type Connection, type Edge, type Node } from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { craftRune, previewCraft } from '../domain/runes/crafting'
import { ELEMENT_LABEL } from '../domain/runes/config'
import type { Rune } from '../domain/runes/types'

const props = defineProps<{ runes: Rune[]; ownerId: string; circle: number }>()
const emit = defineEmits<{ created: [Rune] }>()
const name = ref('Nova inscrição')
const message = ref('')
const weights = ref<Record<string, number>>({})
const output = 'forge-output'
const available = computed(() => props.runes.filter(r => r.ownerId === props.ownerId && r.state !== 'transferred'))
const label = (r: Rune) => r.name ?? ELEMENT_LABEL[r.element]
const source = (r: Rune, index: number): Node => ({
  id: r.id, type: 'input', position: { x: 0, y: index * 72 }, sourcePosition: Position.Right,
  data: { label: label(r) }, deletable: false,
})
const first = available.value.slice(0, 2)
const nodes = ref<Node[]>([...first.map(source), { id: output, type: 'output', position: { x: 245, y: 38 },
  targetPosition: Position.Left, data: { label: 'Nova runa' }, deletable: false }])
const edges = ref<Edge[]>(first.map(r => ({ id: 'link-' + r.id, source: r.id, target: output })))
const remaining = computed(() => available.value.filter(r => !nodes.value.some(n => n.id === r.id)))
const parts = computed(() => edges.value.flatMap(e => {
  const rune = available.value.find(r => r.id === e.source)
  return rune && e.target === output ? [{ rune, weight: weights.value[rune.id] ?? 1 }] : []
}))
const preview = computed(() => previewCraft(parts.value, props.ownerId))
function connect(c: Connection) {
  if (c.target === output && available.value.some(r => r.id === c.source))
    edges.value = addEdge(c, edges.value)
}
function addSource(event: Event) {
  const select = event.target as HTMLSelectElement
  const rune = remaining.value.find(r => r.id === select.value)
  if (!rune) return
  nodes.value.push(source(rune, nodes.value.length - 1))
  edges.value.push({ id: 'link-' + rune.id, source: rune.id, target: output })
  select.value = ''
}
function forge() {
  const rune = craftRune(parts.value, props.ownerId, name.value, props.circle)
  if (!rune) return
  emit('created', rune)
  message.value = '“' + rune.name + '” adicionada ao acervo.'
}
</script>

<template>
  <section class="panel forge">
    <h2>Forja de runas</h2>
    <p>Conecte pelo menos duas fontes à nova runa. Selecione uma ligação e pressione Delete para desfazê-la.</p>
    <label>Adicionar fonte do acervo
      <select @change="addSource"><option value="">Escolher runa…</option>
        <option v-for="r in remaining" :key="r.id" :value="r.id">{{ label(r) }} · potência {{ r.power }} · {{ r.id.slice(-6) }}</option>
      </select>
    </label>
    <div class="forge-canvas">
      <VueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view color-mode="dark" :delete-key-code="['Backspace', 'Delete']" @connect="connect">
        <Background /><Controls />
      </VueFlow>
    </div>
    <div class="forge-options">
      <div>
        <h3>Influência das fontes</h3>
        <label v-for="p in parts" :key="p.rune.id">{{ label(p.rune) }} · peso {{ p.weight }}
          <input type="range" min="1" max="5" :value="p.weight" @input="weights[p.rune.id] = Number(($event.target as HTMLInputElement).value)" />
        </label>
      </div>
      <div>
        <label>Nome da nova runa<input v-model="name" maxlength="48" /></label>
        <p v-if="preview">{{ preview.reaction.name }} · Grau {{ preview.grade }}<br>
          Potência {{ preview.power }} · Estabilidade {{ preview.stability }} · Ressonância {{ preview.resonance }}</p>
        <p v-else>Conecte duas runas distintas para ver os atributos.</p>
        <p v-if="preview && circle < preview.reaction.circle">Requer círculo {{ preview.reaction.circle }}.</p>
        <button class="primary" :disabled="!preview || circle < preview.reaction.circle || !name.trim()" @click="forge">Criar no acervo</button>
        <p role="status">{{ message }}</p>
      </div>
    </div>
    <small>Os atributos usam a média ponderada. A fonte de maior peso define o elemento. Em caso de empate, vale a primeira ligação. As fontes permanecem no acervo.</small>
  </section>
</template>
<style scoped>
.forge { margin-top: 24px }
.forge-canvas { height: 300px; margin: 16px 0; background: #171916; border: 1px solid var(--line) }
.forge-options { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,240px),1fr)); gap: 24px }
.forge label { display: block }
.forge input[type=range] { height: 24px; accent-color: var(--gold) }
.forge small { color: var(--muted) }
</style>
