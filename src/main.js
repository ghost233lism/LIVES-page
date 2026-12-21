import {openingOffset,setClip} from './clip-source.js'
import {$,tr,clamp,icon,label,wipe,transport,gallery} from './players.js'
import {initResearch} from './research.js'
import {initChapters} from './chapters.js'
import {initEditor} from './editor.js'
import {createScene} from './scene.js'

const studio=$('#studio'),canvas=$('#webgl'),tag=$('.cart-tag'),cartButton=$('#moveCart')
const video=$('#footage'),clipBox=$('#clipBox'),scan=$('.intro-line')
const compareBox=$('#storeWipe'),pair=wipe(compareBox),cases=gallery(),translatePaper=initResearch($('#research'))
const reduceMotion=matchMedia('(prefers-reduced-motion:reduce)').matches
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const FOOTAGE=1.85,FPS=29.97,HERO=162/FPS,LENGTH=349/FPS
const FREEZE=(162-openingOffset)/FPS
let scene,active=true,mode='opening',failed=false,playing=false
let position=HERO,start=0,dirty=true,anim=0,introTime=0,pendingSkip=reduceMotion
let sourceReady=false,slowFrames=0,wireReady=false
const wire=$('.wire')
initChapters()
const editor=initEditor({studio,canvas,tag,cartButton,reduceMotion,scene:()=>scene,
  pause:()=>play(false),
  canEdit(){
    if(mode==='opening'){skip();return false}
    return mode==='scene'&&!!scene
  }
})
const ctrl=transport($('#studioControls'),studio,{
  fps:FPS,play,seek,reset,
  resetLabel:()=>tr('Reset camera, time, edits and layers','重置视角、时间、编辑和图层'),
  resize(){if(scene)resize()}
})

function setLanguage(zh){
  document.documentElement.lang=zh?'zh':'en'
  for(const el of document.querySelectorAll('[data-cn]')){
    el.dataset.en??=el.textContent
    el.textContent=zh?el.dataset.cn:el.dataset.en
  }
  for(const el of document.querySelectorAll('[data-label]'))label(el,el.dataset.label.split('|')[+zh])
  if(touch)$('#zoomhelp').textContent=tr('Pinch to zoom','双指缩放')
  label($('#lang'),tr('中文','English'))
  label($('#studio'),tr('LIVES interactive studio','LIVES 三维交互摄影棚'))
  editor.layers.translate()
  translatePaper(zh)
  ctrl.update()
  cases.translate()
}
for(const el of document.querySelectorAll('i[data-icon]'))icon(el,el.dataset.icon,el.closest('.cart-tag')?15:18)
$('#lang').onclick=()=>setLanguage(document.documentElement.lang!=='zh')
function menu(open){
  $('#nav').classList.toggle('open',open)
  $('.menu').setAttribute('aria-expanded',open)
}
$('.menu').onclick=()=>menu(!$('#nav').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('.menu'))menu(false)})
const sections=[...document.querySelectorAll('#nav a')].map(a=>[a,$(a.hash)])
function nav(){
  $('.mast').classList.toggle('solid',scrollY>38)
  const current=sections.filter(([,el])=>el.getBoundingClientRect().top<innerHeight*.42).at(-1)??sections[0]
  for(const [link] of sections)link.classList.toggle('active',link===current[0])
}
window.addEventListener('scroll',nav,{passive:true})
nav()
setLanguage(false)

