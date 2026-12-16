// Optional local integration test. The original, unedited videos stay outside Git.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const url='https://fairwaylab.test/FairwayLab/'
const extended=process.argv.includes('--extended')
const tapeMeasure=extended||process.argv.includes('--reference')
// Original 1280 x 720 frame coordinates. Include the black strip in the measured
// 30 x 15 cm rectangle. Use the tee hole and aim along the mat to the right.
const clips=[
  {name:'IMG_9713.mov',start:2.18,end:2.50,points:[[463,264],[805,277],[806,443],[457,429],[634,357],[790,363]]},
  {name:'IMG_9714.mov',start:1.52,end:1.85,points:[[470,254],[812,261],[813,428],[465,419],[644,343],[800,347]]}
]

async function check(browser,{name,start,end,points}){
  const page=await browser.newPage({serviceWorkers:'block'})
  try{
    await page.route('**/*',route=>{
      const request=route.request().url()
      if(!request.startsWith(url))return route.abort()
      return route.fulfill({path:path.resolve(root,request.slice(url.length)||'index.html')})
    })
    await page.goto(url)
    // Keep only timestamps and detected points, never a second copy of the pixels.
    await page.evaluate(async()=>{
      const {Lab}=await import('./src/lab.js')
      const process=Lab.prototype.process
      window.observations=[]
      Lab.prototype.process=function(...args){
        const row=process.apply(this,args)
        if(row.timed&&args[3])window.observations.push({point:row.point,t:row.t})
        return row
      }
    })
    const click=id=>page.locator('#'+id).click()
    await page.setInputFiles('#file',path.join(root,'videos',name))
    await page.waitForFunction(()=>document.querySelector('#source').textContent==='Video'&&document.querySelector('video').paused)
    assert.deepEqual(await page.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight]),[1280,720])
    await click('trackingOptions')
    await click('turfPreset')
    await click('configForm button[type=submit]')
    await click('calibrate')
    if(tapeMeasure){
      // The short turf's upper edge is the only known 30 cm reference.
      // No measuring tape is present in these original recordings.
      await page.selectOption('#calMethod','tape')
      await page.fill('#refLength',extended?'80':'30')
    }else{
      await page.fill('#matW','30')
      await page.fill('#matH','15')
    }
    await page.check('#safe')
    await click('calForm button[type=submit]')
    await page.locator('#step').waitFor()
    // Extrapolate the same scale along the 30 cm edge to exercise tracking
    // over the floor. This is a sensitivity test, not a second known distance.
    const ends=(extended?[-25/30,55/30]:[0,1]).map(f=>points[0].map((x,i)=>x+f*(points[1][i]-x)))
    for(const [x,y] of tapeMeasure?[...ends,points[4],points[5]]:points){
      const box=await page.locator('#ink').boundingBox()
      await page.mouse.click(box.x+x*box.width/1280,box.y+y*box.height/720)
    }
    await click('commit')
    assert.equal(await page.locator('#calStatus').innerText(),tapeMeasure?'Tape Measure':'Calibrated')
    await page.selectOption('#rate','.0625')
    await page.selectOption('#slow','1')
    await page.locator('#position').evaluate((slider,start)=>{
      slider.value=start/document.querySelector('video').duration
      slider.dispatchEvent(new Event('input'))
    },start)
    await page.waitForFunction(start=>{
      const video=document.querySelector('video')
      return !video.seeking&&Math.abs(video.currentTime-start)<.01
    },start)
    await click('play')
    await page.waitForFunction(end=>document.querySelector('video').currentTime>end,end)
    await click('play')
    const results=await page.evaluate(()=>JSON.parse(localStorage.getItem('fairwaylab.v1.shots')||'[]'))
    console.log(name,await page.locator('#eventData').innerText(),await page.locator('#drops').innerText())
    assert.equal(results.length,1,'Expected one forward passage through the hole')
    const [shot]=results
    assert.equal(shot.source,'file')
    assert.equal(shot.face,null,'Only one marker is present')
    assert.ok(shot.ms>0&&Number.isFinite(shot.path))
    if(shot.limited)assert.match(await page.locator('#eventData').innerText(),/Limited tracking data/)
    const report=await page.evaluate(async()=>{
      const {Swing}=await import('./src/swing.js')
      const rows=window.observations
      if(rows.some((p,i)=>i&&(p.t-rows[i-1].t>5||p.t<=rows[i-1].t)))
        return 'Frame gaps detected, skipping the rate comparison'
      // Run every possible sampling phase. This isolates timing from exposure and motion blur.
      return [1,2,4,8].map(stride=>{
        let accepted=0
        for(let phase=0;phase<stride;phase++){
          const swing=new Swing()
          for(let i=phase;i<rows.length;i+=stride){
            const {point,t}=rows[i]
            if(swing.update(point,t)?.valid){accepted++;break}
          }
        }
        return {fps:240/stride,accepted,phases:stride}
      })
    })
    console.log(name,report)
  }finally{await page.close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    for(const clip of clips)await check(browser,clip)
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
