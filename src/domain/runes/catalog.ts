import catalog from './catalog.json'

export type CatalogSpell = (typeof catalog)[number]
export const spells = catalog

export function normalizeName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}
