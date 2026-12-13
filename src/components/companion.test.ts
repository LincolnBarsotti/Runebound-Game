import { Color, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { spells } from '../domain/runes/catalog'
import { resolvePower } from '../domain/runes/combat'
import { companionKind, createCompanion } from './companion'

it.each([
  ['RUN-0137','beast'], ['RUN-0117','spirit'],
  ['RUN-0115','skeleton'], ['RUN-0114','undead'],
])('materializa a criatura do catálogo %s', (id, kind) => {
  const power = resolvePower(spells.find(s => s.id === id)!)
  expect(power.move).toBe('seeker')
  expect(companionKind(power.visual)).toBe(kind)
})

it('segue o invocador, alcança o alvo e ataca repetidamente além da conjuração', () => {
  const ally = createCompanion(spells[0]!,new Color('white'),25)
  const owner = new Vector3(3,0,3)
  const target = new Vector3(-4,1,-3)
  for(let i=0;i<150;i++) expect(ally.update(.02,owner)).toBe(0)
  expect(ally.root.position.distanceTo(owner)).toBeLessThan(1.2)
  expect(ally.update(.02,owner,target)).toBe(0)
  let hits=0
  for(let i=0;i<400;i++) if(ally.update(.02,owner,target)===25) hits++
  expect(hits).toBeGreaterThan(2)
  for(let i=0;i<200;i++) expect(ally.update(.02,owner)).toBe(0)
  expect(ally.root.position.distanceTo(owner)).toBeLessThan(1.2)
  ally.dispose()
})
