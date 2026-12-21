// Exercise both real H.264 decodes. Run after npm run build.
// Pass the published site URL as an argument to repeat the tests online.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {preview} from 'vite'

const server=process.argv[2]?null:await preview({
  preview:{host:'127.0.0.1',port:0,open:false}
})
const url=process.argv[2]||'http://127.0.0.1:'+server.httpServer.address().port+'/'
const qa='.work/qa/'+(server?'staged':'published')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir(qa,{recursive:true})
try{
  for(const [width,height,fallback] of [[1440,900,false],[390,844,false],[1280,720,true]]){
    const mobile=width<600
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
      deviceScaleFactor:mobile?2:1,reducedMotion:'no-preference'})
    const errors=[],requests=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    p.on('request',r=>{
      if(/\.pdf\b/i.test(r.url()))errors.push(r.url())
      if(/opening-.*\.mp4$/.test(r.url()))requests.push(r.url().split('/').pop())
    })
    if(fallback)await p.route('**/opening-4k-*.mp4',route=>route.fulfill({
      status:200,contentType:'video/mp4',body:'unsupported video data'
    }))
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await p.waitForFunction(()=>{
      const v=document.getElementById('footage')
      return !v.paused&&v.readyState>=2&&v.currentTime>.44
    })
    const video=p.locator('#footage')
    const size=await video.evaluate(v=>[v.videoWidth,v.videoHeight])
    assert.deepEqual(size,fallback?[1920,1080]:[3840,2160])
    assert.equal(requests.length,fallback?2:1)
    assert.match(requests[0],/^opening-4k-[0-9a-f]{12}\.mp4$/)
    if(fallback)assert.match(requests[1],/^opening-hd-[0-9a-f]{12}\.mp4$/)
    const checkOpening=async()=>{
      for(const selector of ['.brand','#lang','#skip','.hero-copy .full-title',mobile?'.menu':'#nav']){
        assert(await p.locator(selector).isVisible(),selector)
      }
      const skip=await p.locator('#skip').boundingBox(),title=await p.locator('.full-title').boundingBox()
      assert(title.x+title.width<skip.x && skip.x+skip.width<=width && skip.y+skip.height<=height)
      assert.equal(await p.locator('a[href*=".pdf"],.rs-pdf,.paperlink').count(),0)
    }
    await checkOpening()
    await p.screenshot({path:qa+'/'+width+'-opening.jpg',quality:96,scale:'css'})
    assert.deepEqual(await video.evaluate(async v=>{
      const img=new Image()
      img.src=v.poster
      await img.decode()
      return [img.width,img.height]
    }),[3840,2160])
    await p.waitForSelector('#studio:not(.opening):not(.comparing) #layers')
    const freeze=await video.evaluate(v=>v.currentTime)
    assert(Math.abs(freeze-66/29.97)<1/29.97,'wrong handoff frame')
    if(!fallback){
      await p.waitForTimeout(850)
      await p.screenshot({path:qa+'/'+width+'-studio.jpg',quality:95,scale:'css'})
      await p.click('#lang')
      await p.click('#replay')
      await p.waitForSelector('.studio.opening #skip')
      await checkOpening()
      if(mobile){
        await p.click('.menu')
        await p.waitForSelector('#nav.open')
        await p.click('.menu')
      }
      await p.click('#skip')
      await p.waitForSelector('#studio:not(.opening) #layers')
    }
    assert.deepEqual(errors,[])
    console.log(width+'x'+height,size.join('x'),'handoff',freeze,'OK',requests)
    await p.close()
  }
}finally{
  await browser.close()
  if(server)await server.close()
}
