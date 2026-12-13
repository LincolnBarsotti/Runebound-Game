import type { RuneElement } from '../runes/types'

export const TILE = 3.6
export const CHUNK = 32
export const RADIUS = 2
export const key = (x: number, z: number) => x + ',' + z
export const grid = (v: number) => Math.floor(v / TILE + 0.5)
export const chunk = (v: number) => Math.floor((v + CHUNK / 2) / CHUNK)
export const territory = (x: number, z: number) => key(chunk(x), chunk(z))
export const biomes = {
  earth: ['Cordilheiras', 'pradaria', 0x8fbe60, 'golem_terra'],
  light: ['Planícies sagradas', 'sagrado', 0xe9c65f, 'espirito_luz'],
  water: ['Arquipélagos', 'costeiro', 0x7cc8a4, 'slime_agua'],
  fire: ['Terras vulcânicas', 'vulcanico', 0x97554d, 'dragao_fogo'],
  wind: ['Terras elevadas', 'vento', 0x92ceae, 'corvo_vento'],
  dark: ['Terras corrompidas', 'sombrio', 0x715982, 'esqueleto_escuridao'],
  electric: ['Terras da tempestade', 'tempestade', 0x828cbf, 'aranha_eletrico'],
} as const

export type Resource = 'wood' | 'stone' | 'food'
type Prefab = {
  label: string
  model: string
  hp: number
  size: number
  solid?: boolean
  burns?: boolean
  yield?: Resource
  cost?: number
  mineral?: number
  affinity?: RuneElement
}
export const prefabs = {
  tree: {
    label: 'Árvore',
    model: 'pradaria_arvore_copa',
    hp: 4,
    size: 1.65,
    solid: true,
    burns: true,
    yield: 'wood',
    cost: 1,
  },
  pine: {
    label: 'Pinheiro',
    model: 'pradaria_pinheiro',
    hp: 5,
    size: 2,
    solid: true,
    burns: true,
    yield: 'wood',
    cost: 1,
  },
  crop: { label: 'Horta', model: 'pradaria_flores', hp: 2, size: 1.6, burns: true, yield: 'food', cost: 1 },
  rock: { label: 'Minério', model: 'cristal_veio', hp: 6, size: 1.35, solid: true, yield: 'stone' },
  cave: { label: 'Mina', model: 'cristal_entrada', hp: 16, size: 1, solid: true, yield: 'stone' },
  home: { label: 'Casa', model: 'humano_casa', hp: 12, size: 1.48, solid: true, burns: true, cost: 5, mineral: 2 },
  lodge: { label: 'Cabana', model: 'humano_cabana', hp: 9, size: 1.5, solid: true, burns: true, cost: 4 },
  tower: { label: 'Torre', model: 'humano_torre', hp: 20, size: 1.35, solid: true, cost: 2, mineral: 6 },
  temple: {
    label: 'Templo',
    model: 'sagrado_templo',
    hp: 16,
    size: 0.92,
    solid: true,
    cost: 4,
    mineral: 6,
    affinity: 'light',
  },
  wall: { label: 'Muralha', model: 'humano_muralha', hp: 15, size: 1.19, solid: true, cost: 0, mineral: 3 },
  gate: { label: 'Portão', model: 'humano_portao', hp: 10, size: 1.15, solid: true, burns: true, cost: 3 },
  chest: { label: 'Baú', model: 'metal_caixa', hp: 7, size: 1.4, solid: true, cost: 2, mineral: 1 },
  lamp: { label: 'Poste', model: 'wood_poste', hp: 4, size: 1.3, burns: true, cost: 1 },
  bridge: { label: 'Ponte', model: 'wood_ponte', hp: 8, size: 1.15, burns: true, cost: 3 },
  stairs: { label: 'Escada', model: 'stone_escada', hp: 10, size: 1, cost: 0, mineral: 2 },
  fence: { label: 'Cerca', model: 'wood_cerca', hp: 4, size: 1.45, solid: true, burns: true, cost: 1 },
  bench: { label: 'Banco', model: 'wood_banco', hp: 4, size: 1.3, burns: true, cost: 1 },
  altar: { label: 'Altar', model: 'luz_altar', hp: 10, size: 1.12, solid: true, cost: 1, mineral: 4 },
  beacon: {
    label: 'Obelisco',
    model: 'eletrico_obelisco',
    hp: 12,
    size: 1.25,
    solid: true,
    cost: 2,
    mineral: 3,
    affinity: 'electric',
  },
  crystal: {
    label: 'Cristal',
    model: 'cristal_cristal',
    hp: 7,
    size: 1.65,
    solid: true,
    yield: 'stone',
    affinity: 'electric',
  },
  merchant: { label: 'Iara • Mercadora', model: 'humano_nobre', hp: 10, size: 0.84 },
  wolf: { label: 'Lobo', model: 'lobo_terra', hp: 5, size: 0.88 },
  monster: { label: 'Guardião', model: 'golem_terra', hp: 8, size: 1.15 },
  remains: { label: 'Restos', model: 'esqueleto_escuridao', hp: 1, size: 0.5 },
} satisfies Record<string, Prefab>
export type Kind = keyof typeof prefabs
export const prefab = (kind: Kind): Prefab => prefabs[kind]
export const plans = (Object.keys(prefabs) as Kind[]).filter((k) => prefab(k).cost !== undefined)
export type Tool = Kind | 'road' | 'raise' | 'lower' | 'remove' | 'claim'
export type Surface = 'grass' | 'road' | 'water' | 'ice' | 'lava' | 'mud' | 'ash'
export interface Tile {
  x: number
  z: number
  level: number
  biome: RuneElement
  hybrid?: 'Névoa' | 'Magma'
  surface: Surface
  kind?: Kind
  locked?: boolean
  irrigated?: boolean
  turn?: number
  hp?: number
  owned?: boolean
  open?: boolean
  stock?: number
  family?: string
  fire?: number
  growth?: number
  regrow?: Kind
  charged?: number
  cursed?: boolean
  tame?: boolean
  mist?: number
  thaw?: number
  decay?: number
  visited?: boolean
}
export const height = (t: Tile) => t.level * 0.82 - (t.surface === 'water' && t.kind !== 'bridge' ? 0.22 : 0)
export function noise(x: number, z: number, salt = 0) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + salt
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const village: Record<string, Kind> = {
  '-2,-1': 'home',
  '-3,-2': 'tower',
  '-1,-2': 'lodge',
  '-1,-1': 'merchant',
  '-2,1': 'crop',
  '-3,1': 'fence',
  '-3,2': 'pine',
  '-1,2': 'tree',
  '-2,2': 'chest',
  '1,2': 'rock',
  '1,-2': 'altar',
  '2,-2': 'tree',
  '2,1': 'lamp',
  '-2,-3': 'pine',
  '-4,-1': 'tree',
  '1,1': 'wolf',
  '-1,3': 'pine',
  '0,-3': 'lamp',
  '-2,3': 'tree',
  '2,-3': 'pine',
  '-3,-1': 'tree',
  '2,-4': 'cave',
  '5,1': 'monster',
  '-4,2': 'beacon',
  '4,-2': 'crystal',
  '-5,-1': 'gate',
}
const regions: RuneElement[] = ['earth', 'water', 'wind', 'electric', 'fire', 'dark', 'light']
export function generate(x: number, z: number): Tile {
  const dx = Math.floor((x + 7 + 1.6 * Math.sin(z * 0.37)) / 15)
  const dz = Math.floor((z + 7 + 1.6 * Math.sin(x * 0.23)) / 15)
  const biome = regions[(((dx + dz * 3) % 7) + 7) % 7]!
  const d = Math.hypot(x, z),
    n = noise(x, z, 37)
  const ridge = Math.sin(x * 0.45) + Math.cos(z * 0.44)
  const river =
    x === 3 + 32 * chunk(x) + (Math.abs(z) < 5 ? 0 : Math.round(1.8 * Math.sin((Math.abs(z) - 5) * 0.31)))
  const road = z % 16 === 0 || x % 16 === 0
  const lake = biome === 'water' && ridge > 0.56 && !road
  const fringe = Math.abs(x - dx * 15) > 5
  const hybrid =
    fringe && ((biome === 'water' && x > dx * 15) || (biome === 'wind' && x < dx * 15))
      ? 'Névoa'
      : Math.abs(z - dz * 15) > 5 && ((biome === 'fire' && z > dz * 15) || (biome === 'earth' && z < dz * 15))
        ? 'Magma'
        : undefined
  const surface: Surface =
    river || lake
      ? 'water'
      : road
        ? 'road'
        : (biome === 'fire' && ridge > 1) || (hybrid === 'Magma' && n < 0.26)
          ? 'lava'
          : 'grass'
  const level =
    river || lake || d < 4 || road ? 0 : Math.max(0, Math.floor(ridge * 1.15 + (biome === 'wind' ? 2 : 1)))
  let kind = village[key(x, z)]
  if (river && z % 16 === 0) kind = 'bridge'
  else if (surface === 'grass' && d > 4.2 && !kind) {
    if (x % 15 === 0 && z % 15 === 0) kind = 'altar'
    else if (n < 0.035) kind = 'monster'
    else if (n < 0.1) kind = biome === 'electric' ? 'crystal' : 'rock'
    else if (n < 0.35) kind = n < 0.22 ? 'pine' : 'tree'
    else if (n < 0.372)
      kind = biome === 'light' ? 'temple' : biome === 'dark' || biome === 'fire' ? 'tower' : 'home'
    else if (n < 0.4) kind = 'wolf'
    else if (n < 0.42) kind = 'altar'
  }
  return {
    x,
    z,
    biome,
    hybrid,
    level,
    surface,
    kind,
    locked: kind === 'gate',
    mist: hybrid === 'Névoa' && n < 0.27 ? Number.MAX_SAFE_INTEGER : undefined,
    turn: kind === 'bridge' ? 1 : 0,
  }
}

// Coordinates are centered on spawn, including for negative chunk indices.
export class RegionCache {
  chunks = new Map<string, Tile[]>()
  stream(x: number, z: number) {
    const cx = chunk(x),
      cz = chunk(z)
    const keep = new Set<string>()
    for (let i = cx - RADIUS; i <= cx + RADIUS; i++)
      for (let j = cz - RADIUS; j <= cz + RADIUS; j++) {
        const id = key(i, j)
        keep.add(id)
        if (this.chunks.has(id)) continue
        const tiles: Tile[] = []
        for (let k = 0; k < CHUNK * CHUNK; k++)
          tiles.push(generate(i * CHUNK - CHUNK / 2 + (k % CHUNK), j * CHUNK - CHUNK / 2 + Math.floor(k / CHUNK)))
        this.chunks.set(id, tiles)
      }
    for (const id of this.chunks.keys()) if (!keep.has(id)) this.chunks.delete(id)
  }
  at(x: number, z: number) {
    const i = x - chunk(x) * CHUNK + CHUNK / 2,
      j = z - chunk(z) * CHUNK + CHUNK / 2
    return this.chunks.get(territory(x, z))?.[j * CHUNK + i] ?? generate(x, z)
  }
}
