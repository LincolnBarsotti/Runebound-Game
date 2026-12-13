import { expect, it, vi } from 'vitest'
import { powersFor, combatStats } from './combat'
import { entries, equipSoul, loadSoul, meditateOnTarget, newSoul } from './soul'

it('oferece poderes válidos para todas as identidades e preserva o comportamento de Vapor e Gêiser',()=>{
  for(const spell of entries.values()){
    const powers=powersFor(spell)
    expect(powers.length).toBeGreaterThan(0)
    expect(new Set(powers.map(p=>p.move)).size).toBe(powers.length)
    expect(powers.every(p=>p.label && p.visual && combatStats[p.move])).toBe(true)
  }
  expect(powersFor(entries.get('RUN-0241')!).map(p=>p.move)).toEqual(['projectile','wave','cloud'])
  expect(powersFor(entries.get('RUN-0398')!).map(p=>p.move)).toEqual(['eruption'])
})

it('migra o poder legado incompatível e impede equipá-lo novamente',()=>{
  const old=newSoul()
  old.known.push('RUN-0398');old.owned[2]='RUN-0398'
  old.arsenal[1]={id:'RUN-0398',move:'wave'}
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify(old)})
  try{
    const s=loadSoul()
    expect(s.arsenal[1]?.move).toBe('eruption')
    equipSoul(s,1,'RUN-0398','cloud')
    expect(s.arsenal[1]?.move).toBe('eruption')
    expect(s.owned).toEqual(old.owned)
  } finally{vi.unstubAllGlobals()}
})

it('aprende por meditação após observar o alvo e exige afinidade e espaço',()=>{
  const s=newSoul()
  s.owned=s.owned.filter(id=>id!=='earth')
  s.points=0
  expect(meditateOnTarget(s,'RUN-0241')).toContain('Observe')
  s.seen.push('RUN-0241','RUN-0153')
  expect(meditateOnTarget(s,'RUN-0153')).toContain('afinidade')
  expect(meditateOnTarget(s,'RUN-0241')).toBe('')
  expect(s.owned).toContain('RUN-0241')
  expect(s.points).toBe(0)
  expect(meditateOnTarget(s,'RUN-0153')).toContain('cheio')
})
