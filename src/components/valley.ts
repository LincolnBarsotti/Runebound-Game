import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  biomes,
  height,
  noise,
  prefab,
  prefabs,
  TILE,
  territory,
  type Tile,
  type Tool,
} from '../domain/world/terrain'
import { cycle, resources, workerPose } from '../domain/world/village'
import type { World } from '../domain/world/world'

const surfaceColors = {
  road: 0xdcb47b,
  water: 0x35b5cc,
  ice: 0xb5efff,
  lava: 0xff5926,
  mud: 0x886444,
  ash: 0x584e4d,
}
const variants = [
  'humano_ferreiro',
  'humano_aprendiz',
  'anao_ferreiro',
  'elfico_aprendiz',
  'wood_mesa',
  'wood_caixa',
  'wood_barril',
  'pradaria_arbusto',
  'pradaria_cogumelos',
  'elfico_casa',
  'sombrio_torre',
  'draconiano_torre',
  'montanha_pinheiro',
  'humano_templo',
]
const models = new Set([...Object.values(prefabs).map((p) => p.model), ...variants])
for (const [, prefix, , monster] of Object.values(biomes)) {
  models.add(monster)
  models.add(prefix + '_arvore_copa')
  models.add(prefix + '_pinheiro')
}
function appearance(t: Tile) {
  const b = biomes[t.biome]
  switch (t.kind) {
    case 'tree':
      return b[1] + '_arvore_copa'
    case 'pine':
      return t.biome === 'earth' && t.level >= 2 ? 'montanha_pinheiro' : b[1] + '_pinheiro'
    case 'temple':
      return t.biome === 'light' ? 'sagrado_templo' : 'humano_templo'
    case 'monster':
      return b[3]
    case 'home':
      return t.biome === 'water' ? 'elfico_casa' : 'humano_casa'
    case 'tower':
      return t.biome === 'dark' ? 'sombrio_torre' : t.biome === 'fire' ? 'draconiano_torre' : 'humano_torre'
    default:
      return t.kind ? prefab(t.kind).model : ''
  }
}

