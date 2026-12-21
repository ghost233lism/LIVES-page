import {setClip} from './clip-source.js'
import {Download, Layers, Eye, EyeOff, X, Box, Scan, createElement, Globe,Menu, Columns2, RotateCcw, SkipForward, Move, Orbit, Mouse,ArrowLeft,ArrowRight,Play, Pause, Maximize, Minimize, ChevronsLeftRight, Hand, RefreshCcw, Focus} from 'lucide'
const icons={save:Download,layers:Layers,eye:Eye,hide:EyeOff,close:X,box:Box,scan:Scan,globe:Globe,menu:Menu,split:Columns2,replay:RotateCcw,skip:SkipForward,move:Move,orbit:Orbit,mouse:Mouse,back:ArrowLeft,left:ArrowLeft,right:ArrowRight,play:Play,pause:Pause,expand:Maximize,collapse:Minimize,drag:ChevronsLeftRight,touch:Hand,reset:RefreshCcw,focus:Focus}
export const $=s=>document.querySelector(s)
export const tr=(en,cn)=>document.documentElement.lang==='zh'?cn:en
export const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,value))
export function icon(node,key,size=18){
  const svg=createElement(icons[key])
  const filled=['play','pause'].includes(key)
  for(const [k,val] of Object.entries({'aria-hidden':true,width:size,height:size,'stroke-width':filled?1:1.65,fill:filled?'currentColor':'none'}))svg.setAttribute(k,val)
  node.replaceChildren(svg)
}
export function label(el,s){el.setAttribute('aria-label',s);el.title=s}
const pad=n=>String(n).padStart(2,'0')
export function time(t){const cs=Math.round(t*100);return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100)}

let fullscreen=null
function collapse(){
  if(!fullscreen)return
  const {target,update}=fullscreen
  fullscreen=null
  target.classList.remove('theater','immersive')
  document.body.classList.remove('lock')
  update()
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)collapse()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fullscreen&&!document.fullscreenElement)collapse()})

export function transport(root,target,actions){
  root.className='transport'
  root.innerHTML=`<button class="play-btn"></button><output class="time"></output>
    <div class="seek-box"><input type="range" min="0" step="0.001" value="0"></div>
    <span class="time duration"></span><button class="reset"></button><button class="fullscreen"></button>`
  const [play,clock,box,total,reset,expand]=root.children
  const seek=box.firstElementChild
  let playing=false,length=0,wasPlaying=false
  function update(){
    const large=target.classList.contains('immersive')
    icon(expand,large?'collapse':'expand',19)
    icon(play,playing?'pause':'play',20)
    icon(reset,'reset',19)
    label(play,playing?tr('Pause','暂停'):tr('Play','播放'))
    label(expand,large?tr('Exit full screen','退出全屏'):tr('Full screen','全屏'))
    label(reset,actions.resetLabel())
    seek.setAttribute('aria-label',tr('Timeline','时间轴'))
    actions.resize?.()
  }
  expand.onclick=async()=>{
    if(fullscreen){
      if(document.fullscreenElement)await document.exitFullscreen()
      collapse()
      return
    }
    fullscreen={target,update}
    document.body.classList.add('lock')
    target.classList.add('immersive')
    try{await target.requestFullscreen()}catch{target.classList.add('theater')}
    update()
  }
  play.onclick=()=>actions.play(!playing)
  reset.onclick=actions.reset
  seek.oninput=()=>actions.seek(+seek.value)
  seek.onpointerdown=()=>{wasPlaying=playing;if(playing)actions.play(false)}
  seek.onchange=seek.onpointerup=seek.onpointercancel=()=>{if(wasPlaying){wasPlaying=false;actions.play(true)}}
  seek.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    actions.play(false)
    actions.seek(clamp(+seek.value+(e.key==='ArrowRight'?1:-1)/actions.fps,0,length))
  }
  function display(t,dur,run){
    if(length!==dur){length=dur;seek.max=dur;total.textContent=time(dur)}
    if(run!==playing){playing=run;update()}
    seek.value=t;clock.textContent=time(t)
    seek.style.setProperty('--progress',(100*t/dur)+'%')
    seek.setAttribute('aria-valuetext',time(t))
  }
  update()
  return {display,update,play}
}

