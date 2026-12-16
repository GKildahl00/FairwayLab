export function diagnostics(video){
  const track=video.srcObject?.getVideoTracks()[0]
  const settings=track?.getSettings?.()||{},caps=track?.getCapabilities?.()||{}
  return {width:video.videoWidth,height:video.videoHeight,fps:settings.frameRate,
    max:caps.frameRate?.max,facing:settings.facingMode,exposure:settings.exposureTime,
    timing:video.requestVideoFrameCallback?'mediaTime':'currentTime (approx.)'}
}
export const highSpeedMin=235 // allow fractional rates such as 239.76 FPS

export async function getCamera({resolution,fps},highSpeed=false){
  if(!navigator.mediaDevices?.getUserMedia) throw Error('Camera access requires HTTPS or localhost. Open FairwayLab in Safari or Chrome.')
  const base={facingMode:{ideal:'environment'},width:{ideal:resolution},height:{ideal:resolution*9/16}}
  // A separate high-speed request must never silently use the 30 FPS retry.
  // Resolution is a preference so the browser can pick any compatible format.
  if(highSpeed)return navigator.mediaDevices.getUserMedia({video:{...base,
    facingMode:{exact:'environment'},frameRate:{min:highSpeedMin,ideal:240}},audio:false})
  let stream
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{...base,frameRate:{ideal:fps}},audio:false})
  }catch(e){
    if(!['OverconstrainedError','NotFoundError'].includes(e.name))throw e
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
  }
  const track=stream.getVideoTracks()[0]
  await tryFrameRates(track,resolution,fps)
  return stream
}

export async function tryFrameRates(track,resolution,fps){
  const max=track.getCapabilities?.().frameRate?.max
  const goal=Math.min(max||fps,fps)
  if(!track.applyConstraints||!track.getSettings)return
  // The maximum advertised rate may require a format unavailable to the browser.
  // Try intermediate rates without replacing an already faster stream.
  for(const rate of new Set([goal,120,60])){
    if(rate>goal||rate<=30)continue
    for(const width of new Set([resolution,640])){
      if(track.readyState==='ended'||!(track.getSettings().frameRate<rate*.95))return
      try{
        await track.applyConstraints({width:{ideal:width},height:{ideal:width*9/16},frameRate:{min:rate*.95,ideal:rate}})
        if(track.getSettings().frameRate>=rate*.95)return
      }catch{ /* Keep the browser's working combination. */ }
    }
  }
}

// A frozen or missing mediaTime can coexist with a working live track.
// Use the timestamp AND pixels of the same VideoFrame, never pair a timestamp
// from a track reader with a potentially delayed image from the video element.
function readTrack(track,accept){
  let closed=false,clone,worker,reader
  function stop(){
    if(closed)return
    closed=true
    reader?.cancel().catch(()=>{})
    worker?.terminate()
    clone?.stop()
  }
  function receive(frame){
    if(!frame){stop();return}
    try{if(!closed)accept(frame)}catch{stop()}finally{frame.close()}
  }
  async function pump(){
    try{
      while(!closed){
        const {value,done}=await reader.read()
        if(done)break
        receive(value)
      }
    }catch{ /* Unsupported track. Keep the inline preview running. */ }
    finally{stop()}
  }
  try{
    clone=track.clone()
    if(typeof MediaStreamTrackProcessor==='function'){
      reader=new MediaStreamTrackProcessor({track:clone,maxBufferSize:1}).readable.getReader()
      pump()
    }else{
      worker=new Worker(new URL('./frame-worker.js',import.meta.url))
      worker.onmessage=({data})=>{
        receive(data)
        if(!closed)worker.postMessage('next')
      }
      worker.onerror=e=>{e.preventDefault();stop()}
      worker.onmessageerror=stop
      try{worker.postMessage(clone,[clone])}
      catch{worker.postMessage(clone)}
    }
  }catch{stop()}
  return stop
}

