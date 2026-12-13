import { expect, it } from 'vitest'
import { craftRune, previewCraft } from './crafting'
import { createRune } from './factory'

const fire = { ...createRune({ seed: 'a', element: 'fire', origin: 'innate', ownerId: 'p' }), power: 10 }
const water = { ...createRune({ seed: 'b', element: 'water', origin: 'extracted', ownerId: 'p' }), power: 20 }
const parts = [{ rune: fire, weight: 1 }, { rune: water, weight: 3 }]

it('transfere a prévia ponderada e a receita à nova instância', () => {
  const preview = previewCraft(parts, 'p')
  expect(preview).toMatchObject({ power: 18, element: 'water' })
  expect(craftRune(parts, 'p', 'Maré')).toMatchObject({
    ...preview, name: 'Maré', state: 'collection', origin: 'crafted',
    ingredients: [{ runeId: fire.id, weight: 1 }, { runeId: water.id, weight: 3 }],
  })
  expect(previewCraft([{ rune: fire, weight: 4 }, parts[1]!], 'p')).toMatchObject({ power: 14, element: 'fire' })
})

it('exige duas fontes distintas e próprias', () => {
  expect(craftRune(parts.slice(0, 1), 'p', 'Maré')).toBeNull()
  expect(craftRune([parts[0]!, parts[0]!], 'p', 'Maré')).toBeNull()
  expect(craftRune(parts, 'outro', 'Maré')).toBeNull()
})
