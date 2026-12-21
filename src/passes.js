import * as T from 'three'
import {$,clamp} from './players.js'
import './passes.css'

// Labels follow the exported Blender groups. Static glass, walls and fixtures
// have separate colors so occlusions remain readable from either side.
const palette=[
  [/person_0/,0x66caef],[/person_1/,0xffae39],[/plastic_bag/,0xfaf8e6],
  [/cart/,0xf25d72],[/awning|canopy/,0x25c1a7],[/chalkboard/,0xf59764],
  [/arrangement|potted_plant|florist_low_stand/,0xa3d759],[/shelf|hanging_coat/,0x8f82f5],
  [/glass_door|window/,0x3e79be],[/mat|notice|banner|menu/,0xffd376],
  [/street|drain/,0x3c4867],[/sidewalk|paving|pavement|floor/,0x788aa4],
  [/interior|counter|kitchen|vending/,0x9a5e9f]
]
const shaderVertex=`
  varying vec3 n;
  varying float z;
  void main(){
    n = normalMatrix * normal;
    vec4 v = modelViewMatrix * vec4(position,1.);
    z = -v.z;
    gl_Position = projectionMatrix * v;
  }`
const normalFragment=`
  varying vec3 n;
  void main(){
    vec3 direction=normalize(n)*(gl_FrontFacing?1.:-1.);
    gl_FragColor=vec4(.5+.5*direction,1.);
  }`
const depthFragment=`
  varying float z;
  uniform vec2 uRange;
  void main(){
    float f = clamp((z-uRange.x)/(uRange.y-uRange.x),0.,1.)*4.;
    vec3 color = mix(vec3(1.,.94,.66),vec3(1.,.55,.26),clamp(f,0.,1.));
    color = mix(color,vec3(.81,.20,.43),clamp(f-1.,0.,1.));
    color = mix(color,vec3(.38,.19,.61),clamp(f-2.,0.,1.));
    color = mix(color,vec3(.10,.12,.28),clamp(f-3.,0.,1.));
    gl_FragColor=vec4(color,1.);
  }`

export function makePasses(renderer,scene,camera,stage,meshes,guides,invalidate){
  const base=meshes.map(m=>m.material),labelCache=new Map()
  const range=new T.Vector2()
  const flat=options=>new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false,...options})
  const shader=fragmentShader=>new T.ShaderMaterial({
    vertexShader:shaderVertex,fragmentShader,side:T.DoubleSide,uniforms:{uRange:{value:range}}
  })
  const materials={
    normal:shader(normalFragment),
    depth:shader(depthFragment),
    wire:flat({color:0x151921,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  }
  const labels=meshes.map(mesh=>{
    const color=palette.find(([re])=>re.test(mesh.name))?.[1]??0xb4adce
    if(!labelCache.has(color))labelCache.set(color,flat({color}))
    return labelCache.get(color)
  })
  const grid=flat({color:0xffc57a,wireframe:true,transparent:true,opacity:.76,depthWrite:false})
  let mode='beauty',split=null
  function renderPass(){
    if(mode==='beauty')return renderer.render(scene,camera)
    for(let i=0;i<meshes.length;i++)meshes[i].material=mode==='semantic'?labels[i]:materials[mode]
    renderer.render(scene,camera)
    if(mode==='wire'){
      const show=stage.visible
      guides.visible=false
      stage.visible=false
      renderer.autoClear=false
      scene.overrideMaterial=grid
      renderer.render(scene,camera)
      scene.overrideMaterial=null
      renderer.autoClear=true
      stage.visible=show
    }
    for(let i=0;i<meshes.length;i++)meshes[i].material=base[i]
  }
  function render(w,h,dist,yaw,pitch,spread){
    // Fit the display range to the orbit, independent of frame or layer
    // visibility. Hiding one actor never recolors the rest of the scene.
    const margin=.28+.35*Math.abs(Math.sin(yaw))+.11*Math.sin(pitch)+.14*spread
    range.set(dist-.135-margin,dist-.135+margin)
    if(split!==null){
      renderer.render(scene,camera)
      renderer.setScissorTest(true)
      renderer.setScissor(split*w,0,w-split*w,h)
    }
    const wasVisible=guides.visible
    renderPass()
    guides.visible=wasVisible
    if(split!==null)renderer.setScissorTest(false)
  }
  function save(frame){
    const wasVisible=guides.visible
    guides.visible=stage.visible=false
    // Draw a clean single pass immediately before reading the WebGL buffer.
    // No overlay, studio floor, split divider or screen labels are exported.
    renderPass()
    const canvas=renderer.domElement,copy=document.createElement('canvas')
    copy.width=canvas.width
    copy.height=canvas.height
    const ctx=copy.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(canvas,0,0)
    stage.visible=true
    guides.visible=wasVisible
    invalidate()
    const {width,height}=copy,rgba=ctx.getImageData(0,0,width,height).data
    let x0=width,y0=height,x1=0,y1=0
    for(let y=0,i=3;y<height;y++)for(let x=0;x<width;x++,i+=4){
      if(!rgba[i])continue
      x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1)
    }
    if(x1<x0)return
    const out=document.createElement('canvas')
    out.width=x1-x0+25;out.height=y1-y0+25
    out.getContext('2d').drawImage(copy,12-x0,12-y0)
    const name='LIVES-'+mode+'-'+String(frame).padStart(3,'0')+'.png'
    out.toBlob(blob=>{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download=name
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),15000)
    })
  }
  return {render,save,change(next,x){mode=next;split=x;invalidate()}}
}

