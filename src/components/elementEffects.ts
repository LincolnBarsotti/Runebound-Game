import * as THREE from 'three'
import type { Signature } from './elementSignature'

// Each emission has a short, directional launch and a longer material response on contact.
const lifetimes: Record<Signature,number> = {
  fire:1.35, ice:.85, electric:.32, water:.72, earth:.9, wind:.56,
  light:.66, dark:.8, mist:1.12, growth:1.05,
}
const gold=new THREE.Color(0xffbb39), coal=new THREE.Color(0x932900)
const iceBlue=new THREE.Color(0x89e9ff), white=new THREE.Color(0xffffff)
const up=new THREE.Vector3(0,1,0), forward=new THREE.Vector3(0,0,1)
const count=18

export function createElementEffects() {
  const group=new THREE.Group()
  const facet=new THREE.OctahedronGeometry(1)
  const rock=new THREE.IcosahedronGeometry(1,0)
  const blade=new THREE.ConeGeometry(1,2,3)
  const hoop=new THREE.TorusGeometry(1,.07,3,12)
  const pose=new THREE.Object3D()
  const side=new THREE.Vector3(), lift=new THREE.Vector3(), tip=new THREE.Vector3()
  const point=new THREE.Vector3(), velocity=new THREE.Vector3(), tint=new THREE.Color()
  const localOrigin=new THREE.Vector3(), arcEnd=new THREE.Vector3()
  function emitter(){
    const mat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})
    // Electric discharges use three connected low-poly segments and a fork per ray.
    const mesh=new THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>(facet,mat,count*4)
    mesh.frustumCulled=false
    mesh.visible=false
    group.add(mesh)
    return {mesh,mat,kind:'fire' as Signature,t:0,life:1,strong:1,hit:false,seed:0,
      origin:new THREE.Vector3(),normal:new THREE.Vector3(),anchor:undefined as THREE.Object3D|undefined,
      attachment:new THREE.Vector3(),color:new THREE.Color()}
  }
  const pool=Array.from({length:8},emitter)
  let cursor=0
  function emit(kind:Signature, origin:THREE.Vector3, facing:THREE.Vector3, color:THREE.Color,
    strength:number,hit:boolean,seed:number,anchor?:THREE.Object3D){
    const e=pool[cursor++ % pool.length]!
    e.kind=kind;e.origin.copy(origin);e.normal.copy(facing);e.color.copy(color)
    e.t=0;e.life=hit?lifetimes[kind]:Math.min(.52,lifetimes[kind]*.55)
    e.hit=hit;e.seed=seed;e.strong=strength;e.mesh.visible=true
    e.anchor=hit && kind==='fire'?anchor:undefined
    if(e.anchor)e.anchor.worldToLocal(e.attachment.copy(origin))
    e.mesh.geometry=kind==='wind'||kind==='water'&&hit?hoop:
      kind==='earth'||kind==='mist'?rock:kind==='ice'||kind==='growth'?blade:facet
  }
  function draw(e:ReturnType<typeof emitter>,index:number){
    pose.updateMatrix()
    e.mesh.setMatrixAt(index,pose.matrix)
    e.mesh.setColorAt(index,tint)
  }
  function segment(e:ReturnType<typeof emitter>,index:number,a:THREE.Vector3,b:THREE.Vector3,width:number){
    velocity.subVectors(b,a)
    pose.position.lerpVectors(a,b,.5)
    pose.scale.set(width,width,velocity.length()*.53)
    pose.quaternion.setFromUnitVectors(forward,velocity.normalize())
    draw(e,index)
  }
  function update(dt:number){
    for(const e of pool){
      if(!e.mesh.visible)continue
      e.t+=dt
      const t=e.t/e.life
      if(t>=1){e.mesh.visible=false;e.anchor=undefined;continue}
      const spread=1-(1-t)**2
      const k=e.strong*(e.hit?1:.68)
      const fade=Math.min(1,(1-t)*4)
      const n=e.normal
      side.crossVectors(n,Math.abs(n.y)>.92?forward:up).normalize()
      lift.crossVectors(n,side)
      localOrigin.copy(e.origin)
      if(e.anchor)e.anchor.localToWorld(localOrigin.copy(e.attachment))
      e.mat.opacity=fade*(e.kind==='mist'?.52:1)
      let index=0
      for(let i=0;i<count;i++){
        const angle=i*2.39996+e.seed*.47
        const c=Math.cos(angle),s=Math.sin(angle)
        const variation=.6+((i*7+e.seed)%13)/16
        const radius=k*variation
        const outward=e.hit?(.12+.6*(i%4)/3):1.6
        velocity.copy(side).multiplyScalar(c).addScaledVector(lift,s).addScaledVector(n,outward)
        pose.position.copy(e.origin).addScaledVector(velocity,radius*spread)
        pose.scale.setScalar(.09*radius*fade)
        pose.rotation.set(angle,t*3,angle*.3)
        tint.copy(e.color)
        switch(e.kind){
          case 'fire': {
            // Persistent hot spots follow the moving target; loose embers lift off in world space.
            const stuck=e.hit&&i%2===0
            if(stuck)pose.position.copy(localOrigin).addScaledVector(side,c*.24*k).addScaledVector(lift,s*.2*k)
            else pose.position.y+=k*(e.hit?1.1:.4)*t*t
            const flicker=.8+.2*Math.sin(i+e.t*18)
            pose.scale.set(.075,.12,.06).multiplyScalar(radius*fade*flicker)
            tint.copy(e.color).lerp(gold,(1-t)*.65).lerp(coal,t*.75)
            break
          }
          case 'ice': case 'earth':
            pose.position.copy(e.origin).addScaledVector(velocity,radius*t*(e.hit?2.3:1.8))
            pose.position.y+=radius*(1.5*t-3.2*t*t)*(e.hit?1:.35)
            pose.position.y=Math.max(.045,pose.position.y)
            pose.rotation.set(angle+t*(i%5+2),t*4,angle)
            if(e.kind==='ice'){
              pose.scale.set(.064,.26,.08).multiplyScalar(radius*fade)
              tint.copy(iceBlue).lerp(white,i%3*.34)
            }else pose.scale.set(.18,.12,.16).multiplyScalar(radius*fade)
            break
          case 'electric': {
            // Change the bend in discrete steps, keeping adjacent segments joined.
            if(i>=9)continue
            const step=Math.floor(t*5)
            const bend=Math.sin(i*9+step*3)*.24*radius
            const length=radius*(e.hit?1.25:.95)*(.65+.35*Math.sin(t*Math.PI))
            arcEnd.copy(e.origin).addScaledVector(velocity,length)
            tip.lerpVectors(e.origin,arcEnd,.38).addScaledVector(side,bend)
            point.lerpVectors(e.origin,arcEnd,.67).addScaledVector(lift,-bend)
            tint.copy(e.color).lerp(white,.38+(i%3)*.2)
            segment(e,index++,e.origin,tip,.031*k)
            segment(e,index++,tip,point,.026*k)
            segment(e,index++,point,arcEnd,.02*k)
            arcEnd.copy(tip).addScaledVector(side,c*.45*k).addScaledVector(lift,s*.45*k)
            segment(e,index++,tip,arcEnd,.016*k)
            continue
          }
          case 'water':
            if(e.hit){
              if(i>=3)continue
              const ripple=Math.max(.01,t-i*.14)
              pose.position.copy(e.origin).y+=i*.065
              pose.rotation.x=Math.PI/2
              pose.rotation.y=pose.rotation.z=0
              pose.scale.setScalar((.14+ripple*1.45)*k)
            }else pose.scale.set(.075,.17,.08).multiplyScalar(radius*fade)
            break
          case 'wind':
            if(i>=5)continue
            pose.position.copy(e.origin).addScaledVector(n,(spread+i*.09)*k)
            pose.rotation.set(angle+t*5,angle*.3+t*2,angle)
            pose.scale.set(.46+t,.16+t*.34,.45).multiplyScalar(k*fade)
            break
          case 'light':
            pose.quaternion.setFromUnitVectors(forward,velocity.normalize())
            pose.scale.set(.04,.045,.35*(1-t)+.06).multiplyScalar(radius)
            tint.lerp(white,.68)
            break
          case 'dark':
            pose.position.copy(e.origin).addScaledVector(side,Math.cos(angle+t*4)*(1-t)*radius)
              .addScaledVector(lift,Math.sin(angle+t*4)*(1-t)*radius).addScaledVector(n,t*.25)
            pose.scale.set(.14,.065,.095).multiplyScalar(radius*fade)
            break
          case 'mist':
            pose.position.y+=t*t*.65
            pose.scale.setScalar((.1+.28*t)*radius)
            tint.lerp(white,.45)
            break
          case 'growth':
            pose.position.y+=Math.sin(t*Math.PI)*radius*.55
            pose.rotation.z+=Math.sin(t*5+angle)
            pose.scale.set(.09,.2,.025).multiplyScalar(radius*fade)
            break
        }
        draw(e,index++)
      }
      e.mesh.count=index
      e.mesh.instanceMatrix.needsUpdate=true
      if(e.mesh.instanceColor)e.mesh.instanceColor.needsUpdate=true
    }
  }
  function clearAttachments(){for(const e of pool)if(e.anchor){e.mesh.visible=false;e.anchor=undefined}}
  return {group,emit,update,clearAttachments,dispose(){
    group.removeFromParent()
    for(const e of pool){e.mesh.dispose();e.mat.dispose()}
    for(const geo of [facet,rock,blade,hoop])geo.dispose()
  }}
}

