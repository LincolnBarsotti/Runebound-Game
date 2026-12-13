<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { components, entries, equipSoul, evolve, evolutionResult, isEvolution, fusionOptions, fuse, level, loadSoul, meditateOnTarget, nameOf, parents, receive, releaseRune, runeLevel, saveSoul, study, studyCost, learned, train, techniquesFor, type Technique, type Move } from './domain/runes/soul'
import { evolutionCost, spiritualCapacity, victoryMP } from './domain/runes/evolution'
import { powersFor, resolvePower, behaviors } from './domain/runes/combat'
import { createRune } from './domain/runes/factory'
import { attackLabels, isStrike } from './domain/runes/attackCapabilities'
import type { Strike } from './domain/runes/melee'
import RuneWorkbench from './components/RuneWorkbench.vue'
import ArenaBindings from './components/ArenaBindings.vue'
import SoulBook from './components/SoulBook.vue'
import FusionView from './components/FusionView.vue'
import SoulGlyph from './components/SoulGlyph.vue'
import { slots, keyLabel, loadControls, type Action } from './components/arenaControls'
const recipeMatches=ref<string[]>([])
const soul=ref(loadSoul())
watch(soul,s=>saveSoul(s),{deep:true,flush:'post'})
const message=ref('')
const first=ref('fire'),second=ref('water'),third=ref(''),variant=ref(0)
watch(()=>[...soul.value.owned], ids=>{
  if(!ids.includes(first.value)) first.value=ids[0]??''
  if(!ids.includes(second.value)||second.value===first.value) second.value=ids.find(k=>k!==first.value)??''
},{immediate:true})
const acceptsThird=computed(()=>level(soul.value)>=2 && first.value && second.value && first.value!==second.value)
watch([acceptsThird,first,second,()=>soul.value.owned.join('/')],()=>{
  if(!acceptsThird.value || !soul.value.owned.includes(third.value) || third.value===first.value || third.value===second.value)third.value=''
})
const variants=computed(()=>fusionOptions(soul.value,[first.value,second.value,third.value].filter(Boolean)))
watch([first,second,third],()=>{variant.value=0})
function variantLabel(id:string,index:number) {
  const label=soul.value.known.includes(id) ? nameOf(id) : 'Variação '+(index+1)+' · por descobrir'
  const recipe=third.value ? components(id) : parents(id)
  return label+' · '+recipe.map(key=>soul.value.known.includes(key)?nameOf(key):'?').join(' + ')
}
const result=computed(()=>variants.value[variant.value])
const full=computed(()=>soul.value.owned.length>=soul.value.capacity)
const studyChoices=computed(()=>[...entries.keys()].filter(id=>!soul.value.owned.includes(id) && (soul.value.known.includes(id)||(!isEvolution(id)&&!parents(id).length&&(id===components(id)[0]||components(id).every(e=>soul.value.known.includes(e)))))))
const requiredMP=computed(()=>evolutionCost(soul.value.soulLevel))
const evolvedRune=computed(()=>evolutionResult(soul.value))
const forgeRevision=ref(0)
const evolutionRevision=ref(0)
const lastEvolution=ref<{sources:string[];result:string}>()
watch(()=>soul.value.owned.join('/'),()=>{
  if(soul.value.owned.length!==1 || soul.value.owned[0]!==lastEvolution.value?.result) lastEvolution.value=undefined
})
function evolveSoul(){
  const sources=[...soul.value.owned]
  const error=evolve(soul.value)
  if(!error){
    active.value=0
    lastEvolution.value={sources,result:soul.value.owned[0]!}
    evolutionRevision.value++
  }
  message.value=error||'Alma evoluída. '+nameOf(soul.value.owned[0]!)+' está equipada no primeiro espaço.'
}
function discover(id:string){
  if(!soul.value.seen.includes(id))soul.value.seen.push(id)
  if(!soul.value.known.includes(id))soul.value.known.push(id)
}
function simulateCombat(){
  soul.value.spiritualMP+=victoryMP
  message.value='Combate simulado. +'+victoryMP+' MP espiritual.'
}
const scholar=ref('')
watch(studyChoices,ids=>{if(!ids.includes(scholar.value)) scholar.value=ids[0]??''},{immediate:true})
function craft(){
  const error=fuse(soul.value,first.value,second.value,third.value,variant.value)
  if(!error) forgeRevision.value++
  message.value=error||nameOf(result.value!)+' ocupa um novo espaço. As fontes continuam na alma.'
}
function remove(id:string){releaseRune(soul.value,id);message.value=nameOf(id)+' removida da alma. A ficha permanece no Grimório.'}
const active=ref(0),pulse=ref(0),busy=ref(false),ready=ref(false),mana=ref(60)
const defeats=ref(0)
const vitality=ref(100), targetLife=ref(60)
function changeElement(index:number,id:string){
  equipSoul(soul.value,index,id,id ? resolvePower(entries.get(id)!,soul.value.arsenal[index]?.move).move : 'projectile')
}
function meditateTarget(){
  if(!observed.value || busy.value) return
  message.value=meditateOnTarget(soul.value,enemyId.value)||'Meditação concluída. Runa absorvida.'
}
const controls=ref(loadControls())
const equipped=computed(()=>soul.value.arsenal[active.value])
const arena = ref<InstanceType<typeof RuneWorkbench>>()
const techniqueLabels = { ...attackLabels, sword:'Curto · Espada', punch:'Curto · Punho', kick:'Curto · Chute', support:'Utilidade' }
const shot=ref<{id:string;move:Move;rank:number;strike?:Strike;technique?:Technique}>()
const displayed=computed(()=>soul.value.owned.map(id=>createRune({id,seed:id,element:components(id)[0]!,ownerId:'player-demo',origin:'innate'})))
function castFeedback(text:string) {
  message.value=text
  arena.value?.notify(text)
}
function selectSlot(index:number) {
  active.value=index
  arena.value?.focus()
}
function cast(){
  if(!ready.value||busy.value)return
  const slot=equipped.value
  if(!slot||!soul.value.owned.includes(slot.id)){castFeedback('Equipe uma runa neste espaço do Arsenal.');return}
  if(!slot.technique || !learned(soul.value,slot)){castFeedback('Treine esta modalidade no Arsenal Rúnico.');return}
  const rangeError=arena.value?.rangeError(slot.technique)
  if(rangeError){castFeedback(rangeError);return}
  const strike=slot.technique!=='support' && isStrike(slot.technique) ? slot.technique : undefined
  if(mana.value<10){castFeedback('Medite para recuperar MP.');return}
  busy.value=true;mana.value-=10;shot.value={...slot,strike,rank:runeLevel(soul.value,slot.id)};pulse.value++
}
function shortcut(a:Action){
  if(a==='recharge')mana.value=Math.min(60,mana.value+20)
  else if(a==='cast')cast()
  else if(a==='slot1'||a==='slot2'||a==='slot3')active.value=Number(a.slice(-1))-1
}
const encounters=['RUN-0241','RUN-0249','RUN-0153','RUN-0398','RUN-0001','RUN-0033']
const encounterIndex=ref(0), observation=ref(0),observed=ref(false),victory=ref(false)
const enemyId=computed(()=>encounters[encounterIndex.value%encounters.length]!)
function observe(){
  if(!ready.value||busy.value)return
  observation.value++;observed.value=true
  if(!soul.value.seen.includes(enemyId.value))soul.value.seen.push(enemyId.value)
}
function hit(damage:number){
  if(!observed.value||victory.value)return
  targetLife.value=Math.max(0,targetLife.value-damage)
  if(!targetLife.value){ victory.value=true;soul.value.points++;soul.value.spiritualMP+=victoryMP;message.value='Vitória. +1 ponto de alma e +'+victoryMP+' MP espiritual.' }
}
function affectPlayer(amount:number){
  vitality.value=Math.max(0,Math.min(100,vitality.value+amount))
  if(!vitality.value){defeats.value++;vitality.value=100;message.value='Retorno à vila. Vitalidade restaurada.';nextEnemy()}
}
function nextEnemy(){targetLife.value=60;encounterIndex.value++;observed.value=false;victory.value=false}
</script>
<template><main class="soul-lab">
  <header class="topbar"><a class="brand" href="#">Runebound <span>/ Vale das Sete Runas</span></a><span>Nível {{ level(soul) }} · {{ soul.points }} pontos de alma</span></header>
  <section class="overworld" aria-label="Mundo de Runebound">
    <RuneWorkbench ref="arena" :mana="mana" :vitality="vitality" :equipped="equipped?.id??''" :active="active"
      :loadout="soul.arsenal.map(s=>s?nameOf(s.id):'Vazio')" :ranks="Object.fromEntries(soul.owned.map(id=>[id,runeLevel(soul,id)]))"
      @spend="mana-=10" @discover="discover" @reward="soul.points++;soul.spiritualMP+=victoryMP" :technique="shot?.technique" :runes="displayed" :pulse="pulse" :spell="shot && entries.get(shot.id)" :move-type="shot?.move" :strike="shot?.strike" :rank="shot?.rank" :enemy-spell="entries.get(enemyId)" :observation="observation" :engaged="observed && !victory" :defeats="defeats" :controls="controls" @ready="ready=true" @cast="cast()" @shortcut="shortcut" @busy="busy=$event" @hit="hit" @vitality="affectPlayer"/>
  </section>
  <div class="workspace" id="laboratorio">
    <section class="panel vessel"><header><h2>Receptáculo da Alma</h2><p>{{ soul.owned.length }} / {{ soul.capacity }} espaços ocupados</p></header>
      <div class="stones"><div v-for="id in soul.owned" :key="id" class="stone" :class="{compatible:recipeMatches.includes(id)}"><SoulGlyph :id="id"/><strong>{{ nameOf(id) }}</strong><small v-if="recipeMatches.includes(id)">Compatível com a receita</small><small>Runa · Nv. {{ runeLevel(soul,id) }}</small><button class="text-btn" :aria-label="'Liberar '+nameOf(id)" @click="remove(id)">Liberar</button></div>
      <div v-for="i in soul.capacity-soul.owned.length" :key="'empty'+i" class="stone empty">Espaço livre</div></div>
      <details><summary>Estudo e herança</summary><label>Estudar runa<select v-model="scholar"><option v-for="id in studyChoices" :key="id" :value="id">{{ nameOf(id) }} · {{ studyCost(id) }} ponto(s)</option></select></label>
      <button class="ghost" :disabled="full||!scholar||soul.points<studyCost(scholar)" @click="message=study(soul,scholar)||'Runa estudada e armazenada.'">Estudar</button>
      <button class="ghost" :disabled="full||soul.known.includes('RUN-0034')" @click="message=receive(soul,'RUN-0034')||'Herança recebida.'">Receber herança · Calor</button></details>
    </section>
    <section class="panel crucible"><header><h2>Fusão elemental</h2><p>{{ level(soul)>=2?'Combine duas ou três runas presentes na alma.':'Combine duas runas. A terceira fonte é desbloqueada no nível 2.' }}</p></header>
      <p>Uma runa pode ocupar o lugar de um ancestral da sua árvore. Cada fonte preenche um ingrediente da receita.</p>
      <FusionView :sources="[first,second,third].filter(Boolean)" :result="result" :known="!!result && soul.known.includes(result)" :revision="forgeRevision"/>
      <div class="form-row"><label>Primeira runa<select v-model="first"><option v-for="id in soul.owned" :value="id" :key="id">{{ nameOf(id) }}</option></select></label>
      <label>Segunda runa<select v-model="second"><option v-for="id in soul.owned" :key="id" :value="id" :disabled="id===first">{{ nameOf(id) }}</option></select></label>
      <label v-if="level(soul)>=2">Terceira runa<select v-model="third" :disabled="!acceptsThird"><option value="">Nenhuma · fusão dupla</option><option v-for="id in soul.owned.filter(id=>id!==first && id!==second)" :key="id" :value="id">{{ nameOf(id) }}</option></select></label></div>
      <label v-if="variants.length>1">Variação da composição<select v-model="variant"><option v-for="(id,i) in variants" :value="i" :key="id">{{ variantLabel(id,i) }}</option></select></label>
      <p>{{ full?'Receptáculo cheio. Evolua a alma ou libere um espaço.':result && soul.owned.includes(result)?'O resultado já está na alma.':result && soul.forged.includes(result)?nameOf(result):'Experimente a combinação para identificar o resultado.' }}</p>
      <button class="primary" :disabled="full||!first||!second||first===second||!!(result&&soul.owned.includes(result))" @click="craft">Fundir runas</button>
    </section>
  </div>
  <section class="panel evolution"><header><h2>Fusão evolutiva</h2><p>Nível {{ soul.soulLevel }} → {{ soul.soulLevel+1 }} · {{ soul.capacity }} → {{ spiritualCapacity(soul.soulLevel+1) }} espaços</p></header>
    <p>{{ soul.owned.length }} / {{ soul.capacity }} runas na alma · {{ soul.spiritualMP }} / {{ requiredMP }} MP espiritual</p>
    <FusionView v-if="full || lastEvolution" class="evolution-model" :sources="lastEvolution?.sources ?? soul.owned" :result="lastEvolution?.result ?? evolvedRune" :known="true" :revision="evolutionRevision"/>
    <progress :value="soul.spiritualMP" :max="requiredMP" aria-label="MP para evolução"></progress>
    <p v-if="full && evolvedRune">Condensar {{ soul.owned.map(nameOf).join(' + ') }} em <strong>{{ nameOf(evolvedRune) }}</strong>. A runa resultante ocupará um espaço e será equipada. As fichas das fontes ficam no Grimório.</p>
    <p v-else>Preencha os espaços livres por estudo, absorção ou fusão elemental.</p>
    <button class="primary" :disabled="!full||soul.spiritualMP<requiredMP||busy" @click="evolveSoul">Evoluir a alma · {{ requiredMP }} MP</button>
    <button class="ghost" :disabled="busy" @click="simulateCombat">Simular combate · +{{ victoryMP }} MP espiritual</button>
  </section>
  <p class="feedback" role="status">{{ message || 'Vença encontros ou simule combate para acumular MP espiritual.' }}</p>
  <section class="combat" id="arsenal"><div class="panel arsenal"><header><h2>Arsenal Rúnico</h2><p>Vitalidade {{ vitality }} / 100 · {{ mana }} / 60 MP de combate · 10 MP por uso. Selecione o espaço e clique no mundo em modo Combate.</p></header>
    <div v-for="(slot,i) in soul.arsenal" :key="i" class="arm-slot"><label>Espaço {{ i+1 }}<select :value="slot?.id??''" @change="changeElement(i,($event.target as HTMLSelectElement).value)"><option value="">Vazio</option><option v-for="id in soul.owned" :value="id" :key="id">{{ nameOf(id) }}</option></select></label>
    <label>Manifestação<select :value="slot?.move??'projectile'" :disabled="!slot" @change="slot && equipSoul(soul,i,slot.id,($event.target as HTMLSelectElement).value as Move)"><option v-for="p in slot ? powersFor(entries.get(slot.id)!) : []" :value="p.move" :key="p.move">{{ p.label }}</option></select></label><label>Tipo de ataque<select :value="slot?.technique" :disabled="!slot" @change="slot && equipSoul(soul,i,slot.id,slot.move,($event.target as HTMLSelectElement).value as Technique)"><option v-for="mode in slot ? techniquesFor(slot.id,slot.move) : []" :key="mode" :value="mode">{{ techniqueLabels[mode] }}</option></select></label>
    <button v-if="slot && !learned(soul,slot)" class="ghost" @click="train(soul,slot)">Treinar {{ techniqueLabels[slot.technique!] }}</button>
    <button class="ghost" :disabled="!slot" :aria-pressed="active===i" @click="selectSlot(i)">{{ active===i?'Selecionado':'Selecionar' }} · {{ keyLabel(controls[slots[i]!]) }}</button>
    <small v-if="slot">{{ behaviors[slot.move] }} · {{ learned(soul,slot)?'Treinado':'A treinar' }}</small></div>
    <button class="ghost" @click="shortcut('recharge')">Meditar +20 MP</button>
    <details><summary>Encontro de treino</summary><button class="ghost" :disabled="busy||!ready||victory" @click="observe">Observar magia do alvo</button>
      <small v-if="observed && full">Libere um espaço para absorver a runa.</small>
      <p v-if="observed">{{ nameOf(enemyId) }} · {{ victory?'Alvo vencido':'Vida '+targetLife+' / 60 · Medite sobre a magia observada para absorvê-la.' }}</p>
      <button v-if="observed" class="ghost" :disabled="busy||full||soul.owned.includes(enemyId)" @click="meditateTarget">Meditar e absorver · 0 MP</button>
      <button class="ghost" :disabled="busy" @click="nextEnemy">Próximo alvo</button></details></div>
  </section>
  <ArenaBindings v-model="controls"/><SoulBook :soul="soul" @highlight="recipeMatches=$event"/>
