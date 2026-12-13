import { normalizeName, type CatalogSpell } from './catalog'
import { attackModes, attackRanges, attackLabels, isStrike } from './attackCapabilities'
import type { Geometry } from './formula'

const forms = {
  point: ['Encantamento'],
  circle: ['Área', 'Aura'],
  triangle: ['Área', 'Conjuração'],
  square: ['Área', 'Conjuração', 'Controle'],
  pentagon: ['Invocação'],
  hexagon: ['Área', 'Conjuração'],
  line: ['Lançamento'],
  spiral: ['Lançamento', 'Canalização'],
} as const satisfies Record<Geometry, readonly string[]>

export function classifySpell(spell: CatalogSpell, geometry: Geometry) {
  const modes = attackModes(spell.id)
  const formsOfUse = [...forms[geometry], ...modes.filter(isStrike).map(mode => attackLabels[mode])]
  const applications = new Set<string>(formsOfUse)
  const name = normalizeName(spell.name)
  if (/\b(cura\b|curativ|regener|restaurador)/.test(name)) applications.add('Cura')
  if (/\b(barreira|protecao|armadura|escudo)\b/.test(name)) applications.add('Proteção')
  if (/\b(chuva|mare|nevoa|tempestade|tornado|nevasca|terremoto)\b/.test(name)) applications.add('Área')
  if (/\binvocacao\b/.test(name)) applications.add('Invocação')
  return { ranges: attackRanges(modes), applications: [...applications] }
}
