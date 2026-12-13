import { key, prefab, type Resource, type Tile } from './terrain'

export const resources = ['food', 'stone', 'wood'] as const
export const labels = { food: 'Alimento', stone: 'Pedra', wood: 'Madeira' }
export const cycle = 60000
export const capacity = 24
export const orders = [
  { give: 'wood', cost: 2, take: 'stone', quantity: 3 },
  { give: 'stone', cost: 3, take: 'wood', quantity: 2 },
  { give: 'wood', cost: 1, take: 'food', quantity: 2 },
  { give: 'food', cost: 2, take: 'wood', quantity: 1 },
] as const

type Stock = Record<Resource, number>
export function startVillage(now = Date.now()) {
  return {
    started: now,
    settled: now,
    market: { wood: 6, stone: 9, food: 6 },
    pantry: { wood: 0, stone: 0, food: 0 },
    job: 'food' as Resource,
    shifts: 0,
  }
}
type Village = ReturnType<typeof startVillage>
export interface Route {
  resource: Resource
  path: Tile[]
  yield: number
}
type Read = (x: number, z: number) => Tile

// Breadth-first traversal prefers the nearest productive site reachable on foot.
export function routesFrom(origin: Tile, read: Read, limit = 9) {
  const routes: Partial<Record<Resource, Route>> = {}
  if (origin.cursed || origin.fire) return routes
  const queue: Tile[][] = [[origin]]
  const seen = new Set([key(origin.x, origin.z)])
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i]!
    if (path.length > limit) continue
    const current = path[path.length - 1]!
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const) {
      const x = current.x + dx,
        z = current.z + dz,
        id = key(x, z)
      if (seen.has(id)) continue
      const t = read(x, z)
      if (t.fire || t.cursed || t.surface === 'lava' || (t.surface === 'water' && t.kind !== 'bridge')) continue
      if (Math.abs(current.level - t.level) > 1 && current.kind !== 'stairs' && t.kind !== 'stairs') continue
      seen.add(id)
      const component = t.kind && prefab(t.kind)
      const resource = component?.yield
      if (resource && !routes[resource] && !t.growth) {
        routes[resource] = { resource, path: [...path, t], yield: t.irrigated ? 4 : 2 }
        if (routes.food && routes.wood && routes.stone) return routes
      }
      if (!component?.solid || t.open) queue.push([...path, t])
    }
  }
  return routes
}

export function settle(v: Village, now: number, market: ReturnType<typeof routesFrom>, household?: Route) {
  const elapsed = Math.floor((now - v.settled) / cycle)
  if (elapsed < 1) return false
  v.settled += elapsed * cycle
  for (const r of resources) {
    const route = market[r]
    if (route && v.market[r] < capacity) v.market[r] = Math.min(capacity, v.market[r] + route.yield * elapsed)
  }
  if (household) {
    const r = household.resource
    v.pantry[r] = Math.min(capacity, v.pantry[r] + household.yield * elapsed)
    v.shifts += elapsed
  }
  return true
}

export function exchange(v: Village, bag: Stock, order: number) {
  const offer = orders[order]
  if (!offer) return 'Oferta indisponível.'
  const { give, cost, take, quantity } = offer
  if (bag[give] < cost) return 'Você precisa de ' + cost + ' de ' + labels[give].toLowerCase() + '.'
  if (v.market[take] < quantity) return 'Estoque insuficiente. Confira a rota de entrega.'

  bag[give] -= cost
  bag[take] += quantity
  v.market[give] += cost
  v.market[take] -= quantity
  return ''
}

// A trip includes a stop at the resource and a return to the stall or home.
export function workerPose(route: Route, phase: number) {
  const travel = phase < 0.4 ? phase / 0.4 : phase < 0.6 ? 1 : Math.max(0, (1 - phase) / 0.4)
  const path = route.path
  const offset = 0.32 + travel * (path.length - 1 - 0.64)
  const index = Math.floor(offset)
  const a = path[index]!,
    b = path[index + 1]!
  const f = offset - index
  return {
    x: a.x + (b.x - a.x) * f,
    z: a.z + (b.z - a.z) * f,
    level: a.level + (b.level - a.level) * f,
    angle: Math.atan2(b.x - a.x, b.z - a.z) + (phase > 0.6 ? Math.PI : 0),
    walking: phase < 0.4 || phase > 0.6,
  }
}
