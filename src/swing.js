import {analyse} from './analysis.js'

// Missing camera timestamps: report only a geometric pass through the zone.
// Browser time bounds stale observations. It never gives rise to a speed or shot.
export class PreviewPass {
  constructor(){this.reset()}
  reset(){this.path=[];this.until=-Infinity}
  update(p,now,zone){
    if(now<this.until)return false
    this.path=this.path.filter(q=>now-q.t<280)
    if(!p||p.clipped||!Number.isFinite(p.x)||Math.abs(p.y)>zone||p.score<.55)return false
    const last=this.path.at(-1)
    if(last){
      if(now-last.t>95||p.x<last.x-.005||Math.abs(p.y-last.y)>.05)this.path=[]
      else if(p.x<last.x+.005)return false // repeated pixels or stationary marker
    }
    this.path.push(p)
    const first=this.path[0]
    if(this.path.length<3||first.x>-.035||p.x<.035)return false
    if(!this.path.some(q=>Math.hypot(q.x,q.y)<=zone))return false
    if(Math.abs(p.y-first.y)>(p.x-first.x)*.7)return false
    this.path=[]
    this.until=now+1050
    return true
  }
}

export class Swing {
  constructor(){this.reset()}
  reset(){
    this.state='Ready';this.points=[];this.impact=null;this.until=-Infinity
  }
  finish(t,zone){
    const event=analyse(this.points,this.impact,zone)
    this.state=event.valid?'Swing Detected':'Rejected'
    // A false crossing between floor patches must not block the next real pass.
    this.until=t+(event.valid?1050:120);this.impact=null;this.points=[]
    return event
  }
  update(p,t,zone=.075){
    if(t<this.until) return
    if(this.until!==-Infinity) this.reset()
    let last=this.points.at(-1)
    if(this.impact!==null && (t-this.impact>95 || (last&&t-last.t>55))) return this.finish(t,zone)
    if(last && (t-last.t>90 || t<=last.t)){this.reset();last=null}
    if(!p||!Number.isFinite(p.x)) return
    if(this.impact!==null){
      this.points.push(p)
      if(p.x>.05&&this.points.filter(pt=>pt.t>this.impact).length>=2) return this.finish(t,zone)
      return
    }
    if(last&&p.x<last.x-.005){
      this.state='Backswing';this.points=[]
    }else if(last&&p.x>last.x+.0003*(t-last.t)){
      // Edge fragments can jump from one side of the mat to the other.
      // They may support a fit, but must never trigger impact or its cooldown.
      if(last.x<=0&&p.x>0&&this.points.some(pt=>pt.x<-.035)){
        const ratio=-last.x/(p.x-last.x)
        const offset=last.y+ratio*(p.y-last.y)
        const moving=(p.x-last.x)*1000/(t-last.t)>.55
        if(last.clipped||p.clipped){
          if(moving)this.state='Marker Cut Off'
        }else if(moving&&Math.abs(offset)<=zone){
          this.impact=last.t+ratio*(t-last.t)
          this.state='Follow-Through'
        }else if(moving&&p.x-last.x<=.52&&t-last.t<=55){
          this.state='Outside Impact Zone'
          this.points=[p]
          return {valid:false,reason:'Tape passed outside the impact circle',count:2}
        }
      }else if(p.x<0) this.state='Downswing'
    }else if(Math.hypot(p.x,p.y)<zone) this.state='Address'
    this.points.push(p)
    this.points=this.points.filter(q=>t-q.t<=250)
  }
}
