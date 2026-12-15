import {Vision} from './vision.js'
import {track} from './tracker.js'
import {Swing} from './swing.js'
import {Metrics} from './camera.js'

export class Lab{
  vision=new Vision()
  swing=new Swing()
  metrics=new Metrics()
  buffer=[]
  trail=[]
  saved=[]
  reset(){
    this.vision.reset();this.swing.reset();this.metrics=new Metrics()
    this.buffer=[];this.trail=[];this.saved=[];this.last=null;this.remaining=0
  }
  process(frame,stamp,options,cal,t,start,timed=true){
    if(this.last && (t<=this.last.t||t-this.last.t>500))this.reset()
    const blobs=this.vision.detect(frame,options,cal)
    const point=track(blobs,cal,options,t)
    if(point)this.trail.push({t,...point.p})
    this.trail=this.trail.filter(p=>t-p.t<320)
    const event=cal&&timed?this.swing.update(point,t,options.zone/100):null
    const item={frame,blobs,point,t,media:stamp.media,presented:stamp.frames,dropped:stamp.dropped,
      callbackTime:stamp.now,captureTime:stamp.capture,timed,
      trail:this.trail.slice(),state:this.swing.state,event}
    this.last=item
    // Keep RGBA buffers bounded even for tall portrait streams.
    const limit=Math.max(8,Math.min(96,Math.floor(20*1024*1024/frame.data.byteLength)))
    this.buffer.push(item)
    while(this.buffer.length>limit)this.buffer.shift()
    if(event){this.saved=this.buffer.slice();this.remaining=4}
    else if(this.remaining){this.saved.push(item);this.remaining--}
    item.cost=performance.now()-start
    this.metrics.add({...stamp,cost:item.cost})
    return item
  }
}
