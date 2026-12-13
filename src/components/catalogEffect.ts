import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { normalizeName, type CatalogSpell } from '../domain/runes/catalog'

const themes = [
  { match: /necromancia|cadaver|mortos|esqueleto|oss(o|ea)|medula/, form: 'spirit', color: 0x87f3ac, model: 'Skull' },
  { match: /animal|fauna|matilha|bestial/, form: 'spirit', color: 0xe3ae62, model: 'Wolf' },
  { match: /gelo|geada|neve|nevasca|granizo|congel/, form: 'crystal', color: 0xa5f3ff, model: 'Snowflake1' },
  { match: /natureza|madeira|vegetacao|flor|vinha|raizes/, form: 'growth', color: 0x76d66b },
  { match: /sangue|organica|hemomancia/, form: 'pulse', color: 0xb02b57, model: 'Heart' },
  { match: /vital|cura|regenera|bencao|purifica/, form: 'pulse', color: 0x75ffd0, model: 'Heart' },
  { match: /espaco|tempo|portal|dimens|gravidade|singularidade|eclipse|distorcao|magnet/, form: 'orbit', color: 0x9c77ff },
  { match: /estelar|cosmica|solar|supernova/, form: 'flare', color: 0xffc257, model: 'Star' },
  { match: /tornado|ciclone|redemoinho|vortice|vento|tempestade|aurora|miasma|gas |atmosfer|^ar$|areia/, form: 'vortex', color: 0x91e5ca },
  { match: /raio|descarga|eletric|eletro|plasma|energia|conducao|caos|radiante/, form: 'bolt', color: 0xf7da48 },
  { match: /cristal|prisma|quartzo|diamante|mineral|metal|forja/, form: 'crystal', color: 0x83d9fd, model: 'Crystal1' },
  { match: /vapor|fumaca|nevoa|cinzas|poeira/, form: 'mist', color: 0xb9cad7 },
  { match: /fogo|chama|brasa|calor|magma|lava|term|infern|combust|vulcan|geoterm|ignicao/, form: 'flare', color: 0xff632c },
  { match: /agua|onda|mare|chuva|abissal|hidra|liquid/, form: 'wave', color: 0x43baff },
  { match: /lama|terra|rocha|solo|pedra|pantano|desolacao|materia dual|intemper/, form: 'stone', color: 0xbb9066 },
  { match: /luz|lumin|sagrad/, form: 'pulse', color: 0xffedab },
]
const shadow = { form: 'orbit', color: 0x8d55b8, model: undefined }
const palette: Record<string, number> = { 'Escuridão': 0x7333a6, Luz: 0xffe69b, Fogo: 0xff5818, 'Água': 0x279fff, Terra: 0xb88959, Vento: 0x9cf5cf, 'Elétrico': 0xffdb25 }

export function spellLook(spell: CatalogSpell) {
  const name = normalizeName(spell.name)
  const family = normalizeName(spell.family)
  const theme = spell.id==='RUN-0398' ? {form:'geyser',color:0x54d9ff,model:undefined} : themes.find(rule => rule.match.test(name)) ?? themes.find(rule => rule.match.test(family)) ?? shadow
  const model = /lamina/.test(name) ? 'Dagger' : /oss(o|ea)|medula/.test(name) ? 'Bone' : theme.model
  return { ...theme, model }
}

export function castPlacement(spell: CatalogSpell) {
  const name = normalizeName(spell.name)
  if (/cura|bencao|regeneracao|barreira|protecao|armadura|ocultacao|fortalecimento|levitacao/.test(name)) return 'caster'
  if (/portal|fenda|tornado|ciclone|terremoto|tremor|invocacao|tempestade|nevasca|inundacao|raizes|singularidade/.test(name)) return 'area'
  return 'projectile'
}

