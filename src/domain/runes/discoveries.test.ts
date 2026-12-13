import { expect, it } from 'vitest'
import { catalogRecipes } from './discoveries'
import { spells } from './catalog'
import { compileFormula, type Formula } from './formula'
import { createRune } from './factory'
import { ELEMENTS } from './types'
import { calculateManaMax, costForCalls, spendMana } from './mana'

const inventory = ELEMENTS.map(element => createRune({ id: element, element, seed: element, ownerId:'p', origin:'innate', state:'bound' }))
it('torna cada ID do catálogo alcançável com as fontes, geometria e anéis da receita', () => {
  expect(catalogRecipes.map(r=>r.id).sort()).toEqual(spells.map(s=>s.id).sort())
  for (const r of catalogRecipes) {
    const f: Formula = { core:r.elements[0]!, geometry:r.geometry, rings:r.rings,
      vertices:r.elements.slice(1).map((runeId,i)=>({ id:i+1, runeId, to:i, link:'mix' })) }
    const owned = inventory.filter(rune=>r.elements.includes(rune.element))
    expect(compileFormula(f,owned,'p',2).program?.discovery?.id,r.id).toBe(r.id)
  }
})
it('cobra cada elemento da fórmula e rejeita uma fonte ainda ausente', () => {
  const pool = calculateManaMax(inventory)
  const next = spendMana(pool,costForCalls([...ELEMENTS]))
  for (const e of ELEMENTS) expect(next?.[e]).toBe(20)
  expect(compileFormula({ core:'light', geometry:'circle', rings:[], vertices:[] },inventory.filter(r=>r.element!=='light'),'p',2).program).toBeUndefined()
})
