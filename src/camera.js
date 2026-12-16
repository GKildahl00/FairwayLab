export function diagnostics(video){
  const track=video.srcObject?.getVideoTracks()[0]
  const settings=track?.getSettings?.()||{},caps=track?.getCapabilities?.()||{}
  return {width:video.videoWidth,height:video.videoHeight,fps:settings.frameRate,
    max:caps.frameRate?.max,facing:settings.facingMode,exposure:settings.exposureTime,
    timing:video.requestVideoFrameCallback?'mediaTime':'currentTime (approx.)'}
}
export async function getCamera({resolution,fps}){
  if(!navigator.mediaDevices?.getUserMedia) throw Error('Camera access requires HTTPS or localhost. Open FairwayLab in Safari or Chrome.')
  const base={facingMode:{ideal:'environment'},width:{ideal:resolution},height:{ideal:resolution*9/16}}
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
export function observe(video,consume,onStall){
  const track=video.srcObject?.getVideoTracks()[0]
  let active=true,nativeId,raf,watchdog,lastMedia=-Infinity,lastCapture
  let stopReader,lastDirect,readerStart,readerTried=false
  let lastFrame=performance.now(),lastProgress=lastFrame,clock=video.currentTime
  let presented=0,lastSample=-Infinity,lastFallbackClock,resumeAttempted=false
  const ready=()=>video.readyState>=2&&!video.seeking&&!video.paused&&!track?.muted
  const quality=()=>video.getVideoPlaybackQuality?.()
  function direct(frame){
    const now=performance.now(),media=frame.timestamp/1000
    if(!active||!ready()||!Number.isFinite(frame.timestamp))return
    // A rotated or cropped stream cannot share the preview's calibration.
    const aspect=frame.displayWidth/frame.displayHeight
    if(!(Math.abs(aspect*video.videoHeight/video.videoWidth-1)<.01))return
    const previous=lastDirect
    lastDirect=media
    if(previous==null||media<=previous)return
    lastFrame=now
    consume({media,now,timing:'VideoFrame',approximate:false},frame)
  }
  function frame(now,meta){
    if(!active)return
    nativeId=video.requestVideoFrameCallback(frame)
    if(!ready())return
    if(meta.presentedFrames>presented){
      presented=meta.presentedFrames
      lastProgress=now
    }
    const capture=meta.captureTime,prevCapture=lastCapture
    lastCapture=capture
    const fresh=Number.isFinite(meta.mediaTime)&&meta.mediaTime!==lastMedia
    const captured=track&&Number.isFinite(capture)&&capture>prevCapture
    if(!fresh&&!captured)return
    if(stopReader){stopReader();stopReader=null;readerTried=false;lastDirect=null}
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
  if(typeof video.requestVideoFrameCallback==='function')nativeId=video.requestVideoFrameCallback(frame)
  else raf=requestAnimationFrame(fallback)
  if(track)watchdog=setInterval(()=>{
    const now=performance.now()
    if(document.hidden){lastProgress=now;return}
    if(ready()&&video.currentTime!==clock)lastProgress=now
    clock=video.currentTime
    // A mobile browser may pause inline playback during a temporary interruption.
    // Try play() once per interruption, without reacting to intentional stop or page hide.
    if(ready()&&now-lastProgress<250)resumeAttempted=false
    if(video.paused&&!track.muted&&!resumeAttempted){
      resumeAttempted=true
      video.play().catch(()=>{ /* The bounded restart below handles persistent stalls. */ })
    }
    if(now-lastFrame>=450){
      if(ready()&&!readerTried){
        readerTried=true;readerStart=now
        stopReader=readTrack(track,direct)
      }else if(stopReader&&now-readerStart>1200){
        stopReader();stopReader=null
      }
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
