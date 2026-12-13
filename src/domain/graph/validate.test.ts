import { describe, expect, it } from 'vitest'
import { createManifestationGraph } from './examples'
import { validateGraph } from './validate'
import { createRune } from '../runes/factory'

describe('validação de grafos', () => {
  it('aceita duas fontes válidas no círculo II', () => {
    const runes = [
      { ...createRune({ id: 'fire', seed: '1', element: 'fire', origin: 'innate', ownerId: 'p' }), state: 'bound' as const },
      { ...createRune({ id: 'earth', seed: '2', element: 'earth', origin: 'inherited', ownerId: 'p' }), state: 'bound' as const },
    ]
    const result = validateGraph(createManifestationGraph(runes), runes, 2, { fire: 30, water: 0, earth: 30 })
    expect(result.valid).toBe(true)
    expect(result.requiredCircle).toBe(2)
  })

  it('rejeita ciclo e preserva o diagnóstico', () => {
    const rune = { ...createRune({ id: 'fire', seed: '1', element: 'fire', origin: 'innate', ownerId: 'p' }), state: 'bound' as const }
    const graph = createManifestationGraph([rune])
    graph.edges.push({ id: 'cycle', from: 'output', to: 'operation' })
    const result = validateGraph(graph, [rune], 1, { fire: 30, water: 0, earth: 0 })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('O grafo deve ser acíclico.')
  })
})