</main></template>
<style>
.soul-lab header p,.soul-lab small,.soul-lab dt{color:var(--muted)}.soul-lab h2{margin:0;font-size:1.55rem}.soul-lab .workspace{align-items:stretch}.soul-lab .panel{border-radius:5px}.soul-lab small{display:block;margin:.8rem 0}.soul-lab details{margin-top:1rem}.soul-lab summary,.text-btn{cursor:pointer}.soul-lab details[open]>summary{margin-bottom:1rem}.soul-lab button:disabled{opacity:.42;cursor:not-allowed}
.stones{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:.5rem;margin:1rem 0}.stone{display:grid;justify-items:center;align-content:center;min-height:105px;border:1px solid var(--line);background:#151917;padding:.35rem;text-align:center}.stone.compatible{border-color:#9fe2be;background:#21382c}.stone strong{font-size:.85rem}.empty{border-style:dashed;color:var(--muted);font-size:.75rem}.text-btn{border:0;background:none;color:var(--gold);text-decoration:underline}.form-row,.arm-slot{display:flex;gap:.6rem;align-items:end;flex-wrap:wrap}.form-row label,.arm-slot label{flex:1;min-width:85px}.arm-slot{margin:1rem 0}.book{margin:1.5rem 0}.book article{margin-top:1rem;border-top:1px solid var(--line)}.book article header{display:flex;align-items:center;gap:.8rem}.book dl{display:grid;grid-template-columns:minmax(115px,30%) 1fr;gap:.5rem}.book dd{margin:0}.book label{display:block}.soul-lab .combat .scene-card canvas{position:absolute;inset:0;min-height:0}.soul-lab .feedback{min-height:44px}.soul-lab .ghost{margin-top:.3rem}
.evolution{margin-top:1.4rem}.evolution progress{width:min(100%,28rem);accent-color:var(--gold)}.evolution button{margin-right:.5rem}
.evolution-model{max-width:680px}
</style>
