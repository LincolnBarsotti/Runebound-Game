import { ELEMENT_LABEL } from './config'
import { ELEMENTS, type RuneElement } from './types'
import type { CatalogSpell } from './catalog'

export const spiritualCapacity = (level:number) => 2*level+1
export const evolutionCost = (level:number) => 100*level**2
export const victoryMP = 50

interface Path { id:string; name:string; elements:RuneElement[] }
export const paths:Path[] = [
  ...ELEMENTS.map((e,i)=>({id:'EVO-'+String(1+i).padStart(4,'0'),name:ELEMENT_LABEL[e]+' superior',elements:[e]})),
  {id:'EVO-0008',name:'Vapor intensificado',elements:['fire','water']},
  {id:'EVO-0009',name:'Geotermia',elements:['fire','water','earth']},
  {id:'EVO-0010',name:'Corrupção superior',elements:['dark','earth']},
  {id:'EVO-0011',name:'Purificação superior',elements:['light','water']},
  ...ELEMENTS.map((e,i)=>({id:'EVO-'+String(12+i).padStart(4,'0'),name:'Núcleo espiritual de '+ELEMENT_LABEL[e],elements:[e]})),
]
export const evolvedEntries:CatalogSpell[] = paths.map(p=>({
  id:p.id,name:p.name,composition:p.elements.map(e=>ELEMENT_LABEL[e]).join(' + '),
  family:'Evolução espiritual',category:'Evolutiva',status:'Protótipo',
}))
export function condense(ingredients:RuneElement[][]) {
  const weights=new Map<RuneElement,number>()
  for(const composition of ingredients) {
    for(const e of composition) weights.set(e,(weights.get(e)??0)+1/composition.length)
  }
  const ranked=ELEMENTS.filter(e=>weights.has(e)).sort((a,b)=>weights.get(b)!-weights.get(a)!)
  const first=ranked[0]
  if(!first)return undefined
  if(ranked.length===1)return paths[ELEMENTS.indexOf(first)]!.id
  if(ranked.length===2){
    if(first==='dark' && ranked.includes('earth'))return 'EVO-0010'
    if(first==='light' && ranked.includes('water'))return 'EVO-0011'
    if(ranked.includes('fire') && ranked.includes('water'))return 'EVO-0008'
  }
  if(ranked.length===3 && (['fire','water','earth'] as const).every(e=>ranked.includes(e)))return 'EVO-0009'
  return paths[11+ELEMENTS.indexOf(first)]!.id
}
