import { getCallCapacity, type Circle } from '../runes/progression'
import type { ManaPool, Rune } from '../runes/types'
import { costForCalls } from '../runes/mana'
import type { GraphValidation, RuneGraph } from './types'

function hasCycle(graph: RuneGraph): boolean {
  const adjacency = new Map<string, string[]>()
  graph.nodes.forEach((node) => adjacency.set(node.id, []))
  graph.edges.forEach((edge) => adjacency.get(edge.from)?.push(edge.to))
  const visiting = new Set<string>()
  const visited = new Set<string>()

  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (visited.has(id)) return false
    visiting.add(id)
    for (const next of adjacency.get(id) ?? []) if (visit(next)) return true
    visiting.delete(id)
    visited.add(id)
    return false
  }

  return graph.nodes.some((node) => visit(node.id))
}

export function validateGraph(graph: RuneGraph, boundRunes: Rune[], circle: Circle, mana: Partial<ManaPool>): GraphValidation {
  const errors: string[] = []
  const nodeIds = new Set(graph.nodes.map((node) => node.id))
  const sources = graph.nodes.filter((node) => node.kind === 'source')
  const outputs = graph.nodes.filter((node) => node.kind === 'output')
  const sourceElements = sources.map((source) => source.element)
  const requiredCircle = Math.min(2, sources.length === 0 ? 0 : sources.length === 1 ? 1 : 2) as Circle

  if (sources.length === 0) errors.push('A construção precisa de ao menos uma fonte.')
  if (sources.length > getCallCapacity(circle)) errors.push('O círculo atual não comporta esta quantidade de chamadas.')
  if (outputs.length !== 1) errors.push('A construção precisa de exatamente uma saída Manifestar.')
  if (graph.edges.some((edge) => !nodeIds.has(edge.from) || !nodeIds.has(edge.to))) errors.push('Há conexões com nós inexistentes.')
  if (hasCycle(graph)) errors.push('O grafo deve ser acíclico.')

  for (const source of sources) {
    const owned = boundRunes.some((rune) => rune.id === source.runeId && rune.element === source.element)
    if (!owned) errors.push(`A fonte ${source.id} não referencia uma runa vinculada válida.`)
  }

  const cost = costForCalls(sourceElements)
  if (Object.keys(cost).some((element) => (mana[element as keyof ManaPool] ?? 0) < cost[element as keyof ManaPool])) {
    errors.push('MP insuficiente para executar a construção.')
  }

  return { valid: errors.length === 0, errors, requiredCircle, sourceElements }
}
