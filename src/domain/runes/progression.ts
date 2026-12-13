import { RUNE_RULES } from './config'

export type Circle = 0 | 1 | 2

export function getCircle(boundRuneCount: number): Circle {
  if (boundRuneCount >= RUNE_RULES.circleThresholds[2]) return 2
  if (boundRuneCount >= RUNE_RULES.circleThresholds[1]) return 1
  return 0
}

export function getCallCapacity(circle: Circle): number {
  return RUNE_RULES.callsPerCircle[circle]
}
