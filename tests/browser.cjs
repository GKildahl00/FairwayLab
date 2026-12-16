// Optional Playwright smoke tests. FAIRWAYLAB_URL points to a running Pages or localhost installation.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const url=process.env.FAIRWAYLAB_URL||'https://fairwaylab.test/FairwayLab/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'da-DK',
      serviceWorkers:process.env.FAIRWAYLAB_URL?'allow':'block'})
    p.setDefaultTimeout(15000)
    const errors=[]
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    if(!process.env.FAIRWAYLAB_URL)await p.route(url+'**',route=>{
      const file=route.request().url().slice(url.length)||'index.html'
      return route.fulfill({path:path.resolve(__dirname,'..',file)})
    })
    const click=selector=>p.locator(selector).click()
    const content=selector=>p.locator(selector).innerText()
    const tap=async(x,y)=>{
      const box=await p.locator('#ink').boundingBox()
      await p.touchscreen.tap(box.x+x*box.width,box.y+y*box.height)
    }
    const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1))
    async function calibrate(){
      await click('#calibrate')
      await click('#calForm button[type=submit]')
      assert.match(await p.locator('#safe').evaluate(input=>input.validationMessage),/swing area/)
      await p.fill('#matW','128');await p.fill('#matH','72')
      await p.check('#safe');await click('#calForm button[type=submit]')
      for(const pt of [[.1,.1],[.9,.1],[.9,.9],[.1,.9],[.5,.5],[.8,.5]])await tap(...pt)
      await click('#commit')
      assert.equal(await content('#calStatus'),'Calibrated')
    }
    await p.goto(url)
    assert.equal(await p.locator('html').getAttribute('lang'),'en')
    assert.equal(await content('[data-tab=history]'),'Shot History')
    assert.equal(await content('#sample'),'Sample Tape')
    assert.equal(await content('.brand'),'FairwayLab')
    assert.equal(await p.title(),'FairwayLab · Camera Lab')
    assert.equal(await p.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),'FairwayLab')
    await fits()
    await click('#demo')
    await p.waitForFunction(()=>document.querySelector('#eventData').textContent.includes('7.2 km/h'))
    assert.equal(await content('#clubValue'),'7.2')
    assert.equal(await content('#clubUnit'),'km/h')
    assert.match(await content('#clubNote'),/Simulated/)
    await click('#expand')
    assert.equal(await p.locator('#clubReadout').evaluate(el=>getComputedStyle(el).position),'fixed')
    await click('#expand')
    await click('#replay')
    assert.ok(!await p.isVisible('#clubReadout'))
    const index=await p.inputValue('#scrub')
    await click('#prev')
    assert.equal(+await p.inputValue('#scrub'),index-1)
    await click('#next')
    const png=p.waitForEvent('download')
    await click('#shotFrame')
    assert.match((await png).suggestedFilename(),/^FairwayLab-demo-[0-9]+[.]png$/)
    await click('#closeReplay')
    console.log('PASS demo / replay / PNG')
    await click('#start')
    await p.waitForFunction(()=>document.querySelector('#actual').textContent!=='–'||document.querySelector('#info').open)
    assert.equal(await p.locator('#info').isVisible(),false,await p.locator('#message').textContent())
    assert.equal(await content('#source'),'Camera')
    assert.ok(!(await content('#eventData')).includes('7.2'))
    assert.equal(await content('#clubValue'),'–')
    assert.match(await content('#clubNote'),/Calibrate/)
    await calibrate()
    await click('#ruler')
    await tap(.25,.5);await tap(.75,.5)
    await click('#commit')
    assert.match(await content('#measurement'),/([78][09]|81)[.][0-9] cm/)
    await click('#trackingOptions')
    await p.selectOption('#tapeMode','black')
    assert.equal(await p.isVisible('#blackLimit'),true)
    assert.equal(await p.isVisible('#color'),false)
    await p.selectOption('#tapeMode','color')
    assert.equal(await p.isVisible('#saturation'),true)
    await p.check('#motion')
    await click('#configForm button[type=submit]')
    await click('#start')
    assert.ok(await p.evaluate(()=>!document.querySelector('video').srcObject))
    await click('#start')
    await p.waitForFunction(()=>document.querySelector('#source').textContent==='Camera')
    await click('#calibrate');await p.check('#safe');await click('#restore')
    assert.equal(await content('#calStatus'),'Restored')
    await click('#start')
    console.log('PASS getUserMedia fake device / set up, restore, stop')
    await click('[data-tab=range]')
    await click('#manualFields button')
    assert.match(await content('#results'),/120.0 km\/h/)
    const labels=await p.locator('#results').textContent()
    for(const term of ['Carry','Total','Side','Apex Height','Club Speed','Club Path','Face Angle',
      'Face to Path','Ball Speed','Smash Factor','Spin Rate','Launch Angle','Launch Direction',
      'Spin Axis','Landing Angle','Hang Time','Attack Angle','Dynamic Loft','Spin Loft']){
      assert.ok(labels.includes(term),term)
    }
    const carry=await content('#results .data:first-child div:first-child strong')
    assert.match(carry,/ m$/)
    for(const view of ['side','top','back'])await click('[data-view='+view+']')
    await click('#settings')
    await p.selectOption('#unit','mph')
    await click('#configForm button[type=submit]')
    assert.match(await content('#results'),/mph/)
    assert.equal(await content('#results .data:first-child div:first-child strong'),carry)
    await click('[data-tab=history]')
    assert.equal(await p.locator('#rows > details').count(),0)
    await p.selectOption('#filter','manual')
    assert.equal(await p.locator('#rows > details').count(),1)
    await fits()
    await p.setViewportSize({width:844,height:390});await fits()
    await p.reload();await click('[data-tab=history]');await p.selectOption('#filter','manual')
    assert.equal(await p.locator('#rows > details').count(),1)
    await p.setViewportSize({width:390,height:844});await click('[data-tab=camera]')
    console.log('PASS simulation / views / history isolation / persistence / mobile widths')
    // Locally generated test video. Avoid relying on file assets or physical hardware.
    const file=await p.evaluate(async()=>{
      const c=document.createElement('canvas');c.width=640;c.height=360
      const g=c.getContext('2d'),stream=c.captureStream(30)
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'})
      const chunks=[]
      recorder.ondataavailable=e=>chunks.push(e.data)
      const done=new Promise(resolve=>recorder.onstop=resolve)
      recorder.start()
      const start=performance.now()
      while(performance.now()-start<1800){
        const t=performance.now()-start
        g.fillStyle='#153e22';g.fillRect(0,0,640,360)
        g.fillStyle='#dfcfb3';g.fillRect(Math.min(560,Math.max(80,t*.4-40))-10,170,20,20)
        // Paint on display ticks so a competing timer cannot alias with captureStream.
        await new Promise(requestAnimationFrame)
      }
      recorder.stop();await done;stream.getTracks()[0].stop()
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))
    })
    await p.setInputFiles('#file',{name:'passage.webm',mimeType:'video/webm',buffer:Buffer.from(file)})
    await p.waitForFunction(()=>document.querySelector('#source').textContent==='Video'&&document.querySelector('video').paused)
    await p.waitForTimeout(200)
    await calibrate()
    await click('#sample');await tap(.125,.5)
    assert.match(await content('#colorName'),/[2345][0-9]°/)
    await p.selectOption('#rate','.5')
    await click('#play')
    await p.waitForFunction(()=>document.querySelector('video').ended)
    assert.equal(await content('#eventSource'),'No Data')
    assert.match(await content('#clubNote'),/Video Timing/)
    assert.equal(await content('#clubValue'),'–')
    await p.selectOption('#slow','1')
    await click('#play')
    await p.waitForFunction(()=>document.querySelector('#eventSource').textContent.includes('Video'))
    assert.match(await content('#eventSource'),/Estimated/,await content('#eventData'))
    const videoSpeed=await content('#clubValue')
    assert.ok(+videoSpeed>0)
    assert.equal(await content('#clubUnit'),'mph')
    assert.match(await content('#eventData'),new RegExp(videoSpeed+' mph'))
    await click('[data-tab=history]');await p.selectOption('#filter','file')
    assert.equal(await p.locator('#rows > details').count(),1)
    console.log('PASS local video / sampling / pixel-to-shot pipeline')
    await click('[data-tab=camera]');await click('#start')
    assert.equal(await content('#clubValue'),videoSpeed)
    assert.match(await content('#clubNote'),/Last video estimate/)
    await p.evaluate(()=>{
      // Exercise camera callbacks while the lab tab is hidden behind the range.
      navigator.mediaDevices.getUserMedia=async()=>{
        const c=document.createElement('canvas');c.width=640;c.height=360
        const g=c.getContext('2d'),stream=c.captureStream(30)
        function paint(){
          if(!stream.active)return
          const x=Math.min(560,Math.max(80,(performance.now()-(window.swingStart??Infinity))*.4+80))
          g.fillStyle='#153e22';g.fillRect(0,0,640,360)
          g.fillStyle='#212020';g.fillRect(x-10,170,20,20)
          requestAnimationFrame(paint)
        }
        paint()
        return stream
      }
    })
    await click('#start')
    await p.waitForFunction(()=>document.querySelector('#source').textContent==='Camera')
    await calibrate()
    await click('#sample');await tap(.125,.5)
    assert.equal(await content('#colorName'),'Black')
    await click('[data-tab=range]');await click('[data-mode=camera]')
    for(let n=1;n<=2;n++){
      await p.evaluate(()=>{window.swingStart=performance.now()})
      try{
        await p.waitForFunction(n=>JSON.parse(localStorage.getItem('fairwaylab.v1.shots')).filter(r=>r.source==='camera').length>=n,n)
      }catch(error){
        const diagnostics=await p.evaluate(()=>Object.fromEntries(
          ['eventSource','eventData','phase','timing','actual','interval','drops','cost','notice']
            .map(id=>[id,document.getElementById(id).textContent])))
        console.error('Camera swing',n,diagnostics)
        throw error
      }
      assert.match(await content('#results'),/Carry/)
      await p.waitForTimeout(1700)
    }
    await click('#liveStop')
    await click('[data-tab=camera]')
    assert.ok(+await content('#clubValue')>0)
    assert.match(await content('#clubNote'),/Last camera estimate/)
    await click('[data-tab=history]');await p.selectOption('#filter','camera')
    assert.equal(await p.locator('#rows > details').count(),2)
    console.log('PASS two automatic camera swings with synthetic source on Driving Range')
    if(process.env.FAIRWAYLAB_URL){
      await p.evaluate(()=>navigator.serviceWorker.ready)
      await p.context().setOffline(true);await p.reload()
      await click('#demo');await p.waitForSelector('#eventData .data')
      console.log('PASS real offline reload')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

