import { describe, expect, it } from 'vitest'
import { routesFrom, capacity, cycle, startVillage, workerPose } from './village'
import { newSave, World } from './world'
import { generate, type Tile } from './terrain'

const village = generate(0, 0)
const far = generate(140, 160)
function setup() {
  const data = newSave()
  data.village = startVillage(0)
  data.family = 'Serra'
  data.home = '1,0'
  data.changes[data.home] = { ...generate(1, 0), kind: 'home', owned: true, family: data.family }
  return new World(data)
}

describe('moradores e comércio', () => {
  it('preserva os custos e o estoque da banca sem permitir compras a distância', () => {
    const w = setup()
    w.trade(far, 0)
    expect(w.data.wood).toBe(14)
    for (let i = 0; i < 4; i++) w.trade(village, 0)
    expect(w.data).toMatchObject({ wood: 8, stone: 19 })
    expect(w.data.village.market).toMatchObject({ wood: 12, stone: 0 })
    w.trade(village, 1)
    expect(w.data).toMatchObject({ wood: 10, stone: 16 })
    expect(w.data.village.market).toMatchObject({ wood: 10, stone: 3 })
  })
  it('encontra um desvio e interrompe entregas se o último acesso fechar', () => {
    const read = (x: number, z: number): Tile => ({
      x,
      z,
      level: 0,
      surface: 'grass',
      biome: 'earth',
      kind: x === 2 && z === 0 ? 'crop' : x === 1 && z === 0 ? 'gate' : undefined,
    })
    const path = routesFrom(read(0, 0), read, 4).food!
    expect(path.path.length).toBe(5)
    expect(workerPose(path, 0.5).walking).toBe(false)
    expect(workerPose(path, 0).x).toBeCloseTo(workerPose(path, 1).x)
    expect(routesFrom(read(0, 0), read, 3).food).toBeUndefined()
    expect(routesFrom(read(0, 0), (x, z) => ({ ...read(x, z), open: true }), 3).food?.path).toHaveLength(3)
  })
  it('produz fora dos chunks ativos, preserva a fração do turno e não duplica a entrega ao reabrir', () => {
    const w = setup()
    w.cache.stream(far.x, far.z)
    w.tick(2.75 * cycle, far)
    expect(w.data.village.pantry.food).toBe(4)
    const copy = new World(JSON.parse(JSON.stringify(w.data)))
    copy.tick(2.95 * cycle, far)
    expect(copy.data.village.pantry.food).toBe(4)
    copy.assign('wood')
    copy.tick(3 * cycle, far)
    expect(copy.data.village.pantry).toEqual({ food: 4, wood: 2, stone: 0 })
    copy.collect(far)
    expect(copy.data.food).toBe(3)
    copy.collect(village)
    copy.collect(village)
    expect(copy.data).toMatchObject({ food: 7, wood: 16 })
    copy.tick(5000 * cycle, far)
    expect(copy.data.village.pantry.wood).toBe(capacity)
    expect(copy.data.village.market.food).toBe(capacity)
  })
  it('suspende o trabalho em um lar corrompido e retoma após purificação', () => {
    const w = setup()
    w.apply(w.at(1, 0), 'dark', 'Corrupção', village)
    w.tick(cycle, far)
    expect(w.data.village.shifts).toBe(0)
    w.apply(w.at(1, 0), 'light', 'Purificação', village)
    w.tick(2 * cycle, far)
    expect(w.data.village.shifts).toBe(1)
  })
  it('calcula as entregas após o retorno de uma horta sem pagar turnos bloqueados', () => {
    const w = setup()
    w.data.changes['-2,1'] = {
      x: -2,
      z: 1,
      level: 0,
      surface: 'grass',
      biome: 'earth',
      regrow: 'crop',
      growth: cycle * 2.5,
    }
    w.tick(5 * cycle, far)
    expect(w.data.village.pantry.food).toBe(6)
    expect(w.data.village.market.food).toBe(12)
  })
  it('apaga e regenera uma árvore distante após um intervalo longo', () => {
    const w = setup()
    w.apply(w.at(-1, 2), 'fire', 'Fogo', village, 1, false, 0)
    w.tick(130000, far)
    expect(w.at(-1, 2).kind).toBe('tree')
    expect(w.at(-1, 2).fire).toBeUndefined()
  })
})