// A single video stores both faces of the wipe. Each redraw uses exactly one
// decoded frame even on browsers without requestVideoFrameCallback.
export function wipe(root){
  root.innerHTML=`<video playsinline muted loop preload="metadata" hidden></video><canvas></canvas>
    <div class="wipe-labels"><span data-cn="原片">Input video</span><span data-cn="重建">LIVES</span></div>
    <input type="range" min="0" max="1000" value="500" data-label="Compare original and reconstruction|对比原片和重建">
    <div class="divider"><b><i data-icon="drag"></i></b></div>
    <button class="retry" data-cn="重新加载" hidden>Retry video</button>`
  const [video,canvas,,slider,handle,retry]=root.children
  const ctx=canvas.getContext('2d',{alpha:false})
  const poster=new Image()
  let split=.5,ready=false,pending=null,frameId,afterLoad=null
  function render(){
    const img=ready&&video.readyState>=2?video:poster
    const w=(img.videoWidth||img.naturalWidth)/2,h=img.videoHeight||img.naturalHeight
    if(!w||!h)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const x=Math.round(w*split)
    if(x>0)ctx.drawImage(img,0,0,x,h,0,0,x,h)
    if(x<w)ctx.drawImage(img,w+x,0,w-x,h,x,0,w-x,h)
  }
  function setSplit(f){
    split=f
    slider.value=f*1000
    handle.style.left=f*100+'%'
    root.style.setProperty('--split',f)
    render()
  }
  slider.oninput=()=>setSplit(+slider.value/1000)
  poster.onload=render
  function loop(){
    render()
    if(!video.paused)frameId=requestAnimationFrame(loop)
  }
  video.onplay=()=>{cancelAnimationFrame(frameId);loop()}
  video.onpause=()=>{cancelAnimationFrame(frameId);render()}
  video.onloadedmetadata=()=>{
    if(pending!=null){video.currentTime=pending;pending=null}
  }
  video.onloadeddata=video.onseeked=()=>{
    ready=true
    render()
    if(afterLoad){afterLoad();afterLoad=null}
  }
  let loading=false,requested=false
  video.onerror=()=>{retry.hidden=false}
  retry.onclick=()=>{load(video.dataset.clip,pending??video.currentTime);play(true)}
  function play(on){
    requested=on
    if(loading)return
    if(on)video.play().catch(err=>{if(err.name!=='AbortError')retry.hidden=false})
    else video.pause()
  }
  function go(t){if(!loading&&video.readyState>=1)video.currentTime=t;else pending=t}
  function load(name,t,then){
    video.pause()
    ready=false
    requested=false
    afterLoad=then
    retry.hidden=true
    pending=t
    video.dataset.clip=name
    poster.src='./media/clips/'+(name==='store-pair'?name:name+'-pair')+'.jpg'
    video.preload='auto'
    setSplit(name==='01'?.51:.5)
    const src='./media/clips/'+name+'.mp4'
    loading=true
    setClip(video,src).then(current=>{
      if(!current)return
      loading=false
      if(requested)play(true)
    }).catch(err=>{
      if(err.name==='AbortError')return
      loading=false
      retry.hidden=false
    })
  }
  return {video,render,load,go,play,setSplit}
}

