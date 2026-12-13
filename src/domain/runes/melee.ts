export const strikes = {
  sword: { label: 'Espada', duration: .72, damage: 28, radius: .12 },
  punch: { label: 'Punho', duration: .42, damage: 18, radius: .20 },
  kick: { label: 'Chute', duration: .62, damage: 24, radius: .24 },
} as const
export type Strike = keyof typeof strikes
