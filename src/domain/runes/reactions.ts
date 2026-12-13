import { emptyMana } from './mana'
import { ELEMENT_LABEL } from './config'
import { ELEMENTS, type RuneElement } from './types'
import type { Ingredient } from './crafting'

type Mix = Record<RuneElement, number>
type Style = RuneElement | 'steam' | 'lava' | 'mud' | 'greaterFire'
interface Recipe { elements: RuneElement[]; name: string; style: Style; circle: number }
export const recipes: Recipe[] = [
  { elements: ['water', 'fire'], name: 'Vapor', style: 'steam', circle: 1 },
  { elements: ['fire', 'earth'], name: 'Lava', style: 'lava', circle: 1 },
  { elements: ['earth', 'water'], name: 'Lama', style: 'mud', circle: 1 },
  { elements: ['fire', 'fire'], name: 'Fogo', style: 'fire', circle: 1 },
  { elements: ['fire', 'fire', 'fire'], name: 'Fogo Maior', style: 'greaterFire', circle: 2 },
]
export interface Reaction { name: string; style: Style; circle: number; counts: Mix; shares: Mix; intensity: number }

export function resolveReaction(parts: Ingredient[]): Reaction {
  const counts = emptyMana()
  const shares = { ...counts }
  const total = parts.reduce((sum, part) => sum + part.weight, 0)
  let circle = 1
  for (const { rune, weight } of parts) {
    circle = Math.max(circle, rune.reaction?.circle ?? 1)
    for (const e of ELEMENTS) {
      const single = Number(rune.element === e)
      counts[e] += rune.reaction?.counts[e] ?? single
      shares[e] += weight / total * (rune.reaction?.shares[e] ?? single)
    }
  }
  const recipe = recipes.find(r => ELEMENTS.every(e => r.elements.filter(v => v === e).length === counts[e]))
  const dominant = ELEMENTS.reduce((a, b) => shares[b] > shares[a] ? b : a)
  return { name: recipe?.name ?? ELEMENT_LABEL[dominant], style: recipe?.style ?? dominant,
    circle: Math.max(circle, recipe?.circle ?? 1), counts, shares, intensity: total / Math.max(parts.length, 1) }
}
