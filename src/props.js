import * as T from 'three'
import {clamp} from './players.js'
import './props.css'

const vec = (...a)=>new T.Vector3(...a)
const smooth = x=>x*x*(3-2*x)
const Z = vec(0,0,1)

// Each part is made from the original Blender nodes. For moveable groups we
// retain the baked world-space coordinates, adding a separate transform for
// the visitor and another for the exploded view.
const specs = {
  shelf: {
    title:['Move shelf','移动货架'], match:/metal_shelf_unit|left_shelf_stock|hanging_coat/,
    pin:[-.34,.81,-.027], limit:[-.06,.045,-.115,0], preset:[-.055,-.107],
    spread:[-.115,-.065,.035]
  },
  sign: {
    title:['Move sign','移动黑板'],match:/chalkboard/,
    pin:[-.129,.81,-.079],limit:[-.292,.029,-.094,0],preset:[-.233,-.079],
    spread:[-.067,-.215,0]
  },
  cast: {
    title:['Move actors','移动人物'],match:/_SMPL|white_plastic_bag/,
    pin:[-.027,.865,.02],limit:[-.088,.084,-.097,.012],preset:[.063,-.085],
    spread:[0,-.197,.044]
  },
  flowers: {
    title:['Move flowers','移动花台'],match:/florist_(low_stand|front_arrangement)|potted_plant/,
    pin:[.394,.977,-.078],limit:[-.009,.078,-.194,0],preset:[.064,-.171],
    spread:[.145,-.092,.024]
  },
  awning:{
    title:['Tilt awnings','翻转雨棚'],match:/yellow_awning|flower_shop_canopy/,
    pin:[.056,.78,.176],limit:[0,1,0,0],preset:[.9,0],
    spread:[0,.005,.189]
  },
  cart: {
    title:['Move cart','挪动推车'],match:/wheeled_cart/,
    pin:[.196,.865,-.075],limit:[-.177,.222,-.117,.012],preset:[.15,-.067],
    spread:[.14,-.245,-.002]
  }
}

export function makePins(root){
  const pins={}
  for(const [id,spec] of Object.entries(specs)){
    const pin=document.createElement('button')
    pin.className='prop-dot'
    pin.dataset.prop=id
    pin.dataset.label=spec.title.join('|')
    pin.style.setProperty('--order',Object.keys(pins).length)
    const tip=document.createElement('span')
    tip.textContent=spec.title[0]
    tip.dataset.cn=spec.title[1]
    tip.setAttribute('aria-hidden','true')
    pin.append(tip)
    root.append(pin)
    pins[id]=pin
  }
  return pins
}

