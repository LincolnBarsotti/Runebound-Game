import { expect, it } from 'vitest'
import { entries } from './soul'
import profiles from './attackCapabilities.json'
import { attackModes } from './attackCapabilities'

it('defines one named profile with valid, distinct attack modes for every identity', () => {
  const identities = [...entries.values()]
  expect(Object.keys(profiles).sort()).toEqual(identities.map(spell => spell.id).sort())
  for (const spell of identities) {
    const profile = profiles[spell.id as keyof typeof profiles]
    expect(profile.name).toBe(spell.name)
    expect([...new Set(attackModes(spell.id))]).toEqual(profile.attacks)
  }
})
