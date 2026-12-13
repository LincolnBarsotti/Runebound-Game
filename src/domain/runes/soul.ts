import { condense, evolvedEntries, evolutionCost, paths, spiritualCapacity } from './evolution'
import { attackModes, type AttackMode } from './attackCapabilities'
import { behaviors, powersFor, resolvePower, type Move } from './combat'
export type { Move } from './combat'
import pairs from './fusionPairs.json'
import { catalogRecipes, loadDiscoveries, starterElements } from './discoveries'
import { spells, type CatalogSpell } from './catalog'
import { ELEMENT_LABEL } from './config'
import { ELEMENTS, type RuneElement } from './types'

const roots: CatalogSpell[] = ELEMENTS.map((e,i) => ({
  id: 'PRI-' + String(i + 1).padStart(4,'0'), name: ELEMENT_LABEL[e], family: ELEMENT_LABEL[e],
  composition: ELEMENT_LABEL[e], category: 'Primordial', status: 'Definido',
}))
export const entries = new Map<string,CatalogSpell>([...ELEMENTS.map((e,i) => [e,roots[i]!] as const), ...[...spells,...evolvedEntries].map(s=>[s.id,s] as const)])
const ingredients: Record<string,string[]> = pairs
const signature = (...sources:string[]) => sources.sort().join('/')
const results = new Map(Object.entries(ingredients).map(([id,[a,b]])=>[signature(a!,b!),id]))
const ancestry = new Map([...catalogRecipes,...paths].map(r=>[r.id,r.elements]))
const triples = new Map<string,string[]>()
for (const spell of spells) {
  if (spell.category !== 'Ternária') continue
  const key = signature(...ancestry.get(spell.id)!)
  const variants = triples.get(key) ?? []
  variants.push(spell.id)
  triples.set(key,variants)
}
export const isPrimordial = (id:string) => ELEMENTS.includes(id as RuneElement)
export function ternaryResults(a:string,b:string,c:string):readonly string[] {
  return triples.get(signature(a,b,c)) ?? []
}
export const components = (id:string) => ancestry.get(id) ?? [id as RuneElement]
export const parents = (id:string) => ingredients[id] ?? []
export const nameOf = (id:string) => entries.get(id)?.name ?? '—'
export const resultOf = (a:string,b:string) => results.get(signature(a,b))
export const childrenOf = (id:string) => Object.keys(ingredients).filter(k=>ingredients[k]!.includes(id) || (entries.get(k)?.category==='Ternária' && components(k).some(e=>e===id)))
const generations = new Map<string,number>()
export function generation(id:string):number {
  const existing = generations.get(id)
  if (existing) return existing
  const parts = parents(id)
  const value = parts.length ? 1+Math.max(...parts.map(generation)) : ancestry.has(id) ? 2 : 1
  generations.set(id,value)
  return value
}
// Edges point from the result to its ingredients. Ternary entries also have
// a direct three-element recipe, independently of their binary recipe.
export function origins(s:Soul,id:string):string[] {
  if(isPrimordial(id)) return []
  if(isEvolution(id)) return [...new Set(s.condensations[id] ?? components(id))].filter(k=>k!==id)
  const pair=parents(id)
  return [...new Set([...pair,...(!pair.length || entries.get(id)?.category==='Ternária' ? components(id) : [])])]
    .filter(k=>k!==id && entries.has(k))
}
export function distances(s:Soul,id:string) {
  const depths=new Map([[id,0]])
  const queue=[id]
  for(let i=0;i<queue.length;i++){
    const node=queue[i]!
    for(const parent of origins(s,node)){
      if(depths.has(parent))continue
      depths.set(parent,depths.get(node)!+1)
      queue.push(parent)
    }
  }
  return depths
}
export function fusionOptions(s:Soul,sources:string[]):string[] {
  if(![2,3].includes(sources.length) || sources.some(k=>!entries.has(k)) || new Set(sources).size!==sources.length)return []
  const depths=sources.map(id=>distances(s,id))
  const matches=new Map<string,number>()
  // Every physical rune fills exactly one slot, even when it has multiple ancestors.
  const permutations=sources.length===2 ? [[0,1],[1,0]] : [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
  function consider(recipe:string[],ids:string[]){
    for(const order of permutations){
      let score=0
      for(const [slot,index] of order.entries()){
        const distance=depths[index]!.get(recipe[slot]!)
        if(distance===undefined){score=Infinity;break}
        if(distance)score+=entries.size+distance
      }
      if(!Number.isFinite(score))continue
      for(const id of ids) if(!sources.includes(id) && score<(matches.get(id)??Infinity))matches.set(id,score)
    }
  }
  if(sources.length===2)for(const [id,pair] of Object.entries(ingredients)) consider(pair,[id])
  else for(const [key,ids] of triples)consider(key.split('/'),ids)
  return [...matches.keys()].sort((a,b)=>matches.get(a)!-matches.get(b)! || a.localeCompare(b))
}
export const habitats: Record<RuneElement,[string,string,string]> = {
  fire:['Vento','Água','Flamejante'], water:['Fogo','Elétrico','Inundado'], earth:['Elétrico','Vento','Rochoso'],
  wind:['Terra','Fogo','Ventania'], electric:['Água','Terra','Eletrificado'], light:['Escuridão','Escuridão','Sagrado'], dark:['Luz','Luz','Sombrio'],
}
export type Technique = AttackMode | 'support'
export interface Slot { id:string; move:Move; technique?:Technique }
export function techniquesFor(id:string, move:Move): Technique[] {
  const spell = entries.get(id)
  if (!spell) return []
  const modes = attackModes(spell.id)
  if (!modes.length || move === 'heal' || move === 'ward' || move === 'dash') return ['support']
  return modes
}
export function defaultTechnique(id:string, move:Move) {
  const modes = techniquesFor(id,move)
  return modes.includes('long') ? 'long' : modes.includes('medium') ? 'medium' : modes[0]!
}
export function learned(s:Soul, slot:Slot) {
  return !!slot.technique && techniquesFor(slot.id,slot.move).includes(slot.technique)
    && !!s.training[slot.id]?.includes(slot.technique)
}
export function train(s:Soul, slot:Slot) {
  if (!slot.technique || !s.owned.includes(slot.id) || !techniquesFor(slot.id,slot.move).includes(slot.technique)) return false
  if (!learned(s,slot)) (s.training[slot.id] ??= []).push(slot.technique)
  return true
}
export interface Soul {
  owned:string[]; known:string[]; seen:string[]; forged:string[]; arsenal:(Slot|null)[]
  training:Record<string,Technique[]>
  forgeSources?:Record<string,string[]>
  ternaryDiscoveries?:Record<string,string[]>
  capacity:number; points:number; soulLevel:number; spiritualMP:number; condensations:Record<string,string[]>
}
const key = 'ronebound.soul.v1'
export const level = (s:Soul) => s.soulLevel
export const isEvolution = (id:string) => id.startsWith('EVO-')
export const glyphSerial = (id:string) => Number(entries.get(id)?.id.slice(4)) + (isEvolution(id)?493:id.startsWith('RUN')?7:0)
export const runeLevel = (s:Soul,id:string) => 1+Math.floor(s.forged.filter(k=>(s.forgeSources?.[k] ?? s.ternaryDiscoveries?.[k] ?? parents(k)).includes(id)).length/2)
export const stateOf = (s:Soul,id:string) => s.owned.includes(id) ? 'Na alma' : s.known.includes(id) ? 'Descoberto' : s.seen.includes(id) ? 'Avistado' : 'Desconhecido'
export function newSoul():Soul {
  const old = loadDiscoveries()
  const owned = [...starterElements,...old.attuned]
  const soulLevel=Math.max(1,Math.ceil((owned.length-1)/2))
  return {owned, known:[...owned,...old.found], seen:[], forged:[], training:{fire:['long']}, arsenal:[{id:'fire',move:'projectile',technique:'long'},null,null],capacity:spiritualCapacity(soulLevel),points:3,soulLevel,spiritualMP:0,condensations:{}}
}
export function loadSoul():Soul {
  try {
    const s:Soul = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (s && [s.known,s.seen,s.forged,s.owned].every(a=>Array.isArray(a)&&a.every(id=>entries.has(id))) &&
      s.owned.length===new Set(s.owned).size && s.owned.every(id=>s.known.includes(id)) &&
      Number.isInteger(s.capacity)&&s.capacity>=s.owned.length && Number.isInteger(s.points)&&s.points>=0 &&
      s.arsenal.length===3 && s.arsenal.every(v=>v===null||(s.owned.includes(v.id)&&Object.hasOwn(behaviors,v.move)))) {
      // Older saves allowed manual expansion and awarded levels for elemental recipes.
      if(s.soulLevel===undefined){
        s.soulLevel=Math.max(1+Math.floor(s.forged.length/2),Math.ceil((s.capacity-1)/2))
        s.spiritualMP=0
        s.condensations={}
      }
      if(!Number.isSafeInteger(s.soulLevel)||s.soulLevel<1||!Number.isSafeInteger(s.spiritualMP)||s.spiritualMP<0||
          !s.condensations||s.owned.length>spiritualCapacity(s.soulLevel))return newSoul()
      s.capacity=spiritualCapacity(s.soulLevel)
      const legacy = !s.training
      s.training = Object.fromEntries(Object.entries(s.training ?? {}).filter(([id,modes]) =>
        s.known.includes(id) && Array.isArray(modes)))
      for (const slot of s.arsenal) if (slot) {
        slot.move=resolvePower(entries.get(slot.id)!,slot.move).move
        if (!slot.technique || !techniquesFor(slot.id,slot.move).includes(slot.technique))
          slot.technique=defaultTechnique(slot.id,slot.move)
        if (legacy) train(s,slot)
      }
      return s
    }
  } catch { /* O progresso anterior pode ser importado na primeira abertura. */ }
  return newSoul()
}
export function saveSoul(s:Soul) { try { localStorage.setItem(key,JSON.stringify(s)) } catch { /* sessão em memória */ } }
function storageError(s:Soul,id:string) {
  if (!entries.has(id)) return 'Runa desconhecida.'
  if (s.owned.includes(id)) return 'Esta runa já ocupa um espaço na alma.'
  return s.owned.length >= s.capacity ? 'Receptáculo cheio. Libere ou amplie um espaço.' : ''
}
function store(s:Soul,id:string) {
  s.owned.push(id)
  if (!s.known.includes(id)) s.known.push(id)
}
export function fuse(s:Soul,a:string,b:string,c?:string,variant=0) {
  const sources=c ? [a,b,c] : [a,b]
  if(c && level(s)<2) return 'A terceira fonte é desbloqueada no nível 2.'
  if(new Set(sources).size!==sources.length || !sources.every(id=>s.owned.includes(id)))
    return 'Selecione runas distintas presentes na alma.'
  const id=fusionOptions(s,sources)[variant]
  if (!id) return 'Essa combinação não produziu uma runa.'
  const error=storageError(s,id)
  if (error) return error
  store(s,id)
  if(c) (s.ternaryDiscoveries ??= {})[id]=sources
  if (!s.forged.includes(id)) { (s.forgeSources ??= {})[id]=sources; s.forged.push(id); s.points++ }
  return ''
}
export function releaseRune(s:Soul,id:string) {
  s.owned=s.owned.filter(k=>k!==id)
  s.arsenal=s.arsenal.map(slot=>slot?.id===id?null:slot)
}
export function evolutionResult(s:Soul) {
  return condense(s.owned.map(components))
}
export function evolve(s:Soul) {
  if(s.owned.length!==s.capacity)return 'Preencha todos os espaços da alma.'
  const cost=evolutionCost(s.soulLevel)
  if(s.spiritualMP<cost)return 'MP espiritual insuficiente.'
  const result=evolutionResult(s)
  if(!result)return 'Nenhuma runa para condensar.'
  const inputs=[...s.owned]
  s.spiritualMP-=cost
  s.soulLevel++
  s.capacity=spiritualCapacity(s.soulLevel)
  s.owned=[result]
  if(!s.known.includes(result))s.known.push(result)
  s.condensations[result]=inputs
  s.arsenal=[null,null,null]
  equipSoul(s,0,result,resolvePower(entries.get(result)!).move)
  return ''
}
export function studyCost(id:string) { return starterElements.includes(id as RuneElement) ? 0 : 1 }
export function study(s:Soul,id:string) {
  const error=storageError(s,id)
  if(error) return error
  if(isEvolution(id)&&!s.known.includes(id))return 'Requer uma fusão evolutiva.'
  if(!s.known.includes(id) && (parents(id).length || (ancestry.has(id)&&!components(id).every(e=>s.known.includes(e))))) return 'Descubra essa runa antes de estudá-la.'
  const cost=studyCost(id)
  if(s.points<cost) return 'Pontos de alma insuficientes.'
  s.points-=cost; store(s,id)
  return ''
}
export function receive(s:Soul,id:string) {
  const error=storageError(s,id)
  if(error) return error
  if(!s.owned.some(k=>components(k).some(e=>components(id).includes(e)))) return 'Falta uma runa com afinidade elemental na alma.'
  store(s,id)
  return ''
}
export function equipSoul(s:Soul,index:number,id:string,move:Move,technique=defaultTechnique(id,move)) {
  if(index<0||index>=3||!Number.isInteger(index)) return
  if (!id) s.arsenal[index]=null
  else if(s.owned.includes(id) && powersFor(entries.get(id)!).some(p=>p.move===move))  {
    if (techniquesFor(id,move).includes(technique)) s.arsenal[index]={id,move,technique}
  }
}

export function meditateOnTarget(s:Soul,id:string) {
  if(!s.seen.includes(id)) return 'Observe a magia do alvo antes de meditar.'
  return receive(s,id)
}