export function groupParts(scene,meshes,pins,cartTag,renderer,invalidate){
  const parts={},hitMap=new WeakMap()
  const architecture=new T.Group(),floor=new T.Group()
  scene.add(architecture,floor)
  for(const [id,spec] of Object.entries(specs)){
    const group=new T.Group()
    scene.add(group)
    parts[id]={...spec,id,group,objects:[],offset:vec(),anchor:vec(...spec.pin),world:vec(),pinElement:pins[id]}
  }
  const cast=parts.cast
  // Keep layer visibility independent of the per-frame visibility of the
  // two performers and the object that changes hands.
  const layers={architecture,floor}
  for(const [id,part] of Object.entries(parts))if(part!==cast)layers[id]=part.group
  for(const id of ['gold','blue','bag']){
    layers[id]=new T.Group()
    cast.group.add(layers[id])
  }
  const hinges=[]
  for(const mesh of meshes){
    const part=Object.values(parts).find(p=>p.match.test(mesh.name))
    if(!part){
      const isFloor=/inferred_street|sidewalk_floor|curb_drain|paving_flags|pavement_joints/.test(mesh.name)
      ;(isFloor?floor:architecture).add(mesh)
      continue
    }
    part.objects.push(mesh)
    hitMap.set(mesh,part)
    if(part===parts.awning){
      const left=mesh.name.includes('yellow')
      const hinge=new T.Group()
      const pivot=left?vec(.0215,.9335,.223):vec(.401,.978,.209)
      hinge.position.copy(pivot)
      hinge.userData.axis=left?vec(.511,.065,0).normalize():vec(.302,.04,0).normalize()
      mesh.position.copy(pivot).negate()
      part.group.add(hinge)
      hinge.add(mesh)
      hinges.push(hinge)
      if(left)part.pivotMesh=mesh
    }else if(part===cast){
      const layer=mesh.name.includes('person_1')?'gold':mesh.name.includes('person_0')?'blue':'bag'
      layers[layer].add(mesh)
      mesh.userData.layer=layers[layer]
    }else part.group.add(mesh)
  }

  // Dotted leader lines show the original anchor of each scattered assembly.
  const links=new T.BufferGeometry()
  const pairs=new Float32Array(Object.keys(parts).length*6)
  links.setAttribute('position',new T.BufferAttribute(pairs,3))
  const guides=new T.LineSegments(links,new T.LineDashedMaterial({color:0xffce80,dashSize:.011,gapSize:.008,transparent:true,opacity:.7,depthWrite:false}))
  guides.frustumCulled=false
  scene.add(guides)
  let hovered=null,previous=-1
  const scratch=vec(),projection=vec()
  function display(visible){
    for(const [id,group] of Object.entries(layers))group.visible=visible.has(id)
    highlight(null)
    renderer.shadowMap.needsUpdate=true
    invalidate()
  }
  function update(frameOffset,spread){
    for(const m of cast.objects)m.visible=m.userData.inFrame!==false
    const focus=['gold','blue','bag'].map(id=>layers[id]).find(group=>group.visible&&group.children[0].visible)
    cast.group.visible=!!focus
    if(spread!==previous){
      previous=spread
      renderer.shadowMap.needsUpdate=true
    }
    architecture.position.set(0,.085*spread,.052*spread)
    floor.position.set(0,0,-.073*spread)
    guides.visible=spread>.03
    let k=0
    for(const p of Object.values(parts)){
      const {group,offset}=p
      group.position.fromArray(p.spread).multiplyScalar(spread)
      if(p===parts.cart)group.position.add(scratch.fromArray(frameOffset))
      if(p===parts.awning){
        for(const hinge of hinges)hinge.quaternion.setFromAxisAngle(hinge.userData.axis,-offset.x*1.12)
      }else{
        group.position.add(offset)
      }
      if(p===parts.shelf)group.position.z-=.027*smooth(clamp((-offset.y-.012)/.048))
      if(p===cast&&focus){
        p.actor=focus.children[0]
        // In motion the marker follows the torso, never the fingers.
        p.actor.geometry.computeBoundingBox()
        const box=p.actor.geometry.boundingBox
        box.getCenter(p.anchor)
        p.anchor.z=box.max.z-(box.max.z-box.min.z)*.29
      }
      if(guides.visible&&group.visible){
        scratch.copy(p.anchor).add(group.position).toArray(pairs,k)
        scratch.addScaledVector(projection.fromArray(p.spread),-spread).toArray(pairs,k+3)
        k+=6
      }
    }
    if(guides.visible){
      links.setDrawRange(0,k)
      links.attributes.position.needsUpdate=true
      guides.computeLineDistances()
    }
  }
  function project(camera,w,h,narrow){
    for(const p of Object.values(parts)){
      const visible=p.group.visible
      p.pinElement.hidden=!visible
      if(p===parts.cart)cartTag.hidden=!visible
      if(!visible)continue
      p.world.copy(p.anchor).applyMatrix4((p.pivotMesh||p.group).matrixWorld)
      projection.copy(p.world).project(camera)
      const px=(projection.x+1)*.5*w,py=(1-projection.y)*.5*h
      p.x=px;p.y=py
      const targets=p===parts.cart?[p.pinElement,cartTag]:[p.pinElement]
      for(const element of targets){
        element.style.transform='translate3d('+px.toFixed(1)+'px,'+py.toFixed(1)+'px,0)'
        element.classList.toggle('left',px>w-(narrow?131:167))
        element.style.visibility=py<h-82&&py>50&&px>6&&px<w-6?'':'hidden'
      }
    }
  }
  function highlight(id){
    if(hovered===id)return
    hovered=id
    for(const p of Object.values(parts)){
      for(const item of p.objects){
        item.material.emissive.setHex(id===p.id?0x66340c:0)
      }
      p.pinElement.classList.toggle('lit',id===p.id)
    }
    cartTag.classList.toggle('quiet',!!id&&id!=='cart')
    invalidate()
  }
  function set(id,x,y){
    const p=parts[id], [xmin,xmax,ymin,ymax]=p.limit
    x=clamp(x,xmin,xmax)
    y=clamp(y,ymin,ymax)
    if(id==='sign')y=Math.min(y,-.084*smooth(clamp(-x/.064)))
    if(id==='flowers')y=Math.min(y,-.074*smooth(clamp(x/.05)))
    p.offset.set(x,y,0)
    renderer.shadowMap.needsUpdate=true
    invalidate()
  }
  function reset(){
    for(const part of Object.values(parts))part.offset.set(0,0,0)
    display(new Set(Object.keys(layers)))
  }
  function hit(ray){
    const pick=ray.intersectObjects(meshes.filter(m=>{
      // Exclude hidden layers and respect foreground geometry. A click on
      // the exterior wall should not grab a prop behind it.
      for(let node=m;node;node=node.parent)if(!node.visible)return false
      return true
    }),false)[0]
    return pick?hitMap.get(pick.object)?.id:null
  }
  function dragFrom(id,x,y,rayAt,height){
    const part=parts[id],from=part.offset.clone()
    const plane=new T.Plane(Z,-part.world.z)
    const a=rayAt(x,y).intersectPlane(plane,vec())
    const dest=vec()
    return (dx,dy)=>{
      if(id==='awning'){
        set(id,from.x+(.24*dx-dy)/clamp(height*.19,76,160),0)
      }else if(a&&rayAt(x+dx,y+dy).intersectPlane(plane,dest)){
        dest.sub(a).add(from)
        set(id,dest.x,dest.y)
      }
    }
  }
  return {parts,layers,guides,display,update,project,hit,dragFrom,highlight,set,reset}
}
