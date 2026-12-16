// Optional regression with the local iPhone screen recording. Screen pixels
// include the OLD overlay. This checks marker selection, never speed accuracy.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const url='https://fairwaylab.test/FairwayLab/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.route(url+'**',route=>route.fulfill({path:path.resolve(root,route.request().url().slice(url.length)||'index.html')}))
    await page.goto(url)
    await page.setInputFiles('#file',path.join(root,'videos','ef8f0e3a-7f6f-4290-a181-2f21990e936c.mp4'))
    await page.waitForFunction(()=>document.querySelector('#source').textContent==='Video'&&document.querySelector('video').paused)
    const runs=await page.evaluate(async()=>{
      const {Lab}=await import('./src/lab.js')
      const {calibrate,trackingWidth}=await import('./src/calibration.js')
      const {sampleTape}=await import('./src/vision.js')
      const {defaults}=await import('./src/storage.js')
      const video=document.querySelector('video')
      if(video.videoWidth!==720||video.videoHeight!==1558)throw Error('Use the original screen recording')
      const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true})
      const w=c.width=270,h=c.height=480
      async function frame(t){
        const done=new Promise(resolve=>video.addEventListener('seeked',resolve,{once:true}))
        video.currentTime=t
        await done
        // The preview stays at the same scroll position for this sequence.
        g.drawImage(video,142,86,436,774,0,0,w,h)
        return g.getImageData(0,0,w,h)
      }
      const at=(x,y)=>({x:(x-142)/436,y:(y-86)/774})
      // Reconstruct the visible lane with the 30 cm short turf edge (~201 px)
      // and the on-screen downward arrow. No saved calibration data is available.
      const spec={mode:'tape',length:.90,format:'720x1280',laneWidth:trackingWidth(defaults),
        points:[at(250,192),at(250,795),at(329,494),at(333,811)]}
      const address=await frame(71.4),p=at(329,473)
      const options={...defaults,...sampleTape(address,p.x,p.y)}
      const base=await frame(79.55)
      const frames=[]
      for(let i=0;i<13;i++)frames.push(await frame(80.71+i/30))
      // Include a warmer, less saturated sample that can also match wood.
      const warmer={...options,color:42,minBrightness:42,saturation:40}
      return [[1,options],[.75,options],[.74,warmer]].map(([exposure,settings])=>{
        const lab=new Lab(),cal=calibrate(spec)
        // Darken only the empty reference, keeping the foreground unchanged.
        cal.background={width:w,height:h,data:base.data.map(v=>v*exposure)}
        const process=(f,t)=>lab.process(f,{media:t,now:t},settings,cal,t,performance.now())
        const addressX=process(address,0).point?.x
        lab.reset()
        const points=[],events=[]
        frames.forEach((f,i)=>{
          const item=process(f,i*1000/30)
          if(item.point&&!item.point.clipped)points.push(Math.round(item.point.x*100))
          if(item.event)events.push({valid:item.event.valid,count:item.event.count,reason:item.event.reason})
        })
        return {exposure,color:settings.color,addressX,points,events}
      })
    })
    for(const run of runs){
      console.log(run)
      assert.ok(Math.abs(run.addressX)<.05,'Expected the marker near the ball, away from the floor patch')
      assert.ok(run.points.some(x=>x< -15)&&run.points.some(x=>x>15))
      assert.equal(run.events.length,1,'Expected one forward crossing in the cropped screen replay')
      assert.ok(run.events[0].valid)
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
