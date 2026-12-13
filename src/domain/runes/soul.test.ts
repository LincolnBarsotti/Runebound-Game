import { describe, expect, it } from 'vitest'
import { entries, equipSoul, evolve, fuse, generation, level, newSoul, parents, receive, releaseRune, runeLevel, stateOf, study } from './soul'

describe('alma e grimório',()=>{
  it('preserva fontes, impede fusão cheia e aceita um derivado como ingrediente independente',()=>{
    const s=newSoul()
    const before=structuredClone(s)
    expect(fuse(s,'water','fire')).toContain('cheio')
    expect(s).toEqual(before)
    releaseRune(s,'earth')
    expect(fuse(s,'water','fire')).toBe('')
    expect(s.owned).toEqual(['fire','water','RUN-0241'])
    releaseRune(s,'water')
    expect(study(s,'earth')).toBe('')
    releaseRune(s,'fire')
    expect(fuse(s,'RUN-0241','earth')).toBe('')
    expect(s.owned).toContain('RUN-0398')
    expect(level(s)).toBe(1)
    expect(s.capacity).toBe(3)
  })
  it('limpa todas as posições do arsenal e mantém a receita e a descoberta',()=>{
    const s=newSoul()
    releaseRune(s,'earth')
    fuse(s,'fire','water')
    equipSoul(s,0,'RUN-0241','wave')
    equipSoul(s,1,'RUN-0241','cloud')
    releaseRune(s,'RUN-0241')
    expect(s.arsenal).toEqual([null,null,null])
    expect(stateOf(s,'RUN-0241')).toBe('Descoberto')
    expect(s.forged).toContain('RUN-0241')
    equipSoul(s,0,'RUN-0241','projectile')
    expect(s.arsenal[0]).toBeNull()
    fuse(s,'fire','water')
    expect(s.forged).toHaveLength(1)
  })
  it('valida espaço, pontos e afinidade antes de conceder uma runa',()=>{
    const s=newSoul()
    releaseRune(s,'water')
    s.seen.push('RUN-0153')
    expect(stateOf(s,'RUN-0153')).toBe('Avistado')
    expect(receive(s,'RUN-0153')).toContain('afinidade')
    expect(study(s,'light')).toBe('')
    const balance=s.points
    expect(receive(s,'RUN-0153')).toContain('cheio')
    expect(study(s,'wind')).toContain('cheio')
    expect(s.points).toBe(balance)
    releaseRune(s,'fire')
    expect(receive(s,'RUN-0153')).toBe('')
    releaseRune(s,'earth')
    s.points=0
    expect(study(s,'wind')).toContain('insuficientes')
  })
  it('mantém IDs e receitas distintas, alcançáveis e sem ciclos',()=>{
    const used=new Set<string>()
    for(const id of entries.keys()){
      expect(generation(id)).toBeGreaterThan(0)
      const pair=parents(id)
      if(!pair.length) continue
      expect(pair[0]).not.toBe(pair[1])
      expect(pair.every(k=>entries.has(k))).toBe(true)
      const key=[...pair].sort().join('/')
      expect(used.has(key)).toBe(false)
      used.add(key)
    }
    expect(used.size).toBe(479)
    const s=newSoul()
    s.spiritualMP=100
    evolve(s)
    for(const e of ['fire','water','earth']) study(s,e)
    fuse(s,'fire','water');releaseRune(s,'water');fuse(s,'fire','earth')
    expect(runeLevel(s,'fire')).toBe(2)
  })
})
