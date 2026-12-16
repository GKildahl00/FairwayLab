// Regression tests for a live camera whose browser callbacks stop or repeat timestamps.
// Run with Playwright and Chrome. No video files, physical camera or public host required.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const url='https://fairwaylab.test/FairwayLab/'

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
    page.setDefaultTimeout(8500)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route(url+'**',route=>{
      const file=route.request().url().slice(url.length)||'index.html'
      return route.fulfill({path:path.resolve(__dirname,'..',file)})
    })
    await page.goto(url)
    await page.evaluate(()=>{
      const v=document.getElementById('video')
      const request=v.requestVideoFrameCallback.bind(v)
      window.directReader=window.MediaStreamTrackProcessor
      window.MediaStreamTrackProcessor=undefined
      window.Worker=undefined
      window.mode='normal';window.requests=[];window.streams=[]
      v.requestVideoFrameCallback=fn=>{
        if(window.mode==='missing')return 123456
        return request((now,metadata)=>{
          if(window.mode==='constant'||window.mode==='capture'){
            metadata.mediaTime=1
            metadata.captureTime=window.mode==='capture'?now:undefined
          }
          fn(now,metadata)
        })
      }
      navigator.mediaDevices.getUserMedia=async constraints=>{
        window.requests.push(constraints.video.frameRate.ideal)
        const c=document.createElement('canvas')
        c.width=640;c.height=360
        const g=c.getContext('2d'),stream=c.captureStream(30)
        window.streams.push(stream)
        const timer=setInterval(()=>{
          if(!stream.active){clearInterval(timer);return}
          g.fillStyle=window.testFrameColor||'#b12424';g.fillRect(0,0,640,360)
        },33)
        return stream
      }
    })
    const click=id=>page.locator('#'+id).click()
    const timing=label=>page.waitForFunction(text=>document.getElementById('timing').textContent===text,label)
    const paint=color=>page.evaluate(value=>{window.testFrameColor=value},color)
    // Sample the composited UI. Reading just the camera source would miss a frozen canvas on top.
    async function visible(channel){
      for(let i=0;i<8;i++){
        const png=await page.locator('#frame').screenshot()
        const rgb=await page.evaluate(async data=>{
          const img=new Image()
          img.src='data:image/png;base64,'+data
          await img.decode()
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.drawImage(img,0,0,80,40)
          return Array.from(ctx.getImageData(40,20,1,1).data)
        },png.toString('base64'))
        if(rgb[channel]>140&&rgb[channel]>Math.max(...rgb.slice(0,3).filter((_,j)=>channel!==j)))return
        await page.waitForTimeout(100)
      }
      assert.fail('The visible frame did not switch to RGB channel '+channel)
    }

    await click('start')
    await page.waitForFunction(()=>document.querySelector('#actual').textContent!=='–')
    await visible(0)
    await page.evaluate(()=>{window.mode='constant'})
    await timing('Approximate')
    await paint('#1544cc');await visible(2)
    assert.equal(await page.textContent('#actual'),'–')
    assert.match(await page.textContent('#phase'),/Preview Only/)
    await page.evaluate(()=>{window.mode='capture'})
    await timing('captureTime')
    await page.waitForFunction(()=>parseFloat(document.querySelector('#actual').textContent)>0)
    await page.evaluate(()=>{window.mode='normal'})
    await timing('mediaTime')
    console.log('PASS repeated frame times, native live view and return to precise timing')

    await click('sample')
    await paint('#c01a1a');await page.waitForTimeout(250);await visible(2)
    await click('cancel');await visible(0)
    await click('calibrate')
    await page.locator('#setup [data-dismiss]').click()
    await paint('#1544cc');await visible(2)
    await page.waitForFunction(()=>!document.querySelector('#replay').disabled)
    await click('replay')
    assert.equal(await page.isVisible('#feed'),true)
    await click('closeReplay')
    await paint('#c01a1a');await visible(0)
    await page.evaluate(()=>document.querySelector('video').pause())
    await page.waitForFunction(()=>!document.querySelector('video').paused)
    await paint('#1544cc');await visible(2)
    console.log('PASS intentional freeze, cancel, replay and unexpected camera pause')

    await click('start')
    await page.evaluate(()=>{window.mode='missing'})
    await click('start')
    await timing('Approximate')
    await paint('#c01a1a');await visible(0)
    await paint('#1544cc');await visible(2)
    await page.waitForFunction(()=>!document.querySelector('#replay').disabled)
    assert.equal(await page.textContent('#actual'),'–')
    assert.equal(await page.evaluate(()=>window.requests.length),2)
    console.log('PASS missing callbacks keep preview and tape analysis available')

    // Simulate a completely stalled camera clock with no callback or progress.
    await page.evaluate(()=>{
      Object.defineProperty(document.getElementById('video'),'currentTime',{configurable:true,get:()=>0})
    })
    await page.waitForFunction(()=>window.requests.length===3)
    assert.equal(await page.evaluate(()=>window.requests.at(-1)),30)
    await page.waitForFunction(()=>document.querySelector('#info').open)
    assert.match(await page.textContent('#message'),/Safari/)
    assert.equal(await page.evaluate(()=>window.requests.length),3)
    assert.ok(await page.evaluate(()=>window.streams.every(s=>!s.active)))
    console.log('PASS one automatic retry at 30 FPS, Safari guidance and track cleanup')
    await page.locator('#info [data-dismiss]').click()
    await page.evaluate(()=>{
      delete document.getElementById('video').currentTime
      window.MediaStreamTrackProcessor=window.directReader
      const clone=MediaStreamTrack.prototype.clone
      MediaStreamTrack.prototype.clone=function(){
        return window.analysisTrack=clone.call(this)
      }
    })
    await click('start')
    await timing('VideoFrame')
    await page.waitForFunction(()=>parseFloat(document.querySelector('#actual').textContent)>0)
    await paint('#1544cc');await visible(2)
    await click('start')
    assert.ok(await page.evaluate(()=>window.analysisTrack.readyState==='ended'&&window.streams.every(s=>!s.active)))
    assert.deepEqual(errors,[])
    console.log('PASS captureTime, direct VideoFrame timestamps without callbacks and reader cleanup')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
