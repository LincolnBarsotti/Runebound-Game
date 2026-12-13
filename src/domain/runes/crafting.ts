import { createRune } from './factory'
import { resolveReaction } from './reactions'
import type { Rune } from './types'

export interface Ingredient { rune: Rune; weight: number }

export function previewCraft(parts: Ingredient[], ownerId: string) {
  if (parts.length < 2 || new Set(parts.map(p => p.rune.id)).size !== parts.length) return null
  if (parts.some(p => p.rune.ownerId !== ownerId || p.rune.state === 'transferred' ||
    !Number.isInteger(p.weight) || p.weight < 1 || p.weight > 5)) return null
  const total = parts.reduce((sum, p) => sum + p.weight, 0)
  const mean = (key: 'power' | 'stability' | 'resonance' | 'grade') =>
    Math.round(parts.reduce((sum, p) => sum + p.rune[key] * p.weight, 0) / total)
  const dominant = parts.reduce((best, p) => p.weight > best.weight ? p : best)
  return { reaction: resolveReaction(parts), element: dominant.rune.element, power: mean('power'), stability: mean('stability'),
    resonance: mean('resonance'), grade: mean('grade') as Rune['grade'] }
}

export function craftRune(parts: Ingredient[], ownerId: string, name: string, circle = 1): Rune | null {
  const traits = previewCraft(parts, ownerId)
  if (!traits || !name.trim() || traits.reaction.circle > circle) return null
  const ingredients = parts.map(p => ({ runeId: p.rune.id, weight: p.weight }))
  const seed = JSON.stringify(ingredients)
  return { ...createRune({ seed, element: traits.element, ownerId, origin: 'crafted' }),
    ...traits, generatorVersion: 'forge-v1', name: name.trim(), ingredients }
}
