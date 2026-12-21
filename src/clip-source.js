// Use a seekable Blob even on hosts without HTTP Range support.
export const openingOffset=96

const sources=new WeakMap()
export async function setClip(video,src,priority='auto'){
  const old=sources.get(video)
  if(old){
    old.controller.abort()
    video.pause()
    video.removeAttribute('src')
    video.load()
    if(old.url)URL.revokeObjectURL(old.url)
  }
  const item={controller:new AbortController(),url:null}
  sources.set(video,item)
  const response=await fetch(src,{signal:item.controller.signal,priority})
  if(!response.ok)throw new Error('Video request failed: '+response.status)
  const data=await response.blob()
  if(sources.get(video)!==item)return false
  item.url=URL.createObjectURL(data)
  video.src=item.url
  video.load()
  return true
}
