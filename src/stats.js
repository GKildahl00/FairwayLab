export function statistics(rows){
  if(!rows.length) return null
  const avg=fn=>rows.reduce((s,r)=>s+fn(r),0)/rows.length
  const carry=avg(r=>r.carry),lateral=avg(r=>r.offline)
  const shapes={}
  for(const r of rows) shapes[r.shape]=(shapes[r.shape]||0)+1
  const n=Math.min(rows.length,10),last=rows.slice(0,n)
  return {carry,lateral,speed:avg(r=>r.ms),longest:Math.max(...rows.map(r=>r.carry)),
    deviation:Math.sqrt(avg(r=>(r.carry-carry)**2)),dispersion:Math.sqrt(avg(r=>(r.offline-lateral)**2)),
    shapes,typical:Object.keys(shapes).sort((a,b)=>shapes[b]-shapes[a])[0],
    trend:last.reverse().map(r=>r.carry)}
}
