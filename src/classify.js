export function classify({direction,axis},hand){
  const mirror=hand==='left'?-1:1, d=direction*mirror, curve=axis*mirror
  const start=d>2?'Push':d< -2?'Pull':''
  if(Math.abs(curve)<3) return start||'Straight'
  if(Math.abs(curve)>18) return curve>0?'Slice':'Hook'
  return [start,curve>0?'Fade':'Draw'].filter(Boolean).join(' ')
}
