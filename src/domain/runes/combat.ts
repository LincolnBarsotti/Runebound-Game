import { normalizeName, spells, type CatalogSpell } from './catalog'

export const behaviors = {
  projectile: 'Projétil', wave: 'Onda', cloud: 'Nuvem', eruption: 'Erupção do solo',
  beam: 'Feixe', pull: 'Vórtice', seeker: 'Invocação', ward: 'Barreira', heal: 'Restauração',
  bind: 'Imobilização', dash: 'Deslocamento', blast: 'Explosão',
} as const
export type Move = keyof typeof behaviors
export interface Power { move: Move; label: string; visual: CatalogSpell }
const byId = new Map(spells.map(s => [s.id,s]))
// IDs da aba Catálogo completo usados pelas sete runas primordiais.
const primordialKits: Record<string, [string,Move][]> = {
  'EVO-0009': [['RUN-0398','eruption'],['RUN-0079','blast']],
  'PRI-0001': [['RUN-0035','projectile'],['RUN-0039','blast'],['RUN-0044','wave']],
  'PRI-0002': [['RUN-0052','wave'],['RUN-0054','pull'],['RUN-0056','ward']],
  'PRI-0003': [['RUN-0066','projectile'],['RUN-0078','eruption'],['RUN-0080','bind']],
  'PRI-0004': [['RUN-0083','wave'],['RUN-0085','pull'],['RUN-0092','dash']],
  'PRI-0005': [['RUN-0099','beam'],['RUN-0108','bind'],['RUN-0112','cloud']],
  'PRI-0006': [['RUN-0018','beam'],['RUN-0022','heal'],['RUN-0026','ward']],
  'PRI-0007': [['RUN-0003','pull'],['RUN-0013','bind'],['RUN-0016','seeker']],
}
const affinities: [Move,RegExp][] = [
  ['eruption', /geiser|erupcao|terremoto|tremor|antigravidade/],
  ['heal', /cura|regener|restaur|ressurreicao|revital|purifica|fonte vital/],
  ['ward', /barreira|protecao|armadura|bencao|escudo|ocultacao|reflexao|bolha/],
  ['bind', /paralis|estase|imobil|raizes|vinhas|aprision|petrific|congel|geada|coagul|silencio/],
  ['dash', /teletransport|propulsao|fenda dimensional|portal|aceleracao temporal/],
  ['seeker', /invoc|guardiao|espectro|esquelet|zumbi|reanimacao|matilha|enxame|necromancia|manipulacao animal/],
  ['pull', /vortice|redemoinho|ciclone|tornado|atracao|gravidade|singularidade|magnetismo|drenagem|absorcao/],
  ['blast', /explos|supernova|aniquila|colapso|sobrecarga|combustao|deton|choque termico/],
  ['beam', /raio|relampago|laser|descarga|eletric|eletro|radiacao|plasma|luminos|radiante/],
  ['cloud', /nevoa|fumaca|cinza|nuvem|campo|vapor|gas |miasma|poeira|nevasca|tempestade|chuva|esporo|polen/],
  ['wave', /onda|mare|correnteza|pressao|rajada|repulsao|vento|vendaval|lama|agua|areia|ressonancia/],
  ['projectile', /cristal|rocha|pedra|chama|brasa|espinho|lamina|gelo|fogo|magma/],
]
export function powersFor(spell: CatalogSpell):Power[] {
  const kit=primordialKits[spell.id]
  if(kit) return kit.map(([id,move])=>({move,label:byId.get(id)!.name,visual:byId.get(id)!}))
  if(spell.id==='RUN-0241') return (['projectile','wave','cloud'] as const).map(move=>({move,label:behaviors[move],visual:spell}))
  const own=nativePower(spell)
  const options=[own]
  if(spell.name===spell.family){
    for(const relative of spells){
      if(relative.family!==spell.family || relative.composition!==spell.composition)continue
      const candidate=nativePower(relative)
      if(!options.some(p=>p.move===candidate.move))options.push(candidate)
      if(options.length===3)break
    }
  }
  return options
}
function nativePower(spell:CatalogSpell):Power {
  const match=(text:string)=>affinities.find(([,pattern])=>pattern.test(normalizeName(text)))?.[0]
  const move=match(spell.name)??match(spell.family)??match(spell.composition)??'projectile'
  return {move,label:spell.id==='RUN-0398'?'Erupção do solo':spell.name,visual:spell}
}
export function resolvePower(spell:CatalogSpell,move?:Move) {
  const options=powersFor(spell)
  return options.find(p=>p.move===move)??options[0]!
}

export const combatStats:Record<Move,{ duration:number; radius:number; damage:number }> = {
  projectile:{duration:1.05,radius:.2,damage:30}, wave:{duration:1.3,radius:1.3,damage:24},
  cloud:{duration:2.4,radius:1.7,damage:9}, eruption:{duration:1.65,radius:1.15,damage:32},
  beam:{duration:.65,radius:.25,damage:26}, pull:{duration:1.9,radius:2.3,damage:12},
  seeker:{duration:2,radius:.45,damage:25}, ward:{duration:1.2,radius:0,damage:0},
  heal:{duration:1.2,radius:0,damage:0}, bind:{duration:1.4,radius:1,damage:14},
  dash:{duration:.65,radius:0,damage:0}, blast:{duration:1.1,radius:2.2,damage:35},
}
