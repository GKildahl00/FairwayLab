// Phase sensitivity of the detector alone. No noise, timing jitter, blur or lost pixels.
import {Swing} from '../src/swing.js'
function simulate(length){
  const rows=[]
  for(const ms of [1,2,5,9,10,15,16.67,20,25,30,35,40,45]){
    const row={'m/s':ms}
    for(const fps of [30,60,120,240]){
      let accepted=0
      for(let i=0;i<100;i++){
        const swing=new Swing()
        for(let k=-35;k<=35;k++){
          const t=1000*(k+i/100)/fps,x=ms*t/1000
          const point=Math.abs(x)<length/2?{x,y:0,t,face:null,score:.9}:null
          if(swing.update(point,t)?.valid){accepted++;break}
        }
      }
      row[fps+' FPS']=accepted
    }
    rows.push(row)
  }
  console.table(rows)
}
// Keep the original unobstructed 1.6 m baseline alongside the inset zones.
for(const cm of [30,60,80,120,160]){
  const length=cm===160?1.6:cm*.0096
  console.log(cm+' cm zone, '+(100*length).toFixed(1)+' cm usable, accepted phases out of 100')
  simulate(length)
}