export function createValley(scene: THREE.Scene, world: World) {
  scene.background = new THREE.Color(0xc3e9fa)
  const group = new THREE.Group()
  scene.add(group)
  const shapes = new Map<string, THREE.BufferGeometry>([
    ['block', new THREE.BoxGeometry()],
    ['shard', new THREE.OctahedronGeometry(1)],
    ['haze', new THREE.IcosahedronGeometry(1, 0)],
    ['flame', new THREE.OctahedronGeometry(1)],
  ])
  const stone = new THREE.MeshStandardMaterial({ flatShading: true })
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
    shadowSide: THREE.BackSide,
  })
  const vapor = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false })
  const glow = new THREE.MeshBasicMaterial()
  const loader = new GLTFLoader()
  let disposed = false,
    version = 0,
    stamp = '',
    region = ''
  const color = new THREE.Color()
  for (const id of models) {
    loader.load(
      import.meta.env.BASE_URL + 'models/world/' + id + '.glb',
      ({ scene: model }) => {
        model.updateMatrixWorld()
        model.traverse((part) => {
          if (!(part instanceof THREE.Mesh)) return
          const geometry = part.geometry
          part.material.dispose()
          if (disposed) {
            geometry.dispose()
            return
          }
          geometry.applyMatrix4(part.matrixWorld)
          const colors = geometry.getAttribute('color')
          for (let i = 0; i < colors.count; i++) {
            color.fromBufferAttribute(colors, i).convertSRGBToLinear()
            if (id === 'pradaria_flores' && color.r > 0.18) color.setHex(0xffdb68)
            if (
              (id === 'humano_casa' || id === 'humano_cabana') &&
              geometry.getAttribute('position').getY(i) > 2.1 &&
              color.r < 0.4
            )
              color.setHex(0xb84d30)
            colors.setXYZ(i, color.r, color.g, color.b)
          }
          shapes.set(id, geometry)
          version++
        })
      },
      undefined,
      (e) => console.warn('Modelo indisponível', id, e),
    )
  }
  const transform = new THREE.Object3D()
  type Instance = { matrix: THREE.Matrix4; color: number; cell: Tile }
  const batches = new Map<string, Instance[]>()
  const picks = new Map<THREE.Object3D, Tile[]>()
  function draw(
    cell: Tile,
    id: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy = sx,
    sz = sx,
    tint = 0xffffff,
    angle = 0,
  ) {
    if (!shapes.has(id)) return
    transform.position.set(x, y, z)
    transform.rotation.y = angle
    transform.scale.set(sx, sy, sz)
    transform.updateMatrix()
    const list = batches.get(id) ?? []
    list.push({ matrix: transform.matrix.clone(), color: tint, cell })
    batches.set(id, list)
  }
  function tile(t: Tile) {
    const x = t.x * TILE,
      z = t.z * TILE,
      y = t.kind === 'bridge' ? -0.24 : height(t),
      n = noise(t.x, t.z, 523)
    const base = t.cursed
      ? 0x69398a
      : t.charged
        ? 0x5bf5eb
        : t.surface === 'grass'
          ? biomes[t.biome][2]
          : surfaceColors[t.surface]
    const tint = color
      .setHex(base)
      .multiplyScalar(0.92 + n * 0.14)
      .getHex()
    draw(t, 'block', x, (y - 2.12) / 2, z, TILE, y + 1.88, TILE, 0x936b52)
    draw(t, 'block', x, y - 0.12, z, TILE, 0.24, TILE, tint)
    const a = ((t.turn ?? 0) * Math.PI) / 2
    if (t.surface === 'water' || t.surface === 'ice') {
      for (let j = 0; j < 4; j++)
        draw(
          t,
          'block',
          x + noise(j, t.x) * 2 - 1,
          y + 0.01,
          z + noise(t.z, j) * 3 - 1.5,
          0.32 + 0.35 * n,
          0.012,
          0.055,
          0xb2f7f6,
        )
    } else if (t.surface === 'road') {
      for (let j = 0; j < 4; j++)
        draw(
          t,
          'block',
          x + noise(j, t.x + 1) * 2.7 - 1.35,
          y + 0.012,
          z + noise(t.z + 3, j) * 3 - 1.5,
          0.28 + n * 0.42,
          0.028,
          0.23,
          0xecc793,
          n * 0.4,
        )
    } else if (t.surface === 'grass' && !t.kind) {
      for (let j = 0; j < 3; j++)
        draw(
          t,
          'pradaria_flores',
          x + noise(j + 5, t.x) * 2.8 - 1.4,
          y,
          z + noise(t.z, j + 4) * 2.8 - 1.4,
          0.38 + n * 0.52,
        )
    }
    if (t.kind) {
      const p = prefab(t.kind)
      const tree = t.kind === 'tree' || t.kind === 'pine'
      const s = p.size * (tree ? 0.82 + n * 0.34 : 1)
      const paint = t.cursed ? 0x9944be : t.fire ? 0xc65e3a : t.tame ? 0x94ffff : t.charged ? 0x77edff : 0xffffff
      if (t.open && t.kind === 'gate') {
        for (const sign of [-1, 1])
          draw(t, 'wood_poste', x + Math.cos(a) * sign * 1.36, y, z - Math.sin(a) * sign * 1.36, 1.2)
      } else if (t.open) {
        draw(t, 'block', x, y + 0.03, z, 3, 0.06, 3, 0xae805c)
        draw(t, 'wood_mesa', x, y + 0.06, z - 0.5, 1)
        draw(t, 'wood_banco', x, y + 0.06, z + 0.5, 1)
        draw(t, 'block', x, y + 0.82, z - 1.45, 3, 1.64, 0.14, 0xf2d59f)
        if (t.family && !world.deliveries().house[world.data.village.job])
          draw(t, 'humano_ferreiro', x + 1, y, z, 0.76)
      } else if (t.kind === 'crop') {
        draw(t, 'block', x, y + 0.02, z, 2.9, 0.06, 2.9, t.irrigated ? 0x3f4235 : 0x85522e)
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) draw(t, p.model, x + i * 0.88, y, z + j * 0.88, 1, 1.4, 1, paint)
      } else {
        draw(t, appearance(t), x, t.kind === 'bridge' ? -0.1 : y, z, s, s, s, paint, tree ? n * 6 : a)
      }
      if (!t.open && (t.kind === 'home' || t.kind === 'lodge')) {
        const w = t.kind === 'home' ? 1 : 0.75
        const h = t.kind === 'home' ? 2.2 : 1.6
        function timber(
          u: number,
          v: number,
          base: number,
          width: number,
          size: number,
          depth: number,
          shade: number,
        ) {
          draw(
            t,
            'block',
            x + s * (u * Math.cos(a) + v * Math.sin(a)),
            y + base * s,
            z + s * (v * Math.cos(a) - u * Math.sin(a)),
            width * s,
            size * s,
            depth * s,
            shade,
            a,
          )
        }
        for (const i of [-1, 1]) for (const j of [-1, 1]) timber(w * i, j, h / 2, 0.105, h, 0.105, 0x6b422e)
        timber(0, 0, h - 0.08, 2 * w + 0.12, 0.15, 2.12, 0x663c2b)
        timber(0, 0, 0.09, 2 * w + 0.1, 0.18, 2.13, 0x817365)
        timber(w * 0.55, -0.52, h + 0.46, 0.32, 1.25, 0.31, 0x8a6f62)
        timber(w * 0.55, -0.52, h + 1.09, 0.4, 0.14, 0.4, 0x624948)
        for (const j of [-0.46, 0.46]) {
          timber(w + 0.03, j, 1.05, 0.09, 0.72, 0.54, 0x674432)
          timber(w + 0.09, j, 1.05, 0.05, 0.54, 0.37, 0xffcf78)
        }
      }
      if (tree) {
        draw(t, 'pradaria_arbusto', x - 1, y, z + 0.6, 0.8)
        draw(t, 'pradaria_cogumelos', x + 0.68, y, z + 1, 0.56)
      }
      if (t.kind === 'merchant') {
        for (const i of [-1, 1]) draw(t, 'block', x + 1.26 * i, y + 1.07, z - 0.75, 0.12, 2.14, 0.12, 0x643927)
        for (let i = -3; i <= 3; i++) {
          const stripe = i % 2 ? 0xf3d994 : 0x277578
          draw(t, 'block', x + 0.42 * i, y + 2.22, z - 0.48, 0.42, 0.12, 1.55, stripe)
          draw(t, 'block', x + 0.42 * i, y + 2.06, z + 0.3, 0.42, 0.23, 0.08, stripe)
        }
        draw(t, 'wood_caixa', x - 1, y, z, 0.95)
        draw(t, 'wood_barril', x + 0.88, y, z - 0.54, 1)
      }
      if (t.locked) draw(t, 'block', x, y + 1.2, z + 0.7, 0.4, 0.36, 0.14, 0xffbf33)
      if (t.kind === 'altar' || t.kind === 'beacon' || t.tame)
        draw(t, 'shard', x, y + 2.52, z, 0.23, 0.52, 0.23, t.visited ? 0xb9b7b4 : 0x59ffff)
      if (t.family || (t.kind === 'tower' && t.owned)) {
        draw(t, 'block', x + 1.3, y + 1.4, z + 1.2, 0.08, 2.8, 0.08, 0x674326)
        draw(t, 'block', x + 0.94, y + 2.48, z + 1.2, 0.76, 0.6, 0.08, 0xbc3644)
      }
    }
    if (t.biome === 'wind' && t.level === 3 && n > 0.73) {
      draw(t, 'shard', x, y + 5, z, 1.34, 1.55, 1.34, 0x807464)
      draw(t, 'block', x, y + 5.5, z, 1.95, 0.25, 1.95, 0x8ac780)
      draw(t, 'vento_pinheiro', x, y + 5.62, z, 0.91)
    }
    if (t.fire)
      for (let j = -1; j <= 1; j++)
        draw(t, 'flame', x + j * 0.7, y + 1.25, z + 0.64, 0.66, j ? 1.34 : 1.96, 0.65, j ? 0xff5426 : 0xffb329)
    if (t.mist) for (let j = -1; j <= 1; j++) draw(t, 'haze', x + j, y + 1.4, z, 1.6, 1.7, 1.5, 0xe3f9ff)
  }
  const workers = new Map<string, THREE.Mesh>()
  function animateWorkers(center: Tile, radius: number) {
    const { market, house } = world.deliveries()
    const v = world.data.village
    const routes = [...resources.map((r) => market[r]), house[v.job]]
    const phase = ((((Date.now() - v.started) % cycle) + cycle) % cycle) / cycle
    const ids = ['humano_aprendiz', 'anao_ferreiro', 'elfico_aprendiz', 'humano_ferreiro']
    for (const [i, id] of ids.entries()) {
      const shape = shapes.get(id)
      if (!shape) continue
      let actor = workers.get(id)
      if (!actor) {
        actor = new THREE.Mesh(shape, paint)
        actor.castShadow = true
        actor.scale.setScalar(0.78)
        workers.set(id, actor)
        scene.add(actor)
      }
      const route = routes[i]
      actor.visible = false
      if (!route) continue
      const pose = workerPose(route, phase)
      if (Math.abs(pose.x - center.x) > radius || Math.abs(pose.z - center.z) > radius) continue
      actor.visible = true
      actor.position.set(
        pose.x * TILE + 0.36 * (i - 1),
        pose.level * 0.82 + (pose.walking ? 0.045 * Math.abs(Math.sin(phase * 360)) : 0),
        pose.z * TILE,
      )
      actor.rotation.y = pose.angle
    }
  }
  function update(center: Tile, radius: number) {
    animateWorkers(center, radius)
    const id = territory(center.x, center.z)
    if (id !== region) {
      world.cache.stream(center.x, center.z)
      region = id
    }
    const signature = [center.x, center.z, world.revision, version, radius].join('/')
    if (stamp === signature) return
    stamp = signature
    for (const m of group.children) if (m instanceof THREE.InstancedMesh) m.dispose()
    group.clear()
    picks.clear()
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) tile(world.at(center.x + i, center.z + j))
    for (const [id, list] of batches) {
      const material =
        id === 'block' ? stone : id === 'haze' ? vapor : id === 'flame' || id === 'shard' ? glow : paint
      const mesh = new THREE.InstancedMesh(shapes.get(id)!, material, list.length)
      mesh.castShadow = material === paint || material === stone
      mesh.receiveShadow = true
      list.forEach(({ matrix, color: tint }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.setHex(tint))
      })
      picks.set(
        mesh,
        list.map((item) => item.cell),
      )
      group.add(mesh)
    }
    batches.clear()
  }
  const cursor = new THREE.Mesh(
    new THREE.BoxGeometry(TILE * 0.99, 0.06, TILE * 0.99),
    new THREE.MeshBasicMaterial({ color: 0xffe99a, transparent: true, opacity: 0.36, depthWrite: false }),
  )
  const ghost = new THREE.Mesh(
    shapes.get('block')!,
    new THREE.MeshBasicMaterial({ color: 0x9bffdf, transparent: true, opacity: 0.55, depthWrite: false }),
  )

  cursor.visible = ghost.visible = false
  scene.add(cursor, ghost)
  function select(ray: THREE.Raycaster, tool: Tool | undefined, turn: number) {
    const hit = ray.intersectObjects(group.children, false)[0]
    const t = hit && picks.get(hit.object)?.[hit.instanceId!]
    cursor.visible = !!t
    ghost.visible = false
    if (!t) return
    cursor.position.set(t.x * TILE, height(t) + 0.05, t.z * TILE)
    if (tool && tool in prefabs && !t.kind) {
      const p = prefab(tool as keyof typeof prefabs),
        geometry = shapes.get(p.model)
      if (geometry) {
        ghost.geometry = geometry
        ghost.visible = true
        ghost.position.copy(cursor.position)
        ghost.rotation.y = (turn * Math.PI) / 2
        ghost.scale.setScalar(p.size)
      }
    }
    return t
  }
  return {
    update,
    select,
    hide() {
      cursor.visible = ghost.visible = false
    },
    dispose() {
      disposed = true
      scene.remove(ghost, cursor, group, ...workers.values())
      cursor.material.dispose()
      cursor.geometry.dispose()
      ghost.material.dispose()
      for (const m of group.children) if (m instanceof THREE.InstancedMesh) m.dispose()
      for (const g of shapes.values()) g.dispose()
      for (const m of [paint, stone, vapor, glow]) m.dispose()
    },
  }
}
