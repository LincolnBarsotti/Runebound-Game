import {expect,it} from 'vitest'
import {forgeRecipes,ingredientOptions,lineageGraph} from './lineage'
import {newSoul,origins} from './soul'

it('conecta cada origem uma vez e ordena os primordiais antes das derivações',()=>{
  const s=newSoul()
  const {rows,edges}=lineageGraph(s,'RUN-0430')
  const ids=rows.flat()
  expect(new Set(ids).size).toBe(ids.length)
  expect(rows[0]).toEqual(expect.arrayContaining(['earth','water','light']))
  expect(rows.at(-1)).toEqual(['RUN-0430'])
  for(const id of ids){
    const level=rows.findIndex(row=>row.includes(id))
    for(const parent of origins(s,id)){
      expect(edges).toContainEqual({from:parent,to:id})
      expect(rows.slice(0,level).flat()).toContain(parent)
    }
  }
})

it('mostra candidatos por ingrediente e acompanha a liberação de uma runa',()=>{
  const s=newSoul(), vegetation='RUN-0427', roots='RUN-0429', bloom='RUN-0380'
  s.owned=['earth',roots,bloom,vegetation]
  const ingredients=forgeRecipes(vegetation)[0]!.ingredients
  const slots=ingredientOptions(s,vegetation,ingredients)
  expect(slots[0]?.candidates).toContain(roots)
  expect(slots[1]?.candidates).toContain(bloom)
  expect(slots.flatMap(x=>x.candidates)).not.toContain(vegetation)
  s.owned=['fire']
  expect(ingredientOptions(s,vegetation,ingredients).every(slot=>!slot.candidates.length)).toBe(true)
  expect(forgeRecipes('RUN-0379').map(r=>r.ingredients.length)).toEqual([2,3])
})
