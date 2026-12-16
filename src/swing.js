import {analyse} from './analysis.js'

export class Swing {
  constructor(){this.reset()}
  reset(){
    this.state='Ready';this.points=[];this.impact=null;this.until=-Infinity
  }
  finish(t,zone){
    const event=analyse(this.points,this.impact,zone)
    this.state=event.valid?'Swing Detected':'Rejected'
    this.until=t+1050;this.impact=null;this.points=[]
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
      if(last.x<=0&&p.x>0&&!last.clipped&&!p.clipped&&this.points.some(pt=>pt.x<-.035)){
        const ratio=-last.x/(p.x-last.x)
        const offset=last.y+ratio*(p.y-last.y)
        if(Math.abs(offset)<=zone && (p.x-last.x)*1000/(t-last.t)>.55){
          this.impact=last.t+ratio*(t-last.t)
          this.state='Follow-Through'
        }else this.state='Outside Impact Zone'
      }else if(p.x<0) this.state='Downswing'
    }else if(Math.hypot(p.x,p.y)<zone) this.state='Address'
    this.points.push(p)
    this.points=this.points.filter(q=>t-q.t<=250)
  }
}
