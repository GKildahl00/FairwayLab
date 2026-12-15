import {distance} from './calibration.js'

// Reject ambiguous candidates instead of joining unrelated objects across impact.
export function track(blobs,cal,options,t){
  if(!blobs.length) return null
  let p=blobs[0], face=null, score=p.score,markers=[p]
  if(options.pair){
    if(blobs.length!==2||!cal||blobs.some(b=>b.clipped)) return null
    const [a,b]=blobs.map(cal.world), spacing=options.spacing/1000
    const error=Math.abs(distance(a,b)/spacing-1)
    if(error>.25) return null
    const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
    face=(angle+360)%180-90
    if(Math.abs(face)>55) return null
    p=cal.image({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
    score=Math.min(...blobs.map(m=>m.score))*(1-error)
    markers=blobs
  }else if(blobs[1]?.area>=p.area*.55) return null
  const xy=cal?.world(p)
  if(xy && !(Math.hypot(xy.x,xy.y)<4)) return null
  return {t,p:{x:p.x,y:p.y},...xy,face,score,markers,clipped:!!p.clipped}
}
