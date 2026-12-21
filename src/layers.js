import {$,tr,label,icon} from './players.js'

const inventory=[
  ['gold','Actor A','人物 A','#ffb846'],
  ['blue','Actor B','人物 B','#98dae7'],
  ['bag','Bag','手提袋','#fff1bf'],
  ['cart','Cart','推车','#ed802b'],
  ['sign','Sign','黑板','#848990'],
  ['shelf','Shelf','货架','#c5ac92'],
  ['flowers','Flowers','花台','#b2bd88'],
  ['awning','Awnings','雨棚','#7ca29e'],
  ['architecture','Storefront','店面','#d4cdbe'],
  ['floor','Pavement','路面','#9b8170']
]

export function initLayers(studio,apply){
  const panel=$('#layerPanel'),button=$('#layers'),counter=$('#layerCount')
  const ids=inventory.map(([id])=>id)
  let visible=new Set(ids),solo=null,saved
  const rows=inventory.map(([id,en,zh,color])=>{
    const row=document.createElement('div')
    row.className='layer-row'
    row.style.setProperty('--tint',color)
    row.innerHTML='<button data-layer="'+id+'"><i></i><b></b><span data-cn="'+zh+'">'+en+'</span></button>'+
      '<button data-solo="'+id+'"><span data-cn="独显">Solo</span></button>'
    const [eye,only]=row.children
    eye.onclick=()=>{
      solo=null
      if(visible.has(id))visible.delete(id)
      else visible.add(id)
      render()
    }
    only.onclick=()=>{
      if(solo===id){
        visible=saved
        solo=null
      }else{
        if(!solo)saved=new Set(visible)
        visible=new Set([id])
        solo=id
      }
      render()
    }
    $('#layerRows').append(row)
    return {id,en,zh,eye,only}
  })
  function render(update=true){
    $('#passSave').disabled=visible.size===0
    counter.textContent=visible.size+' / '+ids.length
    const badge=button.querySelector('small')
    badge.hidden=visible.size===ids.length
    badge.textContent=visible.size
    for(const {id,en,zh,eye,only} of rows){
      const on=visible.has(id)
      eye.setAttribute('aria-pressed',on)
      icon(eye.firstChild,on?'eye':'hide',16)
      only.setAttribute('aria-pressed',solo===id)
      only.firstChild.textContent=solo===id?tr('Undo','还原'):tr('Solo','独显')
      label(only,solo===id?tr('Restore previous layers','还原之前的图层'):tr('Show only '+en,'仅显示'+zh))
    }
    if(update)apply(visible)
  }
  function open(show){
    panel.hidden=!show
    button.setAttribute('aria-expanded',show)
    studio.classList.toggle('layers-open',show)
    if(show)$('#showAll').focus({preventScroll:true})
    else if(panel.contains(document.activeElement))button.focus({preventScroll:true})
  }
  function reset(){
    visible=new Set(ids)
    solo=null
    render()
  }
  button.onclick=()=>open(panel.hidden)
  $('#showAll').onclick=reset
  $('#closeLayers').onclick=()=>open(false)
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden)open(false)
  })
  return {translate:()=>render(false),close:()=>open(false),reset}
}
