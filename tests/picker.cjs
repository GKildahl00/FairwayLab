// Real touchscreen gestures on the same frozen canvas used by Camera Lab.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const url='https://fairwaylab.test/FairwayLab/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
    page.setDefaultTimeout(11000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route(url+'**',route=>route.fulfill({path:path.resolve(__dirname,'..',route.request().url().slice(url.length)||'index.html')}))
    await page.goto(url)
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{
        const c=document.createElement('canvas');c.width=640;c.height=360
        const g=c.getContext('2d'),stream=c.captureStream(30)
        const timer=setInterval(()=>{
          if(!stream.active){clearInterval(timer);return}
          g.fillStyle='#13513a';g.fillRect(0,0,640,360)
          g.fillStyle='#dbb536';g.fillRect(305,170,30,20)
          g.strokeStyle='#779882';g.strokeRect(78,54,484,252)
        },33)
        return stream
      }
    })
    const cdp=await page.context().newCDPSession(page)
    const click=id=>page.locator('#'+id).click()
    const visible=id=>page.isVisible('#'+id)
    const touch=async(type,x,y)=>{
      const box=await page.locator('#ink').boundingBox()
      const touchPoints=x==null?[]:[{x:box.x+x*box.width,y:box.y+y*box.height,id:1}]
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    }
    await click('trackingOptions');await click('turfPreset');await click('configForm button[type=submit]')
    await click('start')
    await page.waitForFunction(()=>document.querySelector('#source').textContent==='Camera'&&
      document.querySelector('video').readyState>=2&&Number.parseFloat(document.querySelector('#actual').textContent)>0)
    await click('calibrate')
    if(!await visible('setup'))throw Error(await page.textContent('#notice')+' '+errors.join(' '))
    await page.fill('#matW','30');await page.fill('#matH','15');await page.check('#safe')
    await click('calForm button[type=submit]')
    await page.locator('#step').waitFor()
    await touch('touchStart',.05,.08)
    assert.ok(await visible('loupe'))
    await touch('touchCancel')
    assert.ok(!await visible('loupe'))
    assert.match(await page.textContent('#step'),/1 \/ 6/)
    const points=[[.12,.15],[.88,.15],[.88,.85],[.12,.85],[.5,.5],[.18,.5]]
    for(const [x,y] of points){
      await touch('touchStart',x+.04,y-.03)
      await touch('touchMove',x,y)
      assert.ok(await visible('loupe'))
      const area=await page.locator('#stage').boundingBox(),lens=await page.locator('#loupe').boundingBox()
      assert.ok(lens.x>=area.x&&lens.x+lens.width<=area.x+area.width+1)
      assert.ok(lens.y>=area.y&&lens.y+lens.height<=area.y+area.height+1)
      if(process.env.PICKER_SCREEN&&x>.85&&y<.2)await page.screenshot({path:process.env.PICKER_SCREEN})
      await touch('touchEnd')
      assert.ok(!await visible('loupe'))
    }
    assert.ok(await page.isEnabled('#commit'))
    for(const [x,y] of points){
      await touch('touchStart',x,y)
      await touch('touchMove',x+.02,y+.02)
      await touch('touchEnd')
    }
    await click('commit')
    assert.equal(await page.textContent('#calStatus'),'Calibrated')
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fairwaylab.v1.cal')))
    assert.equal(saved.points.length,6)
    saved.points.forEach(({x,y},i)=>{
      assert.ok(Math.abs(x-points[i][0]-.02)<.012&&Math.abs(y-points[i][1]-.02)<.012)
    })
    await page.waitForFunction(()=>document.querySelector('#samplingTitle').textContent.includes('cm on mat'))
    await click('ruler')
    for(const x of [.25,.75]){
      await touch('touchStart',x,.5)
      await touch('touchEnd')
    }
    await touch('touchStart',.75,.5)
    await touch('touchMove',.8,.5)
    await touch('touchEnd')
    assert.match(await page.textContent('#step'),/21[.][0-9] cm|22[.][0-9] cm/)
    await click('cancel')
    await click('sample')
    await touch('touchStart',.95,.95)
    assert.ok(await visible('loupe'))
    await touch('touchCancel')
    await click('cancel')
    await click('start')
    console.log('PASS loupe, cancelled touch, drag six points, save, target direction, sampling hint and ruler')

    // Reproduce the portrait setup, with no frame clock or direct track reader.
    await page.evaluate(()=>{
      document.querySelector('#video').requestVideoFrameCallback=undefined
      window.MediaStreamTrackProcessor=undefined
      window.Worker=undefined
      navigator.mediaDevices.getUserMedia=async()=>{
        const c=document.createElement('canvas');c.width=360;c.height=640
        const g=c.getContext('2d'),stream=c.captureStream(30)
        const timer=setInterval(()=>{
          if(!stream.active){clearInterval(timer);return}
          g.fillStyle='#13513a';g.fillRect(0,0,360,640)
          const pos=Math.floor((performance.now()-(window.beginPass??Infinity))/40)
          if(pos>=0&&pos<=6){
            g.fillStyle='#dbb536';g.fillRect(182,267+18*pos,14,10)
          }
        },33)
        return stream
      }
    })
    await click('start')
    await page.waitForFunction(()=>document.querySelector('#timing').textContent==='Approximate')
    await click('calibrate')
    await page.check('#safe')
    await click('calForm button[type=submit]')
    await page.locator('#step').waitFor()
    for(const [x,y] of [[.42,.38],[.63,.38],[.63,.62],[.42,.62],[.525,.5],[.525,.8]]){
      await touch('touchStart',x,y)
      await touch('touchEnd')
    }
    assert.ok(await visible('sizeCheck'))
    assert.ok(await page.isDisabled('#commit'))
    assert.match(await page.textContent('#swapSize'),/15 × 30 cm/)
    if(process.env.PORTRAIT_SCREEN)await page.screenshot({path:process.env.PORTRAIT_SCREEN})
    await click('swapSize')
    await click('commit')
    assert.equal(await page.textContent('#calStatus'),'Calibrated')
    assert.match(await page.textContent('#phase'),/Pass Detection Only/)
    const portrait=await page.evaluate(()=>JSON.parse(localStorage.getItem('fairwaylab.v1.cal')))
    assert.equal(portrait.width,.15);assert.equal(portrait.height,.3)
    await page.evaluate(()=>{window.beginPass=performance.now()})
    await page.waitForFunction(()=>document.querySelector('#eventSource').textContent==='Pass Detected')
    assert.equal(await page.textContent('#actual'),'–')
    assert.match(await page.textContent('#eventData'),/no speed or shot/)
    assert.equal(await page.textContent('#clubValue'),'–')
    assert.match(await page.textContent('#clubNote'),/without frame timing/)
    assert.equal(await page.evaluate(()=>localStorage.getItem('fairwaylab.v1.shots')),null)
    await click('replay')
    assert.match(await page.textContent('#frameInfo'),/Pass Detected/)
    await click('closeReplay')
    console.log('PASS portrait dimensions, untimed pass, replay and no shot recorded')
    await click('calibrate')
    await page.selectOption('#calMethod','tape')
    assert.ok(!await visible('matW')&&!await visible('restore'))
    assert.equal(await page.textContent('#mark'),'Mark 4 Points')
    await page.fill('#refLength','80')
    await page.check('#safe');await click('mark')
    await page.locator('#step').waitFor()
    for(const [x,y] of [[.1,.1],[.1,.9],[.525,.5],[.525,.8]]){
      await touch('touchStart',x,y)
      await touch('touchEnd')
    }
    assert.match(await page.textContent('#step'),/80 cm reference/)
    if(process.env.TAPE_SCREEN)await page.screenshot({path:process.env.TAPE_SCREEN})
    await click('commit')
    assert.equal(await page.textContent('#calStatus'),'Tape Measure')
    assert.ok(await visible('setBackground'))
    await click('setBackground')
    assert.match(await page.textContent('#backgroundHelp'),/updated/)
    assert.equal(await page.textContent('#clubValue'),'–')
    if(process.env.SPEED_SCREEN)await page.screenshot({path:process.env.SPEED_SCREEN})
    const ref=await page.evaluate(()=>JSON.parse(localStorage.getItem('fairwaylab.v1.cal')))
    assert.equal(ref.mode,'tape');assert.equal(ref.length,.8)
    assert.ok(Math.abs(ref.laneWidth-.15)<.001) // wide turf preset
    assert.equal(ref.points.length,4)
    assert.ok(!('background' in ref))
    await click('ruler')
    for(const y of [.35,.65]){
      await touch('touchStart',.525,y);await touch('touchEnd')
    }
    const cm=parseFloat(await page.textContent('#step'))
    assert.ok(Math.abs(cm-30)<.6,cm)
    await click('commit')
    await click('calibrate')
    assert.equal(await page.inputValue('#calMethod'),'tape')
    await page.check('#safe');await click('restore')
    assert.equal(await page.textContent('#calStatus'),'Tape Measure')
    await page.evaluate(()=>{window.beginPass=performance.now()})
    await page.waitForFunction(()=>document.querySelector('#phase').textContent.includes('Pass Detected'))
    await click('start')
    assert.deepEqual(errors,[])
    console.log('PASS 80 cm Tape Measure beside a portrait mat, independent 30 cm check, restore and live pass')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
