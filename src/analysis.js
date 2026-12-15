// Fit x(t), y(t) over a short window around an observed forward crossing.
export function analyse(points,impact,zone){
  const pts=points.filter(p=>Math.abs(p.t-impact)<=100 && Math.abs(p.x)<.85)
  const fail=reason=>({valid:false,reason,count:pts.length})
  if(pts.length<4||pts.filter(p=>p.t<=impact).length<2||pts.filter(p=>p.t>=impact).length<2)
    return fail('For få punkter på begge sider af bolden')
  pts.sort((a,b)=>Math.abs(a.t-impact)-Math.abs(b.t-impact))
  const near=pts.slice(0,8).sort((a,b)=>a.t-b.t)
  // A slow pass at high FPS can span only millimetres in eight frames.
  // Extend the baseline inside the same time gate, never interpolate new samples.
  for(let i=8;i<pts.length && near.at(-1).x-near[0].x<.08;i++){
    const p=pts[i]
    if(p.t<near[0].t)near.unshift(p)
    else near.push(p)
  }
  const before=near.filter(p=>p.x<=0).at(-1),after=near.find(p=>p.x>0)
  if(!before||!after||after.x-before.x>.52||Math.min(-before.x,after.x)>.18) return fail('For stort hul ved impact')
  for(let i=1;i<near.length;i++){
    const dt=near[i].t-near[i-1].t
    if(dt<=0||dt>55 || near[i].x<near[i-1].x-.004) return fail('Ujævn tid eller modsat retning')
  }
  const avg=fn=>near.reduce((s,p)=>s+fn(p),0)/near.length
  const tm=avg(p=>p.t), dt=p=>(p.t-tm)/1000, variance=avg(p=>dt(p)**2)
  const vx=avg(p=>dt(p)*p.x)/variance,vy=avg(p=>dt(p)*p.y)/variance
  const ms=Math.hypot(vx,vy),path=Math.atan2(vy,vx)*180/Math.PI
  const span=near.at(-1).x-near[0].x
  if(vx<.65||ms>65||Math.abs(path)>35||span<.06) return fail('Utilstrækkelig passage i målretningen')
  const mx=avg(p=>p.x),my=avg(p=>p.y)
  const error=Math.sqrt(avg(p=>(p.x-mx-vx*dt(p))**2+(p.y-my-vy*dt(p))**2))
  const offset=my-mx*vy/vx
  if(Math.abs(offset)>zone) return fail('Uden for impactzonen')
  if(error>Math.min(.035,span*.09)) return fail('Sporet afviger for meget')
  const confidence=Math.round(100*(.45*avg(p=>p.score)+.25*Math.min(near.length/7,1)+.3*(1-error/.04)))
  if(confidence<65) return fail('Lav sporkvalitet')
  const face=before.face!=null&&after.face!=null&&Math.abs(before.face-after.face)<20 ?
    before.face+(after.face-before.face)*(-before.x)/(after.x-before.x):null
  return {valid:true,ms,path,face,offset,confidence,impact,error,count:near.length,
    faceToPath:face==null?null:face-path}
}
