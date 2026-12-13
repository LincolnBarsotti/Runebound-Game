import type { AbsorptionOutcome, AffinityTier, RuneElement } from './types'

export const RUNE_GENERATOR_VERSION = 'rune-gen-v1'

export const RUNE_RULES = {
  manaPerBoundRune: 30,
  manaPerCall: 10,
  maxBoundRunes: 6,
  initial: {
    power: { min: 10, max: 20 },
    stability: { min: 70, max: 90 },
    resonance: 50,
    grade: 1,
  },
  limits: {
    power: { min: 5, max: 40 },
    stability: { min: 0, max: 100 },
    resonance: { min: 0, max: 100 },
    grade: { min: 1, max: 3 },
  },
  circleThresholds: [0, 1, 3] as const,
  callsPerCircle: [0, 1, 2] as const,
} as const

export const BASE_AFFINITY: Partial<Record<RuneElement, Partial<Record<RuneElement, number>>>> = {
  fire: { fire: 80, water: 30, earth: 60 },
  water: { fire: 30, water: 80, earth: 60 },
  earth: { fire: 60, water: 60, earth: 80 },
}

export const ABSORPTION_CHANCES: Record<AffinityTier, Record<AbsorptionOutcome, number>> = {
  high: { evolution: 0.4, neutral: 0.55, regression: 0.05 },
  medium: { evolution: 0.2, neutral: 0.6, regression: 0.2 },
  low: { evolution: 0.05, neutral: 0.5, regression: 0.45 },
}

export const ELEMENT_LABEL: Record<RuneElement, string> = {
  fire: 'Fogo',
  water: 'Água',
  earth: 'Terra', wind: 'Vento', electric: 'Elétrico', light: 'Luz', dark: 'Escuridão',
}

export const ELEMENT_COLOR: Record<RuneElement, number> = { fire: 0xff7938, water: 0x54caff, earth: 0xb89c6e, wind: 0x84e6bc, electric: 0xffcf32, light: 0xffefab, dark: 0xac74e8 }
