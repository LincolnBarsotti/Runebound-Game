import type { RuneElement } from '../runes/types'

export type RuneNode =
  | { id: string; kind: 'source'; runeId: string; element: RuneElement }
  | { id: string; kind: 'operation'; operation: 'generate' | 'compress' | 'combine' }
  | { id: string; kind: 'shape'; shape: 'sphere' | 'blade' | 'wall' }
  | { id: string; kind: 'movement'; movement: 'static' | 'project' | 'expand' }
  | { id: string; kind: 'output'; output: 'manifest' }

export interface RuneEdge {
  id: string
  from: string
  to: string
}

export interface RuneGraph {
  id: string
  name: string
  nodes: RuneNode[]
  edges: RuneEdge[]
}

export interface GraphValidation {
  valid: boolean
  errors: string[]
  requiredCircle: 0 | 1 | 2
  sourceElements: RuneElement[]
}
