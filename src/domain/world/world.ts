import { cycle, exchange, labels, orders, resources, routesFrom, settle, startVillage } from './village'
import { normalizeName } from '../runes/catalog'
import type { RuneElement } from '../runes/types'
import { grid, key, prefab, territory, RegionCache, TILE, type Tile, type Tool } from './terrain'

export const storageKey = 'runebound.world.v1'
export const newSave = () => ({
  village: startVillage(),
  wood: 14,
  stone: 10,
  food: 3,
  claims: [] as string[],
  changes: {} as Record<string, Tile>,
  family: '',
  home: '',
  history: [] as string[],
  kills: 0,
})
export type Save = ReturnType<typeof newSave>
export type Point = { x: number; z: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const house = (t: Tile) => t.kind === 'home' || t.kind === 'lodge'
export function affinity(t: Tile): RuneElement {
  if (t.cursed) return 'dark'
  if (t.charged) return 'electric'
  if (t.fire || t.surface === 'lava') return 'fire'
  if (t.surface === 'water' || t.surface === 'ice') return 'water'
  return (t.kind && prefab(t.kind).affinity) || t.biome
}
function clear(t: Tile) {
  delete t.kind
  delete t.hp
  delete t.owned
  delete t.open
  delete t.tame
  delete t.fire
  delete t.locked
  delete t.irrigated
  delete t.stock
  delete t.growth
  delete t.regrow
  delete t.decay
  delete t.visited
  delete t.family
}
function destroy(t: Tile, now: number) {
  const old = t.kind
  clear(t)
  if (old === 'wolf' || old === 'monster') {
    t.kind = 'remains'
    t.decay = now + 90000
  }
  if (old === 'tree' || old === 'pine' || old === 'crop') {
    t.regrow = old
    t.growth = now + 120000
  }
}
export class World {
  cache = new RegionCache()
  revision = 0
  constructor(
    public data: Save = newSave(),
    private persist?: (data: Save) => void,
  ) {}
  private routeVersion = -1
  private routes = { market: {} as ReturnType<typeof routesFrom>, house: {} as ReturnType<typeof routesFrom> }
  deliveries() {
    if (this.routeVersion !== this.revision) {
      const read = (x: number, z: number) => this.at(x, z)
      const house = this.data.changes[this.data.home]
      this.routes = { market: routesFrom(this.at(-1, -1), read), house: house ? routesFrom(house, read) : {} }
      this.routeVersion = this.revision
    }
    return this.routes
  }
  trade(player: Tile, order: number) {
    const merchant = this.at(-1, -1)
    if (distance(merchant, player) > 2.3) return 'Aproxime-se da banca em −1, −1.'
    if (merchant.cursed || merchant.fire) return 'A banca está fechada. Restaure o local.'
    const error = exchange(this.data.village, this.data, order)
    if (error) return error
    const offer = orders[order]!
    return this.save('Iara entregou ' + offer.quantity + ' de ' + labels[offer.take].toLowerCase() + '.')
  }
  assign(job: (typeof resources)[number]) {
    if (!this.data.family) return 'Funde uma família primeiro.'
    this.data.village.job = job
    return this.save('Ofício da família ' + this.data.family + ' · ' + labels[job], true)
  }
  collect(player: Tile) {
    const house = this.data.changes[this.data.home]
    if (!house || distance(player, house) > 2.3) return 'Aproxime-se do lar em ' + this.data.home + '.'
    if (house.locked || house.cursed) return 'Destranque ou purifique o lar primeiro.'
    const goods = this.data.village.pantry
    const contents = resources.filter((r) => goods[r]).map((r) => goods[r] + ' de ' + labels[r].toLowerCase())
    if (!contents.length) return 'O depósito está vazio.'
    for (const r of resources) {
      this.data[r] += goods[r]
      goods[r] = 0
    }
    return this.save('Família ' + this.data.family + ' entregou ' + contents.join(', ') + '.', true)
  }
  at(x: number, z: number) {
    return this.data.changes[key(x, z)] ?? this.cache.at(x, z)
  }
  under(p: Point) {
    return this.at(grid(p.x), grid(p.z))
  }
  edit(t: Tile) {
    const next = { ...t }
    this.data.changes[key(t.x, t.z)] = next
    return next
  }
  save(message: string, log = false) {
    if (log) this.data.history = [message, ...this.data.history].slice(0, 12)
    this.revision++
    this.persist?.(this.data)
    return message
  }
  canWalk(from: Point, to: Point) {
    const a = this.under(from),
      b = this.under(to)
    if (a === b && !b.kind) return true
    if (b.surface === 'water' && b.kind !== 'bridge') return false
    if (Math.abs(a.level - b.level) > 1 && a.kind !== 'stairs' && b.kind !== 'stairs') return false
    if (b.kind && prefab(b.kind).solid && !b.open) {
      const r = house(b) || b.kind === 'tower' || b.kind === 'temple' ? 1.93 : 1.12
      const x = Math.abs(to.x - b.x * TILE),
        z = Math.abs(to.z - b.z * TILE)
      if (['wall', 'gate', 'fence'].includes(b.kind)) return ((b.turn ?? 0) % 2 ? x : z) > 0.48
      if (Math.hypot(x, z) < r) return false
    }
    return true
  }
  // Trace the path through intermediate cells, leaving the target itself selectable.
  cover(from: Point, to: Point) {
    const count = Math.ceil(distance(from, to) / (TILE * 0.25))
    const start = this.under(from),
      end = this.under(to)
    for (let i = 1; i < count; i++) {
      const t = this.under({
        x: from.x + ((to.x - from.x) * i) / count,
        z: from.z + ((to.z - from.z) * i) / count,
      })
      if (!distance(t, start) || !distance(t, end)) continue
      if (
        t.level > start.level + 1 ||
        (!t.open && t.kind && ['wall', 'gate', 'home', 'lodge', 'tower', 'temple'].includes(t.kind))
      )
        return t
    }
  }
  build(cell: Tile, tool: Tool, turn: number, player: Tile, earth: boolean) {
    const d = this.data
    if (distance(cell, player) > 9) return 'Fora do alcance de construção.'
    if (tool === 'claim') {
      const id = territory(cell.x, cell.z)
      if (d.claims.includes(id)) return 'Este território já pertence a você.'
      if (!cell.owned || cell.kind !== 'tower')
        return 'Construa uma torre e selecione-a para reivindicar esta região.'
      if (d.stone < 3) return 'A conquista requer 3 pedras.'
      d.stone -= 3
      d.claims.push(id)
      return this.save('Território ' + id + ' conquistado.', true)
    }
    if (!distance(cell, player) || (!cell.x && (cell.z === 0 || cell.z === -1)))
      return 'Espaço reservado ao personagem ou ao treino.'
    if (tool === 'remove') {
      if (!cell.owned || cell.family || cell.stock) return 'Remova apenas suas obras desocupadas e vazias.'
      const t = this.edit(cell)
      if (!t.kind) t.surface = 'grass'
      else {
        d.wood += Math.floor((prefab(t.kind).cost ?? 0) / 2)
        clear(t)
      }
      delete t.owned
      return this.save('Obra removida.')
    }
    if (cell.kind) return 'Espaço ocupado.'
    if (tool === 'lower' || tool === 'raise') {
      if (!earth) return 'Requer afinidade com Terra na alma.'
      if (
        cell.surface === 'water' ||
        cell.level + (tool === 'lower' ? -1 : 1) < 0 ||
        cell.level + (tool === 'lower' ? -1 : 1) > 5
      )
        return 'Limite do terreno.'
      if (d.stone < 1) return 'Falta 1 pedra.'
      d.stone--
      this.edit(cell).level += tool === 'lower' ? -1 : 1
      return this.save('Relevo alterado.')
    }
    if ((tool === 'bridge') !== (cell.surface === 'water') || cell.surface === 'lava' || cell.surface === 'ice')
      return 'A ponte exige água. As demais obras exigem solo firme.'
    if (tool === 'road' && cell.surface === 'road') return 'Já existe uma estrada aqui.'
    const p = tool === 'road' ? { cost: 0, mineral: 1 } : prefab(tool)
    if (p.cost === undefined || d.wood < p.cost || d.stone < (p.mineral ?? 0)) return 'Recursos insuficientes.'
    d.wood -= p.cost
    d.stone -= p.mineral ?? 0
    const t = this.edit(cell)
    clear(t)
    t.owned = true
    t.turn = turn
    if (tool === 'road') t.surface = 'road'
    else t.kind = tool
    return this.save((tool === 'road' ? 'Estrada' : prefab(tool).label) + ' em ' + key(t.x, t.z) + '.', true)
  }
  interact(cell: Tile, player: Tile, action: string, name: string, discover: (e: RuneElement) => void) {
    if (distance(cell, player) > 2.3) return 'Aproxime-se para interagir.'
    if (!cell.kind) return 'Nada para coletar aqui.'
    const d = this.data,
      p = prefab(cell.kind)
    if (cell.fire) return 'Apague o incêndio com Água.'
    if (cell.cursed) return 'Purifique com Luz antes de interagir.'
    if (action === 'lock') {
      if (!cell.owned || !['gate', 'chest', 'home', 'lodge'].includes(cell.kind))
        return 'Escolha um portão, baú ou lar de sua propriedade.'
      if (cell.open) return 'Feche antes de trancar.'
      this.edit(cell).locked = !cell.locked
      return this.save(cell.locked ? 'Destrancado.' : 'Trancado.')
    }
    if (cell.locked && !cell.charged) return 'Trancado. Use a chave da propriedade ou uma runa elétrica.'
    if (cell.kind === 'merchant') {
      if (action === 'trade') return this.trade(player, 0)
      return 'Iara • Selecione Trocar e clique em mim. Dou 3 pedras por 2 madeiras.'
    }
    if (house(cell)) {
      if (action === 'family') {
        if (!cell.owned || !d.claims.includes(territory(cell.x, cell.z)))
          return 'Escolha sua casa em um território conquistado.'
        if (d.family) return 'Sua família já possui um lar.'
        if (!name.trim() || d.food < 3) return 'Informe um sobrenome e reúna 3 alimentos.'
        d.food -= 3
        d.family = name.trim().slice(0, 24)
        d.home = key(cell.x, cell.z)
        this.edit(cell).family = d.family
        return this.save('Família ' + d.family + ' fundada em ' + d.home + '.', true)
      }
      if (cell.open && !distance(cell, player)) return 'Saia da casa antes de fechá-la.'
      this.edit(cell).open = !cell.open
      return this.save(cell.open ? 'Casa fechada.' : 'Interior aberto. Entre para explorar.')
    }
    if (cell.kind === 'gate') {
      if (!distance(cell, player)) return 'Saia do portão antes de fechá-lo.'
      if (!cell.owned && !cell.charged && !cell.open) return 'Portão trancado.'
      this.edit(cell).open = !cell.open
      return this.save(cell.open ? 'Portão fechado.' : 'Portão aberto.')
    }
    if (cell.kind === 'chest') {
      const stock = cell.stock ?? (cell.owned ? 0 : 4)
      if (action === 'deposit') {
        if (!d.wood) return 'Sem madeira.'
        d.wood--
        this.edit(cell).stock = stock + 1
        return this.save('Baú com ' + (stock + 1) + ' madeiras.')
      }
      if (!stock) return 'Baú vazio.'
      d.wood += stock
      this.edit(cell).stock = 0
      return this.save('Retirou ' + stock + ' madeiras.')
    }
    if (cell.kind === 'temple' || cell.kind === 'altar' || cell.kind === 'beacon') {
      const e = cell.kind === 'altar' && cell.x === 1 && cell.z === -2 ? 'wind' : affinity(cell)
      discover(e)
      this.edit(cell).visited = true
      return this.save('Afinidade registrada no Grimório. Estude a runa no Receptáculo.')
    }
    if (p.yield) {
      if (cell.growth) return 'Aguarde a regeneração.'
      const t = this.edit(cell)
      const amount = cell.irrigated ? 6 : 3
      d[p.yield] += amount
      if (cell.kind === 'cave') t.growth = Date.now() + 60000
      else destroy(t, Date.now())
      return this.save('+' + amount + ' ' + { wood: 'madeiras', food: 'alimentos', stone: 'pedras' }[p.yield])
    }
    return p.label + ' · ' + (cell.hp ?? p.hp) + ' de resistência.'
  }
  damage(t: Tile, amount: number, now: number) {
    if (!t.kind || t.kind === 'merchant' || t.family) return
    t.hp = (t.hp ?? prefab(t.kind).hp) - amount
    if (t.hp <= 0) {
      if (t.kind === 'monster' && !t.tame) {
        this.data.kills++
        this.data.stone += 2
      }
      destroy(t, now)
    }
  }
  apply(
    cell: Tile,
    element: RuneElement,
    name: string,
    player: Tile,
    power = 1,
    attack = false,
    now = Date.now(),
  ) {
    if (cell.x === 0 && (cell.z === 0 || cell.z === -1) && !cell.kind) return 'O círculo de treino está protegido.'
    const t = this.edit(cell),
      spell = normalizeName(name),
      duration = now + 20000 * power
    const burn = (v: Tile) => {
      if (v.kind && prefab(v.kind).burns && !v.family) v.fire = now + 1000
    }
    const restore = () => {
      delete t.cursed
      delete t.fire
      if (t.surface === 'ash') t.surface = 'grass'
      if (t.regrow) {
        t.kind = t.regrow
        delete t.regrow
        delete t.growth
      }
      if (t.kind === 'wolf') t.tame = true
    }
    if (spell.startsWith('gelo') && t.surface === 'water' && !t.kind) {
      t.surface = 'ice'
      t.thaw = duration
    } else if (spell.startsWith('magma') && !t.kind) {
      t.surface = 'lava'
      t.biome = 'fire'
    } else if (spell.startsWith('cristal') && !t.kind && distance(t, player)) {
      clear(t)
      t.kind = 'crystal'
    } else if (spell === 'lama') t.surface = 'mud'
    else if (/^(nevoa|vapor)/.test(spell)) t.mist = duration
    else if (spell === 'purificacao') restore()
    else if (spell === 'manipulacao animal' && t.kind === 'wolf') t.tame = true
    else if (spell === 'necromancia' && t.kind === 'remains') {
      clear(t)
      t.kind = 'monster'
      t.tame = true
    } else if (spell === 'corrupcao') t.cursed = true
    else if (spell === 'fogo negro' || spell === 'chama negra') this.damage(t, 6 * power, now)
    else if (spell === 'magnetismo' && t.kind === 'chest') this.shift(t, player, -1)
    else
      switch (element) {
        case 'dark':
          if (t.kind === 'remains') {
            clear(t)
            t.kind = 'monster'
            t.tame = true
          } else t.cursed = true
          break
        case 'light':
          restore()
          break
        case 'fire':
          if (t.surface === 'ice') {
            t.surface = 'water'
            delete t.thaw
          } else if (t.surface === 'water') t.mist = duration
          else burn(t)
          break
        case 'water':
          if (t.fire) delete t.fire
          else if (t.surface === 'lava') t.surface = 'ash'
          else if (t.kind === 'crop') t.irrigated = true
          else if (t.regrow) restore()
          else if (!t.kind && distance(t, player) && t.surface === 'grass' && !t.regrow) t.surface = 'water'
          break
        case 'earth':
          if (t.kind === 'wall') this.damage(t, 15, now)
          else if (!t.kind && distance(t, player)) {
            t.level = Math.min(5, t.level + 1)
            t.surface = 'grass'
            delete t.thaw
          }
          break
        case 'wind':
          delete t.mist
          if (t.fire) {
            for (const [x, z] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ] as const) {
              const v = this.at(t.x + x, t.z + z)
              if (v.kind && prefab(v.kind).burns) burn(this.edit(v))
            }
          } else if (t.kind === 'chest' || t.kind === 'bench') this.shift(t, player, 1)
          break
        case 'electric':
          t.charged = duration
          if (t.kind === 'gate') {
            t.open = true
            t.locked = false
          }
          if (t.kind === 'beacon')
            for (let i = -2; i <= 2; i++)
              for (let j = -2; j <= 2; j++) {
                const v = this.at(t.x + i, t.z + j)
                if (v.kind === 'gate') Object.assign(this.edit(v), { open: true, locked: false })
              }
      }
    if (attack && cell.kind === t.kind && !t.tame) this.damage(t, Math.ceil(3 * power), now)
    return this.save(
      name +
        ' em ' +
        key(t.x, t.z) +
        (t.fire ? ' · Incêndio' : t.tame ? ' · Aliado' : t.cursed ? ' · Corrupção' : ''),
    )
  }
  shift(t: Tile, player: Tile, sign: number) {
    const dx = t.x - player.x,
      dz = t.z - player.z
    const dest = this.at(
      t.x + (Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) * sign : 0),
      t.z + (Math.abs(dx) < Math.abs(dz) ? Math.sign(dz) * sign : 0),
    )
    if (dest.kind || !distance(dest, player) || dest.surface !== 'grass') return
    Object.assign(this.edit(dest), { kind: t.kind, hp: t.hp, stock: t.stock, owned: t.owned, turn: t.turn })
    clear(t)
  }
  tick(now: number, player: Tile) {
    const v = this.data.village
    const timed = Object.values(this.data.changes).filter(
      (t) => t.fire || t.growth || t.thaw || t.decay || t.charged || t.mist,
    )
    // Batch missed shifts, splitting only where a delivery route could change.
    const boundaries = new Set<number>([now])
    for (const t of timed) {
      const burnEnd = t.fire && t.kind ? t.fire + ((t.hp ?? prefab(t.kind).hp) - 1) * 1000 : undefined
      for (const event of [t.growth, t.thaw, burnEnd, burnEnd && burnEnd + 120000]) {
        if (!event || event > now) continue
        const previous = v.settled + Math.floor((event - v.settled - 1) / cycle) * cycle
        if (previous > v.settled) boundaries.add(previous)
      }
    }
    let changed = false
    for (const time of [...boundaries].sort((a, b) => a - b)) {
      if (this.advanceTiles(time, player, timed)) {
        this.routeVersion = -1
        changed = true
      }
      if (time >= v.settled + cycle) {
        const { market, house } = this.deliveries()
        settle(v, time, market, house[v.job])
        changed = true
      }
    }
    if (changed) this.save('')
  }
  private advanceTiles(now: number, player: Tile, tiles: Tile[]) {
    let changed = false
    for (const t of tiles) {
      // Deadlines are absolute. Timed changes also resolve outside the active chunks.

      if (t.fire && now >= t.fire) {
        const ticks = Math.floor((now - t.fire) / 1000) + 1
        const health = t.hp ?? (t.kind ? prefab(t.kind).hp : 1)
        const destroyedAt = t.fire + (health - 1) * 1000
        t.fire += ticks * 1000
        this.damage(t, ticks, destroyedAt)
        if (!t.kind && t.surface !== 'water') t.surface = 'ash'
        changed = true
      }
      if (t.growth && now >= t.growth) {
        if (t.regrow && !distance(t, player)) continue
        if (t.regrow) {
          t.kind = t.regrow
          delete t.regrow
          t.surface = 'grass'
        }
        delete t.growth
        changed = true
      }
      if (t.thaw && now >= t.thaw && distance(t, player)) {
        t.surface = 'water'
        delete t.thaw
        changed = true
      }
      if (t.decay && now >= t.decay) {
        clear(t)
        changed = true
      }
      for (const k of ['charged', 'mist'] as const)
        if (t[k] && now >= t[k]) {
          delete t[k]
          changed = true
        }
    }
    return changed
  }
}
