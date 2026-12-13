import { ABSORPTION_CHANCES, BASE_AFFINITY, RUNE_RULES } from './config'
import { SeededRandom } from './random'
import type { AbsorptionOutcome, AffinityTier, Rune } from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function calculateAffinity(anchor: Rune, collected: Rune): number {
  const base = BASE_AFFINITY[anchor.element]?.[collected.element] ?? (anchor.element === collected.element ? 80 : 50)
  return Math.round(clamp(base + (anchor.stability - 80) / 2 + (collected.resonance - 50) / 5, 0, 100))
}

export function getAffinityTier(affinity: number): AffinityTier {
  if (affinity >= 70) return 'high'
  if (affinity >= 45) return 'medium'
  return 'low'
}

export function rollAbsorption(affinity: number, eventSeed: string): { roll: number; outcome: AbsorptionOutcome } {
  const roll = new SeededRandom(`absorption:${eventSeed}`).next()
  const chances = ABSORPTION_CHANCES[getAffinityTier(affinity)]
  const outcome = roll < chances.evolution
    ? 'evolution'
    : roll < chances.evolution + chances.neutral
      ? 'neutral'
      : 'regression'
  return { roll, outcome }
}

export function applyAbsorptionOutcome(rune: Rune, outcome: AbsorptionOutcome, eventId: string): Rune {
  if (outcome === 'neutral') return rune
  const direction = outcome === 'evolution' ? 1 : -1
  return {
    ...rune,
    grade: clamp(rune.grade + direction, RUNE_RULES.limits.grade.min, RUNE_RULES.limits.grade.max) as Rune['grade'],
    power: clamp(rune.power + 2 * direction, RUNE_RULES.limits.power.min, RUNE_RULES.limits.power.max),
    stability: clamp(rune.stability + (direction > 0 ? 5 : -10), RUNE_RULES.limits.stability.min, RUNE_RULES.limits.stability.max),
    resonance: clamp(rune.resonance + 10 * direction, RUNE_RULES.limits.resonance.min, RUNE_RULES.limits.resonance.max),
    history: [...rune.history, {
      id: `${rune.id}:${eventId}`,
      kind: outcome === 'evolution' ? 'evolved' : 'regressed',
      occurredAt: new Date().toISOString(),
      eventId,
    }],
  }
}
