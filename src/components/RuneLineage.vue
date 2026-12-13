<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {entries,nameOf,type Soul} from '../domain/runes/soul'
import {forgeRecipes,ingredientOptions,lineageGraph} from '../domain/runes/lineage'

const props=defineProps<{soul:Soul;id:string}>()
const emit=defineEmits<{inspect:[id:string]; highlight:[ids:string[]]}>()
const recipes=computed(()=>forgeRecipes(props.id))
const choice=ref(0)
watch(()=>props.id,()=>{choice.value=0},{flush:'sync'})
const ingredients=computed(()=>recipes.value[choice.value]?.ingredients??[])
const slots=computed(()=>ingredientOptions(props.soul,props.id,ingredients.value))
const matches=computed(()=>new Set(slots.value.flatMap(s=>s.candidates)))
watch(matches, ids=>emit('highlight',[...ids]),{immediate:true})
const known=(id:string)=>props.soul.known.includes(id)
const label=(id:string)=>known(id)?nameOf(id):'Por descobrir'
const graph=computed(()=>{
  const {rows,edges}=lineageGraph(props.soul,props.id)
  const width=Math.max(...rows.map(row=>row.length))*184+64
  const nodes=rows.flatMap((row,level)=>row.map((id,i)=>({
    id,x:(width-row.length*184)/2+i*184+8,y:16+level*98,level,
  })))
  const positions=new Map(nodes.map(n=>[n.id,n]))
  const paths=edges.map(({from,to})=>{
    const a=positions.get(from)!, b=positions.get(to)!
    const x=a.x+84,y=a.y+54,endX=b.x+84,endY=b.y-3
    const side=x<=width/2?14:width-14
    const path=b.level===a.level+1
      ? 'M '+x+' '+y+' C '+x+' '+(y+22)+' '+endX+' '+(endY-22)+' '+endX+' '+endY
      : 'M '+x+' '+y+' v 11 H '+side+' V '+(endY-14)+' H '+endX+' V '+endY
    return {from,to,path,active:to===props.id&&ingredients.value.includes(from)}
  })
  return {width,height:rows.length*98,nodes,paths}
})
</script>
<template>
<section class="lineage" aria-label="Árvore de linhagem">
  <h3>Árvore de linhagem</h3>
  <label v-if="recipes.length">Receita de {{ nameOf(id) }}
    <select v-model="choice"><option v-for="(r,i) in recipes" :key="r.label" :value="i">{{ r.label }} · {{ r.ingredients.map(label).join(' + ') }}</option></select>
  </label>
  <p v-if="ingredients.length===3 && soul.soulLevel<2">A fusão tripla é liberada no nível 2 da alma.</p>
  <div v-if="slots.length" class="slots">
    <div v-for="s in slots" :key="s.ingredient">
      <strong>{{ label(s.ingredient) }}</strong>
      <span v-for="id in s.candidates" :key="id" class="candidate">{{ nameOf(id) }} · {{ id===s.ingredient?'ingrediente':'substituto' }}</span>
      <small v-if="!s.candidates.length">Sem runa compatível no receptáculo</small>
    </div>
  </div>
  <p v-if="slots.length">Cada runa do receptáculo pode ocupar um único ingrediente por fusão.</p>
  <div class="viewport" tabindex="0" aria-label="Linhagem completa, dos primordiais à runa selecionada">
    <div class="drawing" :style="{width:graph.width+'px',height:graph.height+'px'}">
      <svg :width="graph.width" :height="graph.height" aria-hidden="true">
        <defs><marker id="lineage-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#c3ad79"/></marker></defs>
        <path v-for="e in graph.paths" :key="e.from+'/'+e.to" :d="e.path" fill="none" :stroke="e.active?'#f1c66f':'#847b63'" :stroke-width="e.active?2.5:1.25" marker-end="url(#lineage-arrow)"/>
      </svg>
      <button v-for="n in graph.nodes" :key="n.id" type="button" :disabled="!known(n.id)||n.id===id"
        :class="{focus:n.id===id,compatible:matches.has(n.id)}" :style="{left:n.x+'px',top:n.y+'px'}"
        @click="emit('inspect',n.id)">
        <strong>{{ label(n.id) }}</strong><small>{{ matches.has(n.id)?'Compatível na alma':known(n.id)?entries.get(n.id)?.id:'?' }}</small>
      </button>
    </div>
  </div>
</section>
</template>
<style scoped>
.lineage{min-width:0;margin-top:1rem}
.slots{display:flex;flex-wrap:wrap;gap:.6rem;margin:.8rem 0}
.slots>div{flex:1 1 10rem;display:grid;align-content:start;gap:.35rem;padding:.7rem;border:1px solid #746648}
.candidate{color:#9fe2be}
.viewport{overflow:auto;max-width:100%;max-height:65vh;background:#171916;border:1px solid #645b44}
.drawing{position:relative;margin:auto}
.drawing svg{position:absolute;inset:0}
.drawing button{position:absolute;display:grid;align-content:center;width:168px;height:54px;background:#292921;color:#eee6d4;border:1px solid #897c5d;border-radius:6px;line-height:1.1;padding:3px}
.drawing button:disabled{opacity:1}
.drawing small{font-size:.7rem;color:#c9bfaa}
.drawing .focus{border:2px solid #f1c66f}
.drawing .compatible{border-color:#9fe2be;background:#21382c}
</style>
