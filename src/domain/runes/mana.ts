import { ELEMENTS, type ManaPool, type Rune, type RuneElement } from './types'
import { RUNE_RULES } from './config'

export function emptyMana(): ManaPool {
  return { fire: 0, water: 0, earth: 0, wind: 0, electric: 0, light: 0, dark: 0 }
}

export function calculateManaMax(runes: Rune[]): ManaPool {
  return runes.reduce<ManaPool>((pool, rune) => {
    if (rune.state === 'bound') pool[rune.element] += RUNE_RULES.manaPerBoundRune
    return pool
  }, emptyMana())
}

export function clampMana(current: ManaPool, maximum: ManaPool): ManaPool {
  const result = emptyMana()
  for (const e of ELEMENTS) result[e] = Math.max(0, Math.min(current[e] ?? 0, maximum[e] ?? 0))
  return result
}

export function costForCalls(elements: RuneElement[]): ManaPool {
  return elements.reduce<ManaPool>((cost, element) => {
    cost[element] += RUNE_RULES.manaPerCall
    return cost
  }, emptyMana())
}

export function spendMana(current: Partial<ManaPool>, cost: ManaPool): ManaPool | null {
  const canPay = ELEMENTS.every((element) => (current[element] ?? 0) >= cost[element])
  if (!canPay) return null
  const result = emptyMana()
  for (const e of ELEMENTS) result[e] = (current[e] ?? 0) - cost[e]
  return result
}

export function recoverMana(current: ManaPool, maximum: ManaPool, amount: number): ManaPool {
  const result = { ...current }
  let remaining = Math.max(0, amount)
  while (remaining > 0) {
    const deficits = ELEMENTS.map((element) => ({ element, value: maximum[element] - result[element] }))
      .filter(({ value }) => value > 0)
      .sort((a, b) => b.value - a.value)
    if (deficits.length === 0) break
    const target = deficits[0]
    if (!target) break
    result[target.element] += 1
    remaining -= 1
  }
  return result
}
