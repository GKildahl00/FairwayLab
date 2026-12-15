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
  if(track.applyConstraints && track.getSettings?.().frameRate<goal*.95){
    for(const width of [...new Set([resolution,Math.min(resolution,1280),640])]){
      try{
        await track.applyConstraints({width:{ideal:width},height:{ideal:width*9/16},frameRate:{min:goal*.95,ideal:goal}})
        break
      }catch{ /* Keep the browser's working combination. */ }
    }
  }
  return stream
}

export function observe(video,consume){
  let id,last=-Infinity,active=true
  const native=!!video.requestVideoFrameCallback
  function loop(now,meta){
    if(!active)return
    id=native?video.requestVideoFrameCallback(loop):requestAnimationFrame(loop)
    if(video.readyState<2||video.seeking||(!native&&video.paused)) return
    const media=(meta?.mediaTime??video.currentTime)*1000
    if(media===last) return
    last=media
    consume({media,now,frames:meta?.presentedFrames,capture:meta?.captureTime,
      dropped:video.getVideoPlaybackQuality?.().droppedVideoFrames})
  }
  id=native?video.requestVideoFrameCallback(loop):requestAnimationFrame(loop)
  return ()=>{active=false;native?video.cancelVideoFrameCallback(id):cancelAnimationFrame(id)}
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
    const interval=n?(e.media-b.media)/n:null
    const intervals=a.slice(1).map((sample,i)=>sample.media-a[i].media).sort((x,y)=>x-y)
    const p95=n>=15?intervals[Math.ceil(.95*n)-1]:null
    return {interval,p95,actual:interval?1000/interval:null,processing:n?1000*n/(e.now-b.now):null,
      missed:this.missed,dropped:e.dropped,cost:mean('cost'),lag:e.capture!=null?e.now-e.capture+e.cost:null}
  }
}