function changeMode(next){
  if(next!=='scene')editor.layers.close()
  mode=next
  studio.classList.toggle('opening',next==='opening')
  studio.classList.toggle('comparing',next==='comparing')
  compareBox.hidden=next!=='comparing'
  scan.style.display='none'
  if(next!=='opening'){
    wire.hidden=true
    wire.width=wire.height=0
    wireReady=false
  }
  $('#webgl').tabIndex=next==='scene'?0:-1
  invalidate()
}
function sourceStart(){
  introTime=0
  clipBox.style.clipPath='none'
  scan.style.display='none'
  if(scene&&mode==='opening'&&!pendingSkip)prepareHandoff()
  video.currentTime=FREEZE-FOOTAGE
  if(!pendingSkip&&mode==='opening'&&active&&scene)video.play().catch(()=>{})
  invalidate()
}
function skip(){
  pendingSkip=true
  if(!scene||failed)return
  video.pause()
  position=HERO
  playing=false
  editor.reset()
  changeMode('scene')
}
$('#skip').onclick=skip
$('#replay').onclick=()=>{
  if(failed)return
  play(false)
  pendingSkip=false
  editor.reset()
  changeMode('opening')
  sourceStart()
}
function prepareHandoff(){
  // Shader compilation and copying the wireframe to a second canvas can
  // block the compositor. Do this behind the poster before starting UHD.
  if(wireReady)return
  wire.hidden=true
  scene.draw(162,0)
  scene.wirePass(wire)
  wireReady=true
  dirty=false
}
function advanceIntro(now){
  if(!scene)return
  if(pendingSkip){skip();return}
  if(!sourceReady)return
  if(!introTime&&(video.seeking||video.readyState<2))return
  if(!introTime)introTime=now-Math.max(0,Math.min(FOOTAGE,video.currentTime-(FREEZE-FOOTAGE)))*1000
  const t=(now-introTime)/1000
  if(t<FOOTAGE&&video.currentTime<FREEZE&&!video.paused){
    if(dirty&&t>.25)prepareHandoff()
    return
  }
  if(video.currentTime<FREEZE-.001||video.currentTime>=FREEZE+1/FPS)video.currentTime=FREEZE
  video.pause()
  const n=clamp((t-1.9)/.75)
  const sweep=n*n*(3-2*n)
  wire.hidden=!wireReady||t<1.9||t>2.83
  if(!wire.hidden)wire.style.setProperty('--reveal',(sweep+clamp((t-2.65)/.2)*.24)*100+'%')
  clipBox.style.clipPath='inset(0 0 0 '+(sweep*100)+'%)'
  scan.style.display=n>0&&n<1?'block':'none'
  scan.style.left=sweep*100+'%'
  const x=clamp((t-2.68)/2.55)
  const k=x*x*x*(x*(x*6-15)+10)
  if(dirty||x>0){
    scene.draw(162,k,false,t)
    dirty=false
  }
  if(x===1)skip()
}
function sync(){
  ctrl.display(position,LENGTH,playing)
  if(mode==='comparing')for(const cue of document.querySelectorAll('[data-frame]')){
    cue.classList.toggle('current',Math.abs(+cue.dataset.frame-position*FPS)<1)
  }
}
function play(run){
  if(mode==='opening'){skip();return}
  if(mode==='comparing'){
    pair.play(run)
  } else {
    if(run&&position>=LENGTH-1e-4)position=0
    start=performance.now()-position*1000
    playing=run
    sync()
    invalidate()
  }
}
function seek(t){
  position=clamp(t,0,LENGTH)
  start=performance.now()-position*1000
  if(mode==='comparing')pair.go(position)
  sync()
  invalidate()
}
function reset(){
  play(false)
  editor.reset()
  pair.setSplit(.5)
  seek(HERO)
}
function compare(){
  const resume=playing
  play(false)
  changeMode('comparing')
  if(!pair.video.dataset.clip)pair.load('store-pair',position)
  else pair.go(position)
  if(resume)play(true)
}
for(const cue of document.querySelectorAll('[data-frame]')){
  cue.onclick=()=>{play(false);seek((+cue.dataset.frame+.05)/FPS)}
}
$('#compare').onclick=compare
$('#back').onclick=()=>{
  const resume=!pair.video.paused
  if(pair.video.readyState>=1)position=pair.video.currentTime
  pair.play(false)
  playing=false
  changeMode('scene')
  play(resume)
}
for(const name of ['play','pause','timeupdate','seeked'])pair.video.addEventListener(name,()=>{
  if(mode!=='comparing'||pair.video.readyState<1)return
  playing=!pair.video.paused
  position=pair.video.currentTime
  sync()
})
function fallback(e){
  if(failed)return
  console.warn('Using synchronized video fallback.',e?.message||e?.type||'')
  failed=true
  video.pause()
  studio.classList.add('fallback')
  $('.fallback-message').hidden=false
  if(mode!=='comparing')compare()
}
function resize(){
  wireReady=false
  if(canvas.clientWidth)scene?.resize()
  invalidate()
}
function invalidate(){
  dirty=true
  if(!anim&&active)anim=requestAnimationFrame(tick)
}
function tick(now){
  anim=0
  if(!active||failed)return
  if(mode==='opening')advanceIntro(now)
  if(mode==='scene'){
    if(playing){
      if(scene.ready)position=((now-start)/1000+LENGTH)%LENGTH
      else start=now-position*1000
      dirty=true
    }
    if(dirty){
      const before=performance.now()
      scene.draw(Math.floor(position*FPS+.0001),1,studio.classList.contains('immersive'))
      if(playing&&performance.now()-before>52&&++slowFrames===6)scene.throttle()
      sync()
      dirty=false
    }
  }
  if(!anim&&(mode==='opening'||(mode==='scene'&&playing)))anim=requestAnimationFrame(tick)
}
new ResizeObserver(resize).observe(canvas)
new IntersectionObserver(([entry])=>{
  active=entry.isIntersecting
  if(!active){
    if(mode==='opening')skip()
    else play(false)
    video.pause()
  }else invalidate()
}).observe(studio)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode!=='opening')play(false)})

