import { normalizeName, type CatalogSpell } from '../domain/runes/catalog'

const signatures = [
  ['ice', /gelo|geada|neve|nevasca|granizo|congel/],
  ['electric', /eletric|eletro|relampago|faisca|trovao|descarga|ioniza|^raio|plasma|conducao/],
  ['mist', /vapor|nevoa|fumaca|miasma|gas |nuvem/],
  ['fire', /fogo|chama|brasa|calor|ignicao|combust|inferno|magma|lava|solar|incandes|termic/],
  ['water', /agua|geiser|mare|hidra|orvalho|liquid|inunda|chuva|sangue/],
  ['wind', /vento|vendaval|brisa|rajada|tornado|ciclone|aere|atmosfer|^ar$/],
  ['growth', /natureza|animal|veget|vinha|raizes|flora|espinho|polen|esporo/],
  ['light', /luz|lumino|sagrad|radiant|cura|regenera|purifica|vital|estelar/],
  ['dark', /escuridao|sombr|abiss|trevas|necrom|espectr|eclipse|gravidade|espaco|tempo|vazio/],
  ['earth', /terra|rocha|solo|pedra|areia|mineral|metal|cristal|prisma|lama|forja/],
] as const
export type Signature = typeof signatures[number][0]

export function elementSignature(spell:CatalogSpell, visual:CatalogSpell):Signature {
  const identify=(value:string)=>signatures.find(([,rule])=>rule.test(normalizeName(value)))?.[0]
  // A primordial keeps its elemental handwriting across the powers in its arsenal.
  if(spell.id.startsWith('PRI-'))return identify(spell.name)!
  return identify(visual.name) ?? identify(visual.family) ?? identify(visual.composition) ?? 'dark'
}
