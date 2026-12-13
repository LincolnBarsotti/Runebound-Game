import { describe, expect, it } from 'vitest'
import { createRune } from './factory'
import { calculateAffinity, applyAbsorptionOutcome, rollAbsorption } from './affinity'
import { calculateManaMax, costForCalls, spendMana } from './mana'
import { getCircle } from './progression'

const base = { seed: 'same-seed', element: 'fire' as const, origin: 'innate' as const, ownerId: 'player' }

describe('gramática rúnica', () => {
  it('reproduz atributos iniciais com a mesma seed e versão', () => {
    const first = createRune({ ...base, id: 'one' })
    const second = createRune({ ...base, id: 'two' })
    expect({ power: first.power, stability: first.stability, resonance: first.resonance })
      .toEqual({ power: second.power, stability: second.stability, resonance: second.resonance })
  })

  it('desbloqueia círculo II com três runas', () => {
    expect(getCircle(2)).toBe(1)
    expect(getCircle(3)).toBe(2)
  })

  it('duplica reserva sem aumentar a potência das runas', () => {
    const first = { ...createRune({ ...base, id: 'one' }), state: 'bound' as const }
    const second = { ...createRune({ ...base, id: 'two' }), state: 'bound' as const }
    expect(calculateManaMax([first, second]).fire).toBe(60)
    expect(first.power).toBe(second.power)
  })

  it('não altera nenhuma reserva quando uma delas é insuficiente', () => {
    const mana = { fire: 30, water: 0, earth: 0 }
    expect(spendMana(mana, costForCalls(['fire', 'water']))).toBeNull()
    expect(mana).toEqual({ fire: 30, water: 0, earth: 0 })
  })

  it('resolve afinidade e sorteio de forma determinística', () => {
    const anchor = createRune({ ...base, id: 'anchor' })
    const collected = createRune({ ...base, id: 'collected', element: 'earth' })
    const affinity = calculateAffinity(anchor, collected)
    expect(affinity).toBeGreaterThanOrEqual(45)
    expect(rollAbsorption(affinity, 'event-42')).toEqual(rollAbsorption(affinity, 'event-42'))
  })

  it('respeita os limites ao regredir', () => {
    const rune = { ...createRune({ ...base, id: 'rune' }), power: 5, stability: 0, resonance: 0 }
    const regressed = applyAbsorptionOutcome(rune, 'regression', 'event-1')
    expect(regressed.power).toBe(5)
    expect(regressed.stability).toBe(0)
    expect(regressed.grade).toBe(1)
  })
})
