import { expect, it } from 'vitest'
import { craftRune } from './crafting'
import { createRune } from './factory'
import { resolveReaction } from './reactions'
import type { RuneElement } from './types'

function ingredient(element: RuneElement, weight = 1) {
  return { weight, rune: createRune({ element, seed: element, ownerId: 'p', origin: 'innate' }) }
}
it.each([
  ['water', 'fire', 'Vapor'], ['fire', 'earth', 'Lava'], ['earth', 'water', 'Lama'], ['fire', 'fire', 'Fogo'],
] as const)('resolve %s + %s nos dois sentidos', (a, b, expected) => {
  const parts = [ingredient(a, 4), ingredient(b)]
  expect(resolveReaction(parts).name).toBe(expected)
  expect(resolveReaction(parts.reverse()).name).toBe(expected)
  expect(resolveReaction(parts).shares[a]).toBe(a === b ? 1 : 0.8)
})
it('exige círculo II para três fontes de fogo inclusive quando uma delas vem de outra receita', () => {
  const parts = [ingredient('fire'), ingredient('fire'), ingredient('fire')]
  expect(craftRune(parts, 'p', 'Chama', 1)).toBeNull()
  expect(craftRune(parts, 'p', 'Chama', 2)?.reaction?.name).toBe('Fogo Maior')
  const pair = craftRune(parts.slice(0, 2), 'p', 'Brasa')!
  expect(craftRune([{ rune: pair, weight: 2 }, parts[2]!], 'p', 'Chama', 1)).toBeNull()
})
