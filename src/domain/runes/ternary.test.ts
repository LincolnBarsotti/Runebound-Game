import { expect, it } from 'vitest'
import { spells } from './catalog'
import { components, fuse, newSoul, ternaryResults } from './soul'

it('resolve cada entrada ternária do catálogo com três runas, independentemente da ordem',()=>{
  const rows=spells.filter(s=>s.category==='Ternária')
  expect(rows).toHaveLength(106)
  for(const row of rows){
    const [a,b,c]=components(row.id) as [string,string,string]
    const options=ternaryResults(a,b,c)
    expect(ternaryResults(c,a,b)).toEqual(options)
    const s={...newSoul(),soulLevel:2,capacity:5,owned:[a,b,c]}
    expect(fuse(s,c,a,b,options.indexOf(row.id))).toBe('')
    expect(s.owned).toEqual([a,b,c,row.id])
    expect(s.ternaryDiscoveries?.[row.id]).toEqual([c,a,b])
    expect(s.known).toContain(row.id)
  }
})
it('bloqueia o terceiro ingrediente no nível 1 e valida espaço, posse e variação antes de criar',()=>{
  const s=newSoul()
  expect(fuse(s,'fire','water','earth')).toContain('nível 2')
  s.soulLevel=2;s.capacity=5
  const before=structuredClone(s)
  expect(fuse(s,'fire','fire','earth')).toContain('distintas')
  expect(fuse(s,'fire','wind','earth')).toContain('presentes')
  expect(fuse(s,'fire','water','earth',40)).toContain('não produziu')
  expect(s).toEqual(before)
  s.owned.push('wind','light')
  expect(fuse(s,'fire','water','earth')).toContain('cheio')
})
