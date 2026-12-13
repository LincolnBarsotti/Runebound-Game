import type { Rune } from '../runes/types'
import type { RuneGraph } from './types'

export function createManifestationGraph(runes: Rune[]): RuneGraph {
  const sources = runes.slice(0, 2).map((rune, index) => ({
    id: `source-${index}`,
    kind: 'source' as const,
    runeId: rune.id,
    element: rune.element,
  }))
  const operation = sources.length === 2 ? 'combine' : 'generate'
  return {
    id: 'demo-manifestation',
    name: sources.length === 2 ? 'Manifestação combinada' : 'Manifestação simples',
    nodes: [
      ...sources,
      { id: 'operation', kind: 'operation', operation },
      { id: 'shape', kind: 'shape', shape: 'sphere' },
      { id: 'movement', kind: 'movement', movement: 'project' },
      { id: 'output', kind: 'output', output: 'manifest' },
    ],
    edges: [
      ...sources.map((source, index) => ({ id: `edge-source-${index}`, from: source.id, to: 'operation' })),
      { id: 'edge-operation', from: 'operation', to: 'shape' },
      { id: 'edge-shape', from: 'shape', to: 'movement' },
      { id: 'edge-movement', from: 'movement', to: 'output' },
    ],
  }
}
