export const defaults = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  cast: 'Mouse0', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3',
  recharge: 'KeyR', jump: 'Space',
}
export type Action = keyof typeof defaults
export const actions = Object.keys(defaults) as Action[]
export const labels: Record<Action, string> = {
  forward: 'Avançar', back: 'Recuar', left: 'Esquerda', right: 'Direita',
  cast: 'Disparar seleção', slot1: 'Selecionar espaço 1', slot2: 'Selecionar espaço 2', slot3: 'Selecionar espaço 3',
  recharge: 'Recarregar MP', jump: 'Pular',
}
export const slots = ['slot1', 'slot2', 'slot3'] as const
export function keyLabel(code: string) {
  if (code === 'Space') return 'Espaço'
  if (!code) return 'Sem atalho'
  const mouse = ['Clique esquerdo', 'Clique central', 'Clique direito', 'Mouse 4', 'Mouse 5']
  return code.startsWith('Mouse') ? mouse[Number(code.slice(5))] ?? code : code.replace(/^(Digit|Key)/, '')
}
export const storageKey = 'arena-controls-v1'
export function loadControls(): typeof defaults {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (stored && typeof stored === 'object') {
      const result = { ...defaults }
      const used = new Set<string>()
      for (const a of actions) {
        const code = stored[a]
        if (typeof code === 'string' && code && !used.has(code)) {
          result[a] = code
          used.add(code)
        } else result[a] = ''
      }
      for (const a of actions) {
        if (!result[a] && !used.has(defaults[a])) {
          result[a] = defaults[a]
          used.add(defaults[a])
        }
      }
      return result
    }
  } catch { /* Storage can be unavailable in a private session. */ }
  return { ...defaults }
}