const clips=[
  ['On the edge','悬空抓握','Follow the hands on the ledge, then watch the fall from above.','先看双手如何抓住边缘，再从俯拍镜头观察下落动作。',265,68],
  ['Ladder escape','攀梯脱险','Follow the climber past the foreground figure and the rungs.','跟随攀爬者，观察他与前景人物、梯级的遮挡。',119,42],
  ['Snowy peaks','雪山飞越','Trace the ridgelines against the sky as the camera moves.','跟随镜头，沿着天空与山脊的交界线观察山形。',217,9],
  ['River otters','河岸水獭','Simple shapes mark the animals’ positions among the rocks.','几何体标出了水獭在石滩上的位置。',217,136],
  ['Canyon drive','峡谷飞车','Track the car against the bend in the road across three shots.','观察三个镜头里车身与弯道的相对位置。',259,76],
  ['Night flight','夜航','Watch the cockpit frame against the changing horizon.','留意座舱框架与地平线的相对变化。',265,11],
  ['Long shot','远投对抗','Follow the shooter and defender as their paths cross.','观察投篮者和防守者的相对位置。',186,28],
  ['Court play','球场攻防','Check the spacing between players as the ball moves.','跟随篮球，观察几名球员之间的距离。',126,37],
  ['Group dance','五人舞','Pause on a shared beat and compare the five dancers’ poses.','在同一拍停住，对照五位舞者的姿态。',377,16]
]
export function gallery(){
  const strip=$('#strip'),screen=$('.frame-view')
  const pair=wipe($('#galleryWipe'))
  const previews=[]
  let selection=-1,seekTime=null,inView=false,wantsPlay=true
  function refresh(){
    const visible=inView&&!document.hidden
    pair.play(visible&&wantsPlay)
    for(const video of previews){
      if(!visible){video.pause();continue}
      if(!video.hasAttribute('src')){
        if(video.dataset.loading)continue
        video.dataset.loading='1'
        setClip(video,video.dataset.src).then(()=>{
          if(inView&&!document.hidden)return video.play()
        }).catch(()=>{}).finally(()=>{delete video.dataset.loading})
      }else video.play().catch(()=>{}) // keep the poster if autoplay is blocked
    }
  }
  function play(on){
    wantsPlay=on
    refresh()
  }
  const transportBar=transport($('#galleryControls'),screen,{
    fps:24,play,reset(){pair.go(0);pair.setSplit(.5);play(true)},
    resetLabel:()=>tr('Restart clip','回到开头'),seek:pair.go
  })
  function display(){
    if(selection<0)return
    transportBar.display(seekTime??pair.video.currentTime,clips[selection][4]/24,!pair.video.paused)
  }
  for(const event of ['timeupdate','seeked','pause','play','seeking'])pair.video.addEventListener(event,display)
  function translate(){
    const zh=+(document.documentElement.lang==='zh')
    const clip=clips[selection]
    $('#caseName').textContent=clip[zh]
    $('#caseNote').textContent=clip[zh+2]
    $('#caseMeta').textContent=clip[4]+tr(' FRAMES   /   24 FPS',' 帧   /   24 FPS')
    $('#caseNumber').textContent=pad(selection+1)+'  /  09'
    $('#preRepair').hidden=selection<6
    ;[...strip.children].forEach((button,i)=>label(button,clips[i][zh]))
    transportBar.update()
  }
  function select(index,fromButton=true){
    if(index===selection){play(true);return}
    wantsPlay=true
    selection=(index+clips.length)%clips.length
    const button=strip.children[selection]
    for(const item of strip.children)item.setAttribute('aria-pressed',item===button)
    if(fromButton)strip.scrollTo({left:button.offsetLeft-strip.clientWidth/2+button.offsetWidth/2,behavior:'smooth'})
    seekTime=0
    pair.load(pad(selection+1),0,()=>{seekTime=null;display()})
    refresh()
    display()
    translate()
  }
  clips.forEach((_,i)=>{
    const b=document.createElement('button')
    const prefix='./media/clips/'+pad(i+1)
    b.innerHTML='<video muted playsinline loop preload="none" aria-hidden="true" poster="'+prefix+'.jpg" data-src="'+prefix+'-loop.mp4"></video><span>'+pad(i+1)+'</span>'
    b.firstChild.muted=true
    previews.push(b.firstChild)
    b.onclick=()=>select(i)
    strip.append(b)
  })
  $('#prev').onclick=()=>select(selection-1)
  $('#next').onclick=()=>select(selection+1)
  select(0,false)
  new IntersectionObserver(([e])=>{
    inView=e.isIntersecting&&e.intersectionRatio>.005
    refresh()
  },{threshold:[0,.01]}).observe($('#examples'))
  document.addEventListener('visibilitychange',refresh)
  return {translate,toggle:()=>play(pair.video.paused)}
}
