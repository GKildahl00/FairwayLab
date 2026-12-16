import {Vision} from './vision.js'
import {track} from './tracker.js'
import {Swing,PreviewPass} from './swing.js'
import {Metrics} from './camera.js'

export class Lab{
  vision=new Vision()
  swing=new Swing()
  preview=new PreviewPass()
  metrics=new Metrics()
  buffer=[]
  trail=[]
  saved=[]
  resetPass(){
    this.preview.reset()
    this.burst=null;this.brief=null
  }
  reset(){
    this.vision.reset();this.swing.reset();this.metrics=new Metrics()
    this.resetPass()
    this.buffer=[];this.trail=[];this.saved=[];this.last=null;this.remaining=0
  }
  process(frame,stamp,options,cal,t,start,timed=true,preview=false){
    if(this.last && (t<=this.last.t||t-this.last.t>500))this.reset()
    const blobs=this.vision.detect(frame,options,cal)
    const point=track(blobs,cal,options,t)
    if(point)this.trail.push({t,...point.p})
    this.trail=this.trail.filter(p=>t-p.t<320)
    const previousState=this.swing.state
    const event=cal&&timed?this.swing.update(point,t,options.zone/100):null
    if(cal?.mode==='tape'&&this.swing.state==='Marker Cut Off'&&previousState!==this.swing.state)
      this.brief={edge:true,t}
    const pass=!!(cal&&!timed&&preview&&this.preview.update(point,t,options.zone/100))
    // A very fast pass can disappear before the state machine sees a crossing.
    // Report sparse sightings separately. Do not invent a crossing or save a shot.
    if(cal&&(timed||preview)&&t>=this.swing.until&&t>=this.preview.until){
      if(this.brief&&t-this.brief.t>6000)this.brief=null
      if(this.burst&&t-this.burst.last>90){
        if(!this.brief?.edge&&this.burst.near&&this.burst.count<4)this.brief={count:this.burst.count,t}
        this.burst=null
      }
      if(point){
        this.burst??={count:0,near:false}
        this.burst.count++
        this.burst.last=t
        if(Math.hypot(point.x,point.y)<options.zone/100)this.burst.near=true
      }
    }
    if(event)this.resetPass()
    if(pass){this.brief=null;this.burst=null}
    const item={frame,blobs,point,t,media:stamp.media,presented:stamp.frames,dropped:stamp.dropped,
      callbackTime:stamp.now,captureTime:stamp.capture,timed,
      trail:this.trail.slice(),state:preview?(pass?'Pass Detected':'Pass Detection Only'):this.swing.state,event,pass}
    this.last=item
    // Keep RGBA buffers bounded even for tall portrait streams.
    const limit=Math.max(8,Math.min(96,Math.floor(20*1024*1024/frame.data.byteLength)))
    this.buffer.push(item)
    while(this.buffer.length>limit)this.buffer.shift()
    if(event||pass){this.saved=this.buffer.slice();this.remaining=4}
    else if(this.remaining){this.saved.push(item);this.remaining--}
    item.cost=performance.now()-start
    this.metrics.add({...stamp,cost:item.cost})
    return item
  }
}