canvas.addEventListener('wheel',e=>{
  if(mode!=='scene'||e.ctrlKey||(!studio.classList.contains('immersive')&&e.offsetX<canvas.clientWidth*.42))return
  if(e.deltaY===0)return
  const zoom=scene.state.zoom
  const next=clamp(zoom*Math.exp(-e.deltaY*.001),.72,2.05)
  if(zoom!==next||studio.classList.contains('immersive')){
    e.preventDefault()
    scene.zoom(next)
  }
},{passive:false})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    menu(false)
    if(!studio.classList.contains('immersive')&&mode==='comparing'&&!failed)$('#back').click()
  }
  if(e.target.closest('input,summary,a,dialog')||e.ctrlKey||e.metaKey)return
  if(e.code==='Space'&&!e.target.closest('button')){
    if(studio.getBoundingClientRect().bottom>innerHeight*.5){e.preventDefault();play(!playing)}
    else if($('.frame-view').getBoundingClientRect().top<innerHeight&&$('.frame-view').getBoundingClientRect().bottom>0){e.preventDefault();cases.toggle()}
    return
  }
  if(e.target!==canvas||!scene||mode!=='scene')return
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowUp')-(e.key==='ArrowDown')
  if(dx||dy){
    e.preventDefault()
    scene.rotate(dx*.13,dy*.08)
  }else if(['-','=','+'].includes(e.key))scene.zoom(scene.state.zoom*(e.key==='-'?.91:1.1))
})

sync()
function openingLoaded(){
  sourceReady=true
  sourceStart()
}
// Both sources start at frame 96, keeping the video-to-geometry handoff
// identical even when a device rejects the 4K H.264 stream.
const clips=['./media/clips/opening-4k-4dd3d7a36a71.mp4','./media/clips/opening-hd-9ddedf0f76aa.mp4']
function tryOpening(){
  sourceReady=false
  const next=clips.shift()
  if(!next){skip();return}
  setClip(video,next,'high').catch(tryOpening)
}
video.addEventListener('loadedmetadata',openingLoaded)
video.addEventListener('error',tryOpening)
tryOpening()
createScene(canvas,tag,invalidate,fallback,editor.pins).then(s=>{
  scene=s
  resize()
  if(pendingSkip)skip()
  else{
    prepareHandoff()
    if(sourceReady)sourceStart()
  }
}).catch(fallback)
