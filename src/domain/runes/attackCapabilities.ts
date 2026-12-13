import catalog from './attackCapabilities.json'
import { strikes, type Strike } from './melee'

export const attackLabels = {
  sword: strikes.sword.label, punch: strikes.punch.label, kick: strikes.kick.label,
  medium: 'Médio alcance', long: 'Longo alcance',
} as const
export type AttackMode = keyof typeof attackLabels
const profiles: Record<string, { attacks: string[] }> = catalog
export function attackModes(id: string): AttackMode[] {
  return (profiles[id]?.attacks ?? []).filter((value): value is AttackMode => Object.hasOwn(attackLabels, value))
}
export function isStrike(mode: AttackMode): mode is Strike {
  return Object.hasOwn(strikes, mode)
}
export function attackRanges(modes: AttackMode[]) {
  return [...new Set(modes.map(mode => isStrike(mode) ? 'Curto' : mode === 'medium' ? 'Médio' : 'Longo'))]
}
