import { matchCatalog } from './discoveries'
import { costForCalls } from './mana'
import { resolveReaction } from './reactions'
import { getCallCapacity, type Circle } from './progression'
import type { Rune } from './types'

export const geometries = {
  point: ['Ponto', 'Concentração', 'Encanta a mão do conjurador.', 2],
  line: ['Linha', 'Direcionamento', 'Lança um projétil na direção da mira.', 1],
  triangle: ['Triângulo', 'Expansão ofensiva', 'Libera uma explosão crescente no ponto de mira.', 1.4],
  square: ['Quadrado', 'Estabilidade', 'Ergue uma prisão fixa no ponto de mira.', 3],
  pentagon: ['Pentágono', 'Manifestação', 'Invoca um guardião elemental que persegue o alvo de treino.', 3.5],
  hexagon: ['Hexágono', 'Domínio', 'Inscreve um campo pulsante no terreno.', 3.8],
  circle: ['Círculo', 'Continuidade', 'Mantém uma aura que acompanha o conjurador.', 3],
  spiral: ['Espiral', 'Amplificação', 'Canaliza energia na mão antes de dispará-la.', 2.4],
} as const
export type Geometry = keyof typeof geometries
export const rings = { stabilize: 'Estabilização', sustain: 'Sustentação', reach: 'Amplitude' } as const
export type Ring = keyof typeof rings
export interface Vertex { id: number; runeId: string; to: number | null; link: 'mix' | 'boost' }
export interface Formula { core: string; geometry: Geometry | ''; vertices: Vertex[]; rings: Ring[] }
export function compileFormula(f: Formula, inventory: Rune[], owner: string, circle: Circle) {
  const fail = (error: string) => ({ error, program: undefined })
  if (!f.core || !f.geometry) return fail('Escolha um núcleo e uma geometria.')
  const owned = inventory.filter(r => r.ownerId === owner && r.state !== 'transferred')
  const core = owned.find(r => r.id === f.core)
  if (!core) return fail('O núcleo precisa pertencer ao acervo.')
  const parts = [{ rune: core, weight: 2 }]
  const ids = new Set([core.id])
  let boosts = 0
  const mixed = [parts[0]!]
  for (const v of f.vertices) {
    const rune = owned.find(r => r.id === v.runeId)
    if (!rune || ids.has(rune.id)) return fail('Cada vértice precisa de uma runa distinta do acervo.')
    ids.add(rune.id)
    let amplify = v.link === 'boost'
    let parent = v.to
    const seen = new Set([v.id])
    while (parent !== 0) {
      if (parent === null) return fail('Conecte todos os vértices ao núcleo.')
      if (seen.has(parent)) return fail('A fórmula contém um ciclo.')
      seen.add(parent)
      const upstream = f.vertices.find(n => n.id === parent)
      amplify ||= upstream?.link === 'boost'
      parent = upstream?.to ?? null
    }
    const part = { rune, weight: 1 / seen.size }
    parts.push(part)
    if (amplify) boosts += part.weight
    else mixed.push(part)
  }
  if (parts.some(p => p.rune.state !== 'bound')) return fail('Vincule as runas usadas pela fórmula no acervo.')
  if (f.vertices.filter(v => v.to === 0).length > getCallCapacity(circle)) return fail('O círculo limita as ligações diretas. Encadeie os vértices ou avance de círculo.')
  const reaction = resolveReaction(mixed)
  if (reaction.circle > circle) return fail('A reação exige um círculo superior.')
  const duration = geometries[f.geometry][3] * (1 + 0.35 * f.rings.filter(r => r === 'sustain').length)
  const radius = (1 + 0.35 * f.rings.filter(r => r === 'reach').length) * (1 + boosts * 0.25)
  const meanStability = parts.reduce((sum,p) => sum + p.rune.stability, 0) / parts.length
  const stability = Math.min(100, Math.round(meanStability + 15 * f.rings.filter(r => r === 'stabilize').length))
  const discovery = matchCatalog(reaction.counts, f.geometry, f.rings)
  const program = { discovery, stability, geometry: f.geometry, reaction, duration, radius, rings: [...f.rings],
    vertices: f.vertices.map(v => ({ ...v, element: owned.find(r => r.id === v.runeId)!.element })),
    coreElement: core.element, cost: costForCalls(parts.map(p => p.rune.element)) }
  return { error: '', program }
}
export type Program = NonNullable<ReturnType<typeof compileFormula>['program']>

export function outline(shape: Geometry) {
  if (shape === 'point') return [[0, 0]]
  if (shape === 'line') return [[-1, 0], [1, 0]]
  const count = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, circle: 48, spiral: 64 }[shape]
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = i / count
    const angle = -Math.PI / 2 + p * Math.PI * (shape === 'spiral' ? 5 : 2)
    const radius = shape === 'spiral' ? p : 1
    return [radius * Math.cos(angle), radius * Math.sin(angle)]
  })
}
