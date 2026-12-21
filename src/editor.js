import {$,clamp} from './players.js'
import {makePins} from './props.js'
import {passControls} from './passes.js'
import {initLayers} from './layers.js'

export function initEditor({studio,canvas,tag,cartButton,reduceMotion,scene,canEdit,pause}){
  const passes=passControls(studio,scene)
  const pins=makePins($('#handles'))
  const layers=initLayers(studio,visible=>scene()?.props.display(visible))
  const separate=$('#separate'),explode=$('#explode'),markers=$('#pins')
  let tween=0
  const pointers=new Map()
  let drag=null,dist=0

  function animate(duration,update){
    cancelAnimationFrame(tween)
    if(reduceMotion){update(1);return}
    const begin=performance.now()
    function step(now){
      const f=clamp((now-begin)/duration)
      update(f*f*(3-2*f))
      if(f<1)tween=requestAnimationFrame(step)
    }
    tween=requestAnimationFrame(step)
  }
  function spread(value){
    separate.value=Math.round(value*100)
    separate.style.setProperty('--amount',separate.value+'%')
    explode.setAttribute('aria-pressed',value>0)
    scene()?.separate(value)
  }
  separate.oninput=()=>{
    cancelAnimationFrame(tween)
    spread(+separate.value/100)
  }
  explode.onclick=()=>{
    const from=scene().state.spread,to=from>.5?0:1
    animate(770,f=>spread(from+(to-from)*f))
  }
  function showPins(on){
    markers.setAttribute('aria-pressed',on)
    studio.classList.toggle('no-pins',!on)
    scene()?.props.highlight(null)
  }
  markers.onclick=()=>showPins(markers.getAttribute('aria-pressed')!=='true')
  function reset(){
    cancelAnimationFrame(tween)
    passes.reset()
    layers.reset()
    layers.close()
    spread(0)
    showPins(true)
    scene()?.reset()
  }
  function toggle(id){
    pause()
    const {offset,preset}=scene().props.parts[id]
    const from=offset.clone(),to=from.length()>.005?[0,0]:preset
    animate(500,f=>scene().props.set(id,from.x+(to[0]-from.x)*f,from.y+(to[1]-from.y)*f))
  }
  function pointerDown(e,handle){
    if(e.button>0||!canEdit())return
    if(e.pointerType==='touch'&&!handle&&!studio.classList.contains('immersive')){
      const y=e.clientY-canvas.getBoundingClientRect().top
      if(y<canvas.clientHeight*.275||y>canvas.clientHeight*.76)return
    }
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    pointers.set(e.pointerId,[x,y])
    if(pointers.size>1){
      const [a,b]=pointers.values()
      dist=Math.hypot(a[0]-b[0],a[1]-b[1])
      drag=null
      scene().props.highlight(null)
      return
    }
    cancelAnimationFrame(tween)
    studio.classList.add('dragging')
    const id=handle||scene().hit(x,y)
    if(id){
      pause()
      scene().props.highlight(id)
      if(id==='cart')tag.classList.add('moving')
    }
    drag={id,x,y,shifted:false,move:id?scene().dragFrom(id):null}
  }
  function pointerMove(e){
    if(!pointers.has(e.pointerId))return
    const x=e.clientX,y=e.clientY
    pointers.set(e.pointerId,[x,y])
    if(pointers.size>=2){
      const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1])
      if(dist>0)scene().zoom(scene().state.zoom*d/dist)
      dist=d
      return
    }
    if(!drag)return
    const dx=x-drag.x,dy=y-drag.y
    if(drag.move){
      drag.shifted ||= Math.hypot(dx,dy)>3
      if(drag.shifted)drag.move(dx,dy)
    }else{
      scene().rotate(-dx*3.9/canvas.clientWidth,dy*2.7/canvas.clientHeight)
      drag.x=x
      drag.y=y
    }
  }
  function pointerUp(e){
    if(!pointers.delete(e.pointerId)||pointers.size)return
    if(drag?.move&&!drag.shifted&&e.type==='pointerup')toggle(drag.id)
    tag.classList.remove('moving')
    studio.classList.remove('dragging')
    scene().props.highlight(null)
    drag=null
  }
  for(const surface of [canvas,cartButton,...Object.values(pins)]){
    const id=surface===cartButton?'cart':surface.dataset.prop
    surface.addEventListener('pointerdown',e=>pointerDown(e,id))
    surface.addEventListener('pointermove',pointerMove)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,pointerUp)
    if(!id)continue
    // Touch can generate a second, detail=0 click after the captured
    // pointerup, which would instantly undo a preset on reduced motion.
    let lastRelease=-Infinity
    surface.addEventListener('pointerup',e=>{lastRelease=e.timeStamp})
    surface.onclick=e=>{
      if(e.detail===0&&e.timeStamp-lastRelease>400&&scene())toggle(id)
    }
    surface.onpointerenter=e=>{if(!drag&&e.pointerType==='mouse')scene()?.props.highlight(id)}
    surface.onpointerleave=()=>{if(!drag)scene()?.props.highlight(null)}
    surface.onfocus=()=>scene()?.props.highlight(id)
    surface.onblur=()=>scene()?.props.highlight(null)
    surface.onkeydown=e=>{
      lastRelease=-Infinity
      const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowUp')-(e.key==='ArrowDown')
      if(!dx&&!dy)return
      e.preventDefault()
      cancelAnimationFrame(tween)
      pause()
      const {offset}=scene().props.parts[id]
      if(id==='awning')scene().props.set(id,offset.x+(dx+dy)*.1,0)
      else scene().props.set(id,offset.x+dx*.024,offset.y+dy*.018)
    }
  }
  return {pins,layers,reset}
}
