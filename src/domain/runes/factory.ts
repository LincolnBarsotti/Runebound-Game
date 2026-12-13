import { RUNE_GENERATOR_VERSION, RUNE_RULES } from './config'
import { SeededRandom } from './random'
import type { Rune, RuneElement, RuneOrigin } from './types'

interface CreateRuneInput {
  id?: string
  seed: string
  element: RuneElement
  origin: RuneOrigin
  ownerId: string
  state?: Rune['state']
  occurredAt?: string
}

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `rune-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function createRune(input: CreateRuneInput): Rune {
  const random = new SeededRandom(`${RUNE_GENERATOR_VERSION}:${input.seed}`)
  const id = input.id ?? makeId()

  return {
    id,
    seed: input.seed,
    generatorVersion: RUNE_GENERATOR_VERSION,
    element: input.element,
    origin: input.origin,
    ownerId: input.ownerId,
    grade: RUNE_RULES.initial.grade,
    power: random.integer(RUNE_RULES.initial.power.min, RUNE_RULES.initial.power.max),
    stability: random.integer(RUNE_RULES.initial.stability.min, RUNE_RULES.initial.stability.max),
    resonance: RUNE_RULES.initial.resonance,
    state: input.state ?? 'collection',
    history: [
      {
        id: `${id}:created`,
        kind: 'created',
        occurredAt: input.occurredAt ?? new Date().toISOString(),
      },
    ],
  }
}
