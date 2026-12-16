// Safari may expose the track processor only in a dedicated worker.
// The camera preview always owns the original track. Only a clone comes here.
self.onmessage=async({data:track})=>{
  let busy=false
  self.onmessage=()=>{busy=false}
  try{
    const reader=new MediaStreamTrackProcessor({track,maxBufferSize:1}).readable.getReader()
    while(true){
      const {value:frame,done}=await reader.read()
      if(done)break
      // Drop instead of building up old frames on a busy main thread.
      if(busy){frame.close();continue}
      busy=true
      try{self.postMessage(frame,[frame])}catch(e){frame.close();throw e}
    }
  }catch{ /* The preview can continue without timed analysis. */ }
  finally{track.stop();self.postMessage(null)}
}
