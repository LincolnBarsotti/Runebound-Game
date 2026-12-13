import { components, entries, origins, parents, type Soul, distances } from './soul'

export function forgeRecipes(id:string) {
  const choices:{label:string; ingredients:string[]}[]=[]
  const pair=parents(id)
  if(pair.length) choices.push({label:'Fusão dupla',ingredients:pair})
  if(entries.get(id)?.category==='Ternária') choices.push({label:'Fusão tripla',ingredients:components(id)})
  return choices
}

export function ingredientOptions(s:Soul,result:string,ingredients:string[]) {
  const inventory=s.owned.filter(id=>id!==result).map(id=>({id,ancestors:distances(s,id)}))
  return ingredients.map(ingredient=>({
    ingredient,
    candidates:inventory.filter(r=>r.ancestors.has(ingredient)).map(r=>r.id),
  }))
}

export function lineageGraph(s:Soul,root:string) {
  const levels=new Map<string,number>()
  const visiting=new Set<string>()
  const edges:{from:string;to:string}[]=[]
  function visit(id:string):number {
    const existing=levels.get(id)
    if(existing!==undefined)return existing
    visiting.add(id)
    let level=0
    for(const parent of origins(s,id)){
      edges.push({from:parent,to:id})
      if(!visiting.has(parent))level=Math.max(level,visit(parent)+1)
    }
    visiting.delete(id)
    levels.set(id,level)
    return level
  }
  visit(root)
  const rows:string[][]=[]
  for(const [id,level] of levels)(rows[level]??=[]).push(id)
  return {rows,edges}
}
