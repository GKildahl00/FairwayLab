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
  const max=track.getCapabilities?.().frameRate?.max
  // Probe lower resolutions if a high reported rate was not negotiated.
  const goal=Math.min(max||fps,fps)
  if(goal>30 && track.applyConstraints && track.getSettings?.().frameRate<goal*.95){
    for(const width of [...new Set([resolution,Math.min(resolution,1280),640])]){
      try{
        await track.applyConstraints({width:{ideal:width},height:{ideal:width*9/16},frameRate:{min:goal*.95,ideal:goal}})
        break
      }catch{ /* Keep the browser's working combination. */ }
    }
  }
  return stream
}

// The video element owns playback. These callbacks only drive analysis.
// Some browsers expose rVFC but stop calling it or repeat a single mediaTime.
export function observe(video,consume,onStall){
  const track=video.srcObject?.getVideoTracks()[0]
  let active=true,nativeId,raf,watchdog,lastMedia=-Infinity
  let lastFrame=performance.now(),lastProgress=lastFrame,clock=video.currentTime
  let presented=0,lastSample=-Infinity,lastFallbackClock,resumeAttempted=false
  const ready=()=>video.readyState>=2&&!video.seeking&&!video.paused&&!track?.muted
  const quality=()=>video.getVideoPlaybackQuality?.()
  function frame(now,meta){
    if(!active)return
    nativeId=video.requestVideoFrameCallback(frame)
    if(!ready())return
    if(meta.presentedFrames>presented){
      presented=meta.presentedFrames
      lastProgress=now
    }
    if(!Number.isFinite(meta.mediaTime)||meta.mediaTime===lastMedia)return
    lastFrame=lastProgress=now
    lastMedia=meta.mediaTime
    consume({media:meta.mediaTime*1000,now,frames:meta.presentedFrames,
      capture:meta.captureTime,dropped:quality()?.droppedVideoFrames,approximate:false})
  }
  function fallback(now){
    if(!active)return
    if(nativeId!=null&&now-lastFrame<450){raf=null;return}
    raf=requestAnimationFrame(fallback)
    if(!ready()||now-lastSample<32)return
    const time=video.currentTime
    if(!track&&time===lastFallbackClock)return
    lastSample=now;lastFallbackClock=time
    // Wall time is suitable for drawing the trail only. Never time a swing with it.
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
    if(raf==null&&now-lastFrame>=450)raf=requestAnimationFrame(fallback)
    if(now-lastProgress>2200){
      lastProgress=now
      onStall?.()
    }
  },250)
  return ()=>{
    active=false;clearInterval(watchdog)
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
