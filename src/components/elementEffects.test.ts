import * as THREE from 'three'
import { expect, it } from 'vitest'
import { entries } from '../domain/runes/soul'
import { resolvePower } from '../domain/runes/combat'
import { elementSignature } from './elementSignature'
import { createElementEffects } from './elementEffects'

it('mantém a assinatura dos sete primordiais e distingue gelo e vapor nas fusões',()=>{
  for(const [id,kind] of Object.entries({fire:'fire',water:'water',earth:'earth',wind:'wind',electric:'electric',light:'light',dark:'dark','RUN-0287':'ice','RUN-0241':'mist'})){
    const spell=entries.get(id)!
    expect(elementSignature(spell,resolvePower(spell).visual)).toBe(kind)
  }
})
it('mantém brasas no alvo móvel e deixa o resíduo terminar independentemente da próxima emissão',()=>{
  const fx=createElementEffects(), target=new THREE.Group()
  const normal=new THREE.Vector3(0,0,1), origin=new THREE.Vector3(0,0,.78)
  fx.emit('fire',origin,normal,new THREE.Color(0xff6622),1,true,35,target)
  fx.update(.01)
  const ember=fx.group.children.find(node=>node.visible) as THREE.InstancedMesh
  const matrix=new THREE.Matrix4()
  ember.getMatrixAt(0,matrix)
  const before=matrix.elements[13]!
  target.position.y+=2
  fx.emit('electric',origin,normal,new THREE.Color(0xffff88),1,false,99)
  fx.update(.05)
  ember.getMatrixAt(0,matrix)
  expect(matrix.elements[13]!-before).toBeCloseTo(2)
  fx.update(.5)
  expect(ember.visible).toBe(true)
  fx.update(1)
  expect(fx.group.children.every(node=>!node.visible)).toBe(true)
  fx.dispose()
})