export function passControls(studio,scene){
  const bar=$('#passes'),compare=$('#passCompare'),divider=$('#passDivider')
  const buttons=[...bar.querySelectorAll('button[data-pass]')]
  let mode='beauty',split=false,x=.68,restorePins=false
  function update(){
    studio.dataset.render=mode
    bar.querySelector('.depth-key').hidden=mode!=='depth'
    for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.pass===mode)
    compare.setAttribute('aria-pressed',split)
    divider.hidden=!split
    divider.style.left=x*100+'%'
    divider.setAttribute('aria-valuenow',Math.round(x*100))
    studio.classList.toggle('split-pass',split)
    scene()?.passes.change(mode,split?x:null)
  }
  function select(next){
    const pins=$('#pins')
    if(mode==='beauty'&&next!=='beauty'){
      restorePins=pins.getAttribute('aria-pressed')==='true'
      if(restorePins)pins.click()
    }else if(mode!=='beauty'&&next==='beauty'&&restorePins&&pins.getAttribute('aria-pressed')==='false')pins.click()
    mode=next
    if(mode==='beauty')split=false
    update()
  }
  function center(){
    const centered=studio.classList.contains('immersive')||matchMedia('(max-width:780px) and (max-aspect-ratio:25/26)').matches
    x=centered ? .51 : .68
    update()
  }
  for(const button of buttons)button.onclick=()=>select(button.dataset.pass)
  compare.onclick=()=>{
    if(mode==='beauty')select('depth')
    split=!split
    center()
  }
  $('#passSave').onclick=()=>scene()?.save()
  function move(event){
    const rect=studio.getBoundingClientRect()
    x=clamp((event.clientX-rect.left)/rect.width,.04,.96)
    update()
  }
  divider.onpointerdown=e=>{e.preventDefault();divider.setPointerCapture(e.pointerId);move(e)}
  divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId))move(e)}
  divider.onkeydown=e=>{
    const n={ArrowLeft:-.025,ArrowRight:.025,Home:-1,End:1}[e.key]
    if(!n)return
    e.preventDefault()
    x=clamp(x+n,.04,.96)
    update()
  }
  new ResizeObserver(()=>{if(split)center()}).observe(studio)
  update()
  return {reset(){select('beauty')}}
}
