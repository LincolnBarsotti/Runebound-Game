import { describe, expect, it } from 'vitest'
import { CHUNK, chunk, generate, key, RegionCache, TILE, type Tile } from './terrain'
import { World, affinity, newSave } from './world'
import { ELEMENTS } from '../runes/types'

const origin = generate(0, 0)
const base = (x: number, z: number): Tile => ({ x, z, level: 0, surface: 'grass', biome: 'earth' })
describe('regiões do vale', () => {
  it('mantém 25 regiões e endereça blocos negativos sem costuras', () => {
    const cache = new RegionCache()
    cache.stream(0, 0)
    expect(cache.chunks.size).toBe(25)
    expect(cache.chunks.get('0,0')).toHaveLength(CHUNK ** 2)
    expect(chunk(-16)).toBe(0)
    expect(chunk(-17)).toBe(-1)
    for (const x of [-48, -17, -16, 0, 15, 16, 47]) expect(cache.at(x, -17)).toEqual(generate(x, -17))
    cache.stream(190, -220)
    expect(cache.chunks.size).toBe(25)
    expect(cache.chunks.has('0,0')).toBe(false)
    expect(new Set(ELEMENTS.map((_, i) => generate(15 * i, 0).biome))).toEqual(new Set(ELEMENTS))
  })
  it('preserva a construção, a rotação e os custos após descarregar e restaurar', () => {
    let json = ''
    const w = new World(newSave(), (data) => {
      json = JSON.stringify(data)
    })
    w.build(w.at(1, 0), 'home', 2, origin, true)
    w.build(w.at(1, 0), 'tower', 0, origin, true)
    w.cache.stream(230, 155)
    const copy = new World(JSON.parse(json))
    expect(copy.at(1, 0)).toMatchObject({ kind: 'home', turn: 2, owned: true })
    expect(copy.data).toMatchObject({ wood: 9, stone: 8 })
    expect(generate(1, 0).kind).toBeUndefined()
  })
  it('exige uma torre própria, território e uma casa para fundar uma família', () => {
    const w = new World()
    w.data.stone = 12
    w.build(w.at(1, 0), 'tower', 0, origin, true)
    w.build(w.at(-1, 0), 'home', 0, origin, true)
    const family = () => w.interact(w.at(-1, 0), origin, 'family', 'Vale', () => {})
    family()
    expect(w.data.family).toBe('')
    w.build(w.at(1, 0), 'claim', 0, origin, true)
    family()
    expect(w.data.family).toBe('Vale')
    expect(w.data.food).toBe(0)
    w.build(w.at(-1, 0), 'remove', 0, origin, true)
    expect(w.at(-1, 0).family).toBe('Vale')
  })
  it('bloqueia muralhas e desníveis e libera a passagem com uma escada', () => {
    const w = new World()
    const to = { x: TILE, z: 0 }
    w.build(w.at(1, 0), 'wall', 0, origin, true)
    expect(w.canWalk(origin, to)).toBe(false)
    w.apply(w.at(1, 0), 'earth', 'Terra', origin)
    for (let i = 0; i < 2; i++) w.build(w.at(1, 0), 'raise', 0, origin, true)
    expect(w.canWalk(origin, to)).toBe(false)
    w.build(w.at(1, 0), 'stairs', 0, origin, true)
    expect(w.canWalk(origin, to)).toBe(true)
  })
})
describe('reações ambientais', () => {
  it('propaga fogo, apaga uma árvore e regenera outra', () => {
    const w = new World()
    for (const x of [1, 2]) w.data.changes[key(x, 1)] = { ...base(x, 1), kind: 'tree' }
    w.apply(w.at(1, 1), 'fire', 'Fogo', origin, 1, false, 0)
    w.apply(w.at(1, 1), 'wind', 'Vento', origin, 1, false, 10)
    expect(affinity(w.at(2, 1))).toBe('fire')
    w.apply(w.at(1, 1), 'water', 'Água', origin)
    w.tick(5100, origin)
    expect(w.at(1, 1).kind).toBe('tree')
    expect(w.at(2, 1)).toMatchObject({ surface: 'ash', regrow: 'tree' })
    w.tick(126000, origin)
    expect(w.at(2, 1)).toMatchObject({ surface: 'grass', kind: 'tree' })
  })
  it('congela o rio, adia o degelo sob o jogador e permite travessia na ponte', () => {
    const w = new World()
    const river = { x: 3 * TILE, z: TILE }
    expect(w.canWalk(origin, river)).toBe(false)
    expect(w.canWalk(origin, { x: 3 * TILE, z: 0 })).toBe(true)
    w.apply(w.at(3, 1), 'water', 'Gelo', origin, 1, false, 0)
    expect(w.canWalk(origin, river)).toBe(true)
    w.tick(21000, w.at(3, 1))
    expect(w.at(3, 1).surface).toBe('ice')
    w.tick(22000, origin)
    expect(w.at(3, 1).surface).toBe('water')
  })
  it('permite corromper, purificar, derrotar e reanimar criaturas', () => {
    const w = new World()
    const cast = (name: string) => w.apply(w.at(5, 1), 'dark', name, origin)
    cast('Corrupção')
    expect(w.at(5, 1).cursed).toBe(true)
    cast('Purificação')
    expect(w.at(5, 1).cursed).toBeUndefined()
    w.apply(w.at(5, 1), 'fire', 'Fogo', origin, 3, true)
    expect(w.at(5, 1).kind).toBe('remains')
    cast('Necromancia')
    expect(w.at(5, 1)).toMatchObject({ kind: 'monster', tame: true })
    expect(w.data.kills).toBe(1)
  })
})

describe('uso dos componentes', () => {
  it('a muralha oferece cobertura e o portão aberto libera o disparo', () => {
    const w = new World()
    const end = { x: TILE * 3, z: 0 }
    w.build(w.at(1, 0), 'gate', 1, origin, true)
    expect(w.cover(origin, end)?.kind).toBe('gate')
    w.interact(w.at(1, 0), origin, 'interact', '', () => {})
    expect(w.cover(origin, end)).toBeUndefined()
  })
  it('tranca o baú e mantém o conteúdo até a abertura', () => {
    const w = new World()
    w.build(w.at(1, 0), 'chest', 0, origin, true)
    const act = (op: string) => w.interact(w.at(1, 0), origin, op, '', () => {})
    act('deposit')
    act('lock')
    act('interact')
    expect(w.at(1, 0).stock).toBe(1)
    act('lock')
    act('interact')
    expect(w.at(1, 0).stock).toBe(0)
    expect(w.data.wood).toBe(12)
  })
  it('a irrigação dobra a colheita sem duplicar a coleta', () => {
    const w = new World()
    w.apply(w.at(-2, 1), 'water', 'Água', origin)
    for (let i = 0; i < 2; i++) w.interact(w.at(-2, 1), origin, 'interact', '', () => {})
    expect(w.data.food).toBe(9)
    expect(w.at(-2, 1).growth).toBeDefined()
  })
})
