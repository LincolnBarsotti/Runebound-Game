import { expect, it } from 'vitest'
import { fuse, fusionOptions, newSoul, origins, releaseRune } from './soul'

it.each(['RUN-0429','RUN-0430'])('substitui Terra por %s na receita de Vegetação', source=>{
  const s=newSoul()
  const bloom='RUN-0380', vegetation='RUN-0427'
  s.owned=[source,bloom]
  const options=fusionOptions(s,s.owned)
  expect(options).toContain(vegetation)
  expect(fusionOptions(s,[bloom,source])).toEqual(options)
  expect(fuse(s,source,bloom,undefined,options.indexOf(vegetation))).toBe('')
  expect(s.owned).toEqual([source,bloom,vegetation])
  expect(s.forgeSources?.[vegetation]).toEqual([source,bloom])
  releaseRune(s,vegetation)
  expect(fuse(s,bloom,source,undefined,options.indexOf(vegetation))).toBe('')
  expect(s.points).toBe(4)
})

it('prioriza a receita exata e usa uma fonte distinta por ingrediente ternário',()=>{
  const s=newSoul()
  expect(origins(s,'RUN-0430')).toContain('earth')
  expect(fusionOptions(s,['earth','RUN-0380'])[0]).toBe('RUN-0427')
  expect(fusionOptions(s,['RUN-0430','water','light'])).toContain('RUN-0379')
  expect(fusionOptions(s,['RUN-0430','fire','electric'])).not.toContain('RUN-0379')
  expect(fusionOptions(s,['fire','fire'])).toEqual([])
})

