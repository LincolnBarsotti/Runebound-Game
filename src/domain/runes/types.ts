export const ELEMENTS = ['fire', 'water', 'earth', 'wind', 'electric', 'light', 'dark'] as const
export type RuneElement = (typeof ELEMENTS)[number]

export type RuneOrigin = 'innate' | 'inherited' | 'extracted' | 'crafted'
export type RuneState = 'collection' | 'bound' | 'transferred'
export type RuneGrade = 1 | 2 | 3

export interface RuneHistoryEntry {
  id: string
  kind: 'created' | 'bound' | 'unbound' | 'transferred' | 'evolved' | 'regressed'
  occurredAt: string
  eventId?: string
}

export interface Rune {
  reaction?: import('./reactions').Reaction
  name?: string
  ingredients?: { runeId: string; weight: number }[]
  id: string
  seed: string
  generatorVersion: string
  element: RuneElement
  origin: RuneOrigin
  ownerId: string
  grade: RuneGrade
  power: number
  stability: number
  resonance: number
  state: RuneState
  history: RuneHistoryEntry[]
}

export type ManaPool = Record<RuneElement, number>

export interface Character {
  id: string
  seed: string
  runeIds: string[]
  boundRuneIds: string[]
  mana: ManaPool
}

export type AffinityTier = 'high' | 'medium' | 'low'
export type AbsorptionOutcome = 'evolution' | 'neutral' | 'regression'
