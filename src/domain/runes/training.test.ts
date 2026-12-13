import { expect, it, vi } from 'vitest'
import { equipSoul, learned, loadSoul, newSoul, train } from './soul'

it('treina cada modalidade por runa e compartilha o treino entre espaços', () => {
  const soul = newSoul()
  equipSoul(soul, 0, 'fire', 'projectile', 'sword')
  equipSoul(soul, 1, 'fire', 'projectile', 'sword')
  expect(learned(soul, soul.arsenal[0]!)).toBe(false)
  train(soul, soul.arsenal[0]!)
  expect(learned(soul, soul.arsenal[1]!)).toBe(true)
  equipSoul(soul, 1, 'fire', 'projectile', 'kick')
  expect(learned(soul, soul.arsenal[1]!)).toBe(false)
  expect(train(soul, {id:'water', move:'wave', technique:'sword'})).toBe(false)
  equipSoul(soul, 2, 'earth', 'projectile', 'sword')
  expect(learned(soul, soul.arsenal[2]!)).toBe(false)
  vi.stubGlobal('localStorage', { getItem:()=>JSON.stringify(soul) })
  try {
    const saved=loadSoul()
    expect(learned(saved,saved.arsenal[0]!)).toBe(true)
    expect(learned(saved,saved.arsenal[1]!)).toBe(false)
  } finally { vi.unstubAllGlobals() }
})
