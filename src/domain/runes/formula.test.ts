import { describe, expect, it } from 'vitest'
import { compileFormula, type Formula } from './formula'
import { createRune } from './factory'

const inventory = (['fire','water','earth'] as const).map(element => createRune({ id: element, element, seed: element, ownerId: 'p', origin: 'innate', state: 'bound' }))
const formula = (): Formula => ({ core:'fire', geometry:'line', vertices:[{id:1,runeId:'water',to:0,link:'mix'}], rings:[] })
const compile = (f: Formula) => compileFormula(f,inventory,'p',2)
describe('gramática da fórmula', () => {
  it('distingue fusão e amplificação com as mesmas fontes e custo', () => {
    const f = formula()
    const a = compile(f).program!
    f.vertices[0]!.link = 'boost'
    const b = compile(f).program!
    expect([a.reaction.name,b.reaction.name]).toEqual(['Vapor','Fogo'])
    expect(b.radius).toBeGreaterThan(a.radius)
    expect(b.cost).toEqual(a.cost)
  })
  it('propaga a interação pelo encadeamento e rejeita ciclos e vértices soltos', () => {
    const f = formula()
    f.vertices.push({id:2,runeId:'earth',to:1,link:'mix'})
    f.vertices[0]!.link = 'boost'
    expect(compile(f).program?.reaction.name).toBe('Fogo')
    f.vertices[0]!.to = 2
    expect(compile(f).error).toContain('ciclo')
    f.vertices[0]!.to = null
    expect(compile(f).program).toBeUndefined()
  })
  it('aplica os anéis ao comportamento e exige posse das runas', () => {
    const f = formula()
    const base = compile(f).program!
    f.rings = ['reach','sustain']
    const altered = compile(f).program!
    expect(altered.radius).toBeGreaterThan(base.radius)
    expect(altered.duration).toBeGreaterThan(base.duration)
    expect(compileFormula(f,inventory,'outro',2).program).toBeUndefined()
  })
})
