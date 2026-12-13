import rows from './catalogRecipes.json'
import { spells } from './catalog'
import type { Geometry, Ring } from './formula'
import { ELEMENTS, type RuneElement } from './types'

export interface CatalogRecipe {
  id: string
  elements: RuneElement[]
  geometry: Geometry
  rings: Ring[]
}
export const catalogRecipes = rows as CatalogRecipe[]
const byId = new Map(spells.map(s => [s.id, s]))
const recipeKey = (elements: RuneElement[], geometry: Geometry, rings: Ring[]) =>
  [[...new Set(elements)].sort().join('+'), geometry, rings.join('+')].join('/')
const index = new Map(catalogRecipes.map(r => [recipeKey(r.elements,r.geometry,r.rings), byId.get(r.id)!]))

export function matchCatalog(counts: Record<RuneElement,number>, geometry: Geometry, rings: Ring[]) {
  const elements = ELEMENTS.filter(e => counts[e] > 0)
  return index.get(recipeKey(elements,geometry,rings))
}

export const starterElements: RuneElement[] = ['fire','water','earth']
export const milestones = [1, 3, 6, 10]
const storageKey = 'ronebound.catalog-progress.v1'
export interface Discoveries { found: string[]; attuned: RuneElement[] }
export function loadDiscoveries(): Discoveries {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    const found: string[] = Array.isArray(data.found)
      ? [...new Set<string>(data.found.filter((id: string) => byId.has(id)))] : []
    const attuned = ELEMENTS.filter(e => !starterElements.includes(e) && Array.isArray(data.attuned) && data.attuned.includes(e))
    return { found, attuned: attuned.slice(0,milestones.filter(n => found.length >= n).length) }
  } catch { return { found: [], attuned: [] } }
}
export function saveDiscoveries(progress: Discoveries) {
  try { localStorage.setItem(storageKey,JSON.stringify(progress)) } catch { /* disponível durante a sessão */ }
}
