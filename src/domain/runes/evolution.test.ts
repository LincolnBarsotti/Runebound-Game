import { expect, it, vi } from 'vitest'
import { condense, evolutionCost, spiritualCapacity } from './evolution'
import { evolve, loadSoul, newSoul, releaseRune, study } from './soul'

it('bloqueia evolução sem alma cheia ou sem MP e preserva o estado',()=>{
  const s=newSoul()
  s.spiritualMP=99
  const before=structuredClone(s)
  expect(evolve(s)).toContain('insuficiente')
  expect(s).toEqual(before)
  releaseRune(s,'earth')
  s.spiritualMP=200
  const partial=structuredClone(s)
  expect(evolve(s)).toContain('Preencha')
  expect(s).toEqual(partial)
})
it('condensa as fontes, cobra uma vez e permite recomeçar o ciclo',()=>{
  const s=newSoul()
  s.spiritualMP=550
  expect(evolve(s)).toBe('')
  expect(s).toMatchObject({soulLevel:2,capacity:5,spiritualMP:450,points:3,owned:['EVO-0009'],known:['fire','water','earth','EVO-0009']})
  expect(s.arsenal[0]?.id).toBe('EVO-0009')
  expect(s.condensations['EVO-0009']).toEqual(['fire','water','earth'])
  expect(evolve(s)).toContain('Preencha')
  for(const id of ['fire','water','earth','light'])expect(study(s,id)).toBe('')
  expect(evolve(s)).toBe('')
  expect(s).toMatchObject({soulLevel:3,capacity:7,spiritualMP:50})
  expect(s.owned).toHaveLength(1)
})
it('resolve os caminhos e a progressão proposta até o nível 10',()=>{
  expect(condense([['fire'],['fire'],['fire']])).toBe('EVO-0001')
  expect(condense([['fire'],['fire'],['water']])).toBe('EVO-0008')
  expect(condense([['dark'],['dark'],['earth']])).toBe('EVO-0010')
  expect(condense([['light'],['light'],['water']])).toBe('EVO-0011')
  expect(spiritualCapacity(10)).toBe(21)
  expect(evolutionCost(10)).toBe(10000)
})
it('preserva nível, acervo e capacidade adquiridos em saves antigos',()=>{
  const old={owned:['fire','water','earth','RUN-0241'],known:['fire','water','earth','RUN-0241'],seen:[],forged:['RUN-0241'],arsenal:[null,null,null],capacity:6,points:5}
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify(old)})
  try{expect(loadSoul()).toMatchObject({...old,soulLevel:3,capacity:7,spiritualMP:0})}
  finally{vi.unstubAllGlobals()}
})