export function buildCatalogEffect(spell: CatalogSpell) {
  const group = new THREE.Group()
  const look = spellLook(spell)
  const seed = Number(spell.id.slice(4))
  const accent = new THREE.Color(look.color)
  if (/negra?|sombr|maldit|abissal|corrupt/.test(normalizeName(spell.name))) accent.lerp(new THREE.Color(0x4e186e), 0.64)
  if (spell.name === 'Chama azul') accent.set(0x298aff)
  if (spell.name === 'Chama branca') accent.set(0xfff6e1)
  const tones = Object.entries(palette).filter(([name]) => spell.composition.includes(name)).map(([, color]) => new THREE.Color(color))
  const { form } = look
  const geometry = form === 'wave' || form === 'orbit' || form === 'pulse'
    ? new THREE.TorusGeometry(0.23, 0.027, 4, 12)
    : form === 'vortex' || form === 'flare' || form === 'growth' || form === 'bolt'
      ? new THREE.ConeGeometry(0.115, 0.42, 4) : new THREE.IcosahedronGeometry(0.12, 0)
  const material = new THREE.MeshStandardMaterial({ flatShading: true, emissive: accent, emissiveIntensity: 0.18,
    transparent: form === 'mist', opacity: form === 'mist' ? 0.55 : 1, depthWrite: form !== 'mist' })
  const count = (['orbit','wave','pulse'].includes(form) ? 4 : 13) + seed % 4
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  for (let i = 0; i < count; i++) mesh.setColorAt(i, accent.clone().lerp(tones[i % tones.length] ?? accent, i % 3 === 0 ? 0.65 : 0.12))
  group.add(mesh)
  let disposed = false
  const releaseModel = (root: THREE.Object3D) => root.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose()
      for (const mat of [node.material].flat()) mat.dispose()
      if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose()
    }
  })
  let core: THREE.Object3D | undefined
  if (look.model) {
    new GLTFLoader().load(import.meta.env.BASE_URL + 'models/runic/' + look.model + '.glb', ({scene}) => {
      if (disposed) { releaseModel(scene); return }
      const box = new THREE.Box3().setFromObject(scene)
      const size = box.getSize(new THREE.Vector3())
      const pivot = new THREE.Group()
      scene.position.sub(box.getCenter(new THREE.Vector3()))
      pivot.add(scene)
      pivot.scale.setScalar(0.76 / Math.max(size.x, size.y, size.z, 0.001))
      core = pivot
      group.add(pivot)
    })
  }
  const pose = new THREE.Object3D()
  function update(t: number) {
    if (core) core.rotation.y = t * 2 + 0.4
    for (let i = 0; i < count; i++) {
      const p = (i / count + t * (0.65 + seed % 5 * 0.05)) % 1
      const a = i * 2.4 + t * 2.8 + seed
      const r = 0.12 + p * 0.32
      pose.position.set(Math.cos(a) * r, Math.sin(a) * r, (p - 0.5) * 0.5)
      pose.rotation.set(a, a * 0.5, a)
      pose.scale.setScalar(0.7 + p)
      switch (form) {
        case 'geyser':
          pose.position.set(Math.cos(a)*r*.65, p-.48, Math.sin(a)*r*.65)
          pose.scale.set(.55+p*.55,1.2-p*.6,.55+p*.55)
          break
        case 'bolt':
          pose.position.set(Math.sin(i * 2 + Math.floor(t * 12)) * 0.12, (i / count - 0.5) * 1.2, 0)
          pose.rotation.set(0, 0, Math.sin(i * 2 + Math.floor(t * 12)) * 0.85)
          pose.scale.set(0.48, 1, 0.48)
          break
        case 'flare': case 'growth': case 'vortex':
          pose.position.set(Math.cos(a) * (form === 'flare' ? 0.5 - r : r), p - 0.35, Math.sin(a) * r)
          pose.rotation.set(0, a, form === 'growth' ? Math.sin(a) : 0.35)
          pose.scale.setScalar(form === 'flare' ? 1.5 - p : 1)
          break
        case 'orbit': case 'pulse': case 'wave':
          pose.position.set(0, form === 'wave' ? p * 0.55 : 0, 0)
          pose.rotation.set(form === 'orbit' ? a : Math.PI / 2, form === 'orbit' ? t : 0, t)
          pose.scale.setScalar(0.65 + 1.8 * p)
          break
        case 'mist': pose.scale.setScalar(1 + 1.7 * p); break
        case 'stone': pose.scale.set(1.2, 0.85, 1.4); break
        case 'crystal': pose.scale.set(0.65, 1.8, 0.65); break
      }
      pose.updateMatrix()
      mesh.setMatrixAt(i, pose.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { group, accent, update, dispose() {
    disposed = true
    if (core) releaseModel(core)
    mesh.dispose()
    geometry.dispose()
    material.dispose()
  } }
}