// The video element owns playback. These callbacks only drive analysis.
// Some browsers expose rVFC but stop calling it or repeat a single mediaTime.
export function observe(video,consume,onStall,highSpeed=false){
  const track=video.srcObject?.getVideoTracks()[0]
  // The compositor can run at 60 Hz even when the track delivers 240 FPS.
  // For a fast track, prefer the reader while it supplies usable frames.
  const preferDirect=track&&(highSpeed||track.getSettings?.().frameRate>60)
  let active=true,nativeId,raf,watchdog,lastMedia=-Infinity,lastCapture
  let stopReader,lastDirect,readerStart,readerTried=false
  let lastFrame=performance.now(),lastProgress=lastFrame,clock=video.currentTime
  let presented=0,lastSample=-Infinity,lastFallbackClock,resumeAttempted=false
  const ready=()=>video.readyState>=2&&!video.seeking&&!video.paused&&!track?.muted
  const quality=()=>video.getVideoPlaybackQuality?.()
  let total=quality()?.totalVideoFrames,directAt=-Infinity
  function startReader(now){
    readerTried=true;readerStart=now
    stopReader=readTrack(track,direct)
  }
  function direct(frame){
    const now=performance.now(),media=frame.timestamp/1000
    if(!active||!ready()||!Number.isFinite(frame.timestamp))return
    // A rotated or cropped stream cannot share the preview's calibration.
    const aspect=frame.displayWidth/frame.displayHeight
    if(!(Math.abs(aspect*video.videoHeight/video.videoWidth-1)<.01))return
    const previous=lastDirect
    lastDirect=media
    if(previous==null||media<=previous)return
    consume({media,now,timing:'VideoFrame',approximate:false},frame)
    lastFrame=lastProgress=directAt=now
  }
  function frame(now,meta){
    if(!active)return
    nativeId=video.requestVideoFrameCallback(frame)
    if(!ready())return
    if(meta.presentedFrames>presented){
      presented=meta.presentedFrames
      lastProgress=now
    }
    if(preferDirect&&now-directAt<450)return
    const capture=meta.captureTime,prevCapture=lastCapture
    lastCapture=capture
    const fresh=Number.isFinite(meta.mediaTime)&&meta.mediaTime!==lastMedia
    const captured=track&&Number.isFinite(capture)&&capture>prevCapture
    if(!fresh&&!captured)return
    if(stopReader&&!preferDirect){stopReader();stopReader=null;readerTried=false;lastDirect=null}
    lastFrame=lastProgress=now
    if(fresh)lastMedia=meta.mediaTime
    consume({media:fresh?meta.mediaTime*1000:capture,timing:fresh?'mediaTime':'captureTime',
      now,frames:meta.presentedFrames,capture,dropped:quality()?.droppedVideoFrames,approximate:false})
  }
  function fallback(now){
    if(!active)return
    if((nativeId!=null||stopReader)&&now-lastFrame<450){raf=null;return}
    raf=requestAnimationFrame(fallback)
    if(!ready()||now-lastSample<32)return
    const time=video.currentTime
    if(!track&&time===lastFallbackClock)return
    lastSample=now;lastFallbackClock=time
    // Wall time can expire a trail or marker pass. Never use it to calculate speed.
    consume({media:track?now:time*1000,now,dropped:quality()?.droppedVideoFrames,approximate:true})
  }
  if(preferDirect)startReader(performance.now())
  if(typeof video.requestVideoFrameCallback==='function')nativeId=video.requestVideoFrameCallback(frame)
  else raf=requestAnimationFrame(fallback)
  if(track)watchdog=setInterval(()=>{
    const now=performance.now()
    if(document.hidden){lastProgress=now;return}
    // A playback counter can prove progress when currentTime stays at zero.
    // Never use this counter to infer individual frame times.
    const count=quality()?.totalVideoFrames
    if(ready()&&(video.currentTime!==clock||count>total))lastProgress=now
    total=count
    clock=video.currentTime
    // A mobile browser may pause inline playback during a temporary interruption.
    // Try play() once per interruption, without reacting to intentional stop or page hide.
    if(ready()&&now-lastProgress<250)resumeAttempted=false
    if(video.paused&&!track.muted&&!resumeAttempted){
      resumeAttempted=true
      video.play().catch(()=>{ /* The bounded restart below handles persistent stalls. */ })
    }
    if(stopReader&&now-Math.max(readerStart,directAt)>1200){
      stopReader();stopReader=null
    }
    if(now-lastFrame>=450){
      if(ready()&&!readerTried)startReader(now)
      if(raf==null)raf=requestAnimationFrame(fallback)
    }
    if(now-lastProgress>2200){
      lastProgress=now
      onStall?.()
    }
  },250)
  return ()=>{
    active=false;clearInterval(watchdog);stopReader?.()
    if(nativeId!=null)video.cancelVideoFrameCallback?.(nativeId)
    if(raf!=null)cancelAnimationFrame(raf)
  }
}

// Measure completed analysis work against both the frame clock and wall time.
// The negotiated rate alone cannot pass this check. Reset on a clock change,
// interrupted analysis or missing timing. Diagnostics never enter swing analysis.
export class RateCheck{
  constructor(){this.reset()}
  reset(){this.result=null;this.first=null;this.previous=null;this.gaps=[]}
  add({media,now,timing,approximate}){
    if(approximate||!Number.isFinite(media)||!Number.isFinite(now)){
      this.reset();return
    }
    const prev=this.previous
    if(prev&&(timing!==prev.timing||media<prev.media||now<prev.now||now-prev.now>500))this.reset()
    if(this.previous&&media===this.previous.media)return
    if(this.previous)this.gaps.push(media-this.previous.media)
    this.previous={media,now,timing}
    this.first??=this.previous
    const duration=now-this.first.now
    if(duration<3000)return
    const n=this.gaps.length
    const received=n*1000/(media-this.first.media),processed=n*1000/duration
    this.gaps.sort((a,b)=>a-b)
    const p95=this.gaps[Math.ceil(.95*n)-1]
    this.result={received,processed,p95,timing,duration,frames:n+1,
      near240:received>=highSpeedMin&&processed>=highSpeedMin&&p95<=5}
    this.first=this.previous;this.gaps=[]
  }
}

export class Metrics{
  constructor(){this.samples=[];this.missed=null}
  add(sample){
    const prev=this.samples.at(-1)
    if(prev&&sample.media<=prev.media){this.samples=[];this.missed=null}
    if(sample.frames!=null) this.missed=(this.missed||0)+Math.max(0,sample.frames-(prev?.frames??sample.frames)-1)
    this.samples.push(sample)
    if(this.samples.length>60)this.samples.shift()
  }
  read(){
    const a=this.samples,b=a[0],e=a.at(-1),n=a.length-1
    if(!e)return {}
    const mean=k=>a.reduce((s,p)=>s+p[k],0)/a.length
    const interval=n&&!e.approximate?(e.media-b.media)/n:null
    const intervals=a.slice(1).map((sample,i)=>sample.media-a[i].media).sort((x,y)=>x-y)
    const p95=n>=15&&!e.approximate?intervals[Math.ceil(.95*n)-1]:null
    return {interval,p95,actual:interval?1000/interval:null,processing:n?1000*n/(e.now-b.now):null,
      missed:this.missed,dropped:e.dropped,cost:mean('cost'),lag:e.capture!=null?e.now-e.capture+e.cost:null}
  }
}
