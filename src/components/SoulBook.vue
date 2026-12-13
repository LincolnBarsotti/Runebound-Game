<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { origins, entries, generation, habitats, isEvolution, nameOf, parents, stateOf, type Soul } from '../domain/runes/soul'
import { attackLabels, attackModes } from '../domain/runes/attackCapabilities'
import { powersFor, behaviors } from '../domain/runes/combat'
import { normalizeName } from '../domain/runes/catalog'
import { ELEMENTS,type RuneElement } from '../domain/runes/types'
import RunePreview from './RunePreview.vue'
import RuneLineage from './RuneLineage.vue'
import SoulGlyph from './SoulGlyph.vue'
const props=defineProps<{soul:Soul}>()
const emit=defineEmits<{highlight:[ids:string[]]}>()
const family=ref(''), query=ref(''), status=ref('Conhecidos'), selected=ref('fire')
const attack = ref('')
const families=[...new Set([...entries.values()].map(e=>e.family))].sort((a,b)=>a.localeCompare(b,'pt-BR'))
const filtered=computed(()=>[...entries].filter(([id,e])=>{
  const state=stateOf(props.soul,id)
  return (!family.value||family.value===e.family) && (status.value==='Todos'||(status.value==='Conhecidos'?props.soul.known.includes(id):status.value===state))
    && (!attack.value || (props.soul.known.includes(id) && attackModes(e.id).some(mode => mode === attack.value)))
    && (!query.value || (state!=='Desconhecido' && normalizeName(e.name+' '+e.id).includes(normalizeName(query.value))))
}))
const current=computed(()=>filtered.value.find(([id])=>id===selected.value)??filtered.value[0])
const id=computed(()=>current.value?.[0]??'')
const state=computed(()=>stateOf(props.soul,id.value))
const sheet=computed(()=>current.value?.[1])
const stats=computed(()=>ELEMENTS.includes(id.value as RuneElement)?habitats[id.value as RuneElement]:undefined)
const recipe=computed(()=>props.soul.condensations[id.value]?.map(nameOf).join(' + ') ?? props.soul.forgeSources?.[id.value]?.map(nameOf).join(' + ') ?? props.soul.ternaryDiscoveries?.[id.value]?.map(nameOf).join(' + ') ?? (props.soul.forged.includes(id.value)?parents(id.value).map(nameOf).join(' + '):'Ainda não registrada'))
const branches=computed(()=>[...entries.keys()].filter(k=>origins(props.soul,k).includes(id.value)))
const known=(key:string)=>props.soul.known.includes(key)
watch(id,key=>{if(!known(key))emit('highlight',[])})
function inspect(key:string){
  if(!filtered.value.some(([k])=>k===key)){family.value='';attack.value='';query.value='';status.value='Conhecidos'}
  selected.value=key
}
</script>
<template><section class="panel book">
  <header><h2>Grimório Rúnico</h2><p>{{ soul.known.length }} registros conhecidos · {{ entries.size }} identidades</p></header>
  <div class="form-row"><label>Família<select v-model="family"><option value="">Todas</option><option v-for="f in families" :key="f">{{ f }}</option></select></label>
  <label>Estado<select v-model="status"><option v-for="s in ['Conhecidos','Todos','Desconhecido','Avistado','Descoberto','Na alma']" :key="s">{{ s }}</option></select></label>
  <label>Tipo de ataque<select v-model="attack"><option value="">Todos</option><option v-for="(label, mode) in attackLabels" :key="mode" :value="mode">{{ label }}</option></select></label>
  <label>Busca<input v-model="query" placeholder="Nome ou identificador"></label></div>
  <label v-if="current">Ficha<select :value="id" @change="selected=($event.target as HTMLSelectElement).value"><option v-for="[key,e] in filtered" :value="key" :key="key">{{ stateOf(soul,key)==='Desconhecido'?'?':e.name }} · {{ e.family }} · {{ e.id }}</option></select></label>
  <p v-else>Nenhum registro neste filtro.</p>
  <article v-if="sheet"><header><SoulGlyph v-if="state!=='Desconhecido'" :id="id"/><h3>{{ state==='Desconhecido'?'?':sheet.name }}</h3><span>{{ state }}</span></header>
  <RunePreview v-if="state!=='Desconhecido'" :spell="sheet" :rune-id="id"/>
  <dl><dt>Identificador</dt><dd>{{ sheet.id }}</dd><dt>Família</dt><dd>{{ sheet.family }}</dd>
  <template v-if="soul.known.includes(id)"><dt>Categoria</dt><dd>{{ ELEMENTS.includes(id as RuneElement)?'Primordial':isEvolution(id)?'Evolutiva':sheet.category==='Primordial'?'Derivado primordial':'Derivado · '+sheet.category }}</dd>
  <dt>Geração</dt><dd>{{ generation(id) }}ª</dd><dt>Receita descoberta</dt><dd>{{ ELEMENTS.includes(id as RuneElement)?'Origem primordial':recipe }}</dd>
  <dt>Presente na alma</dt><dd>{{ soul.owned.includes(id)?'Sim':'Não' }}</dd><dt>Vantagem / Fraqueza</dt><dd>{{ stats?stats[0]+' / '+stats[1]:'A definir' }}</dd>
  <dt>Terreno favorável</dt><dd>{{ stats?.[2]??(sheet.name==='Vapor'?'Campo de vapor':'A definir') }}</dd>
  <dt>Ataques compatíveis</dt><dd>{{ attackModes(sheet.id).map(mode => attackLabels[mode]).join(' · ') || 'Sem ataque direto' }}</dd>
  <dt>Poderes disponíveis</dt><dd>{{ powersFor(sheet).map(p=>p.label===behaviors[p.move]?p.label:p.label+' ('+behaviors[p.move]+')').join(' · ') }}</dd><dt>Derivações possíveis</dt><dd><button v-for="k in branches.filter(known)" :key="k" type="button" class="text-btn" @click="inspect(k)">{{ nameOf(k) }}</button><span v-if="!branches.some(known)">Nenhuma conhecida</span> · {{ branches.length }} no catálogo</dd></template></dl>
  <RuneLineage v-if="known(id)" :soul="soul" :id="id" @inspect="inspect" @highlight="emit('highlight',$event)"/>
  </article>
</section></template>

