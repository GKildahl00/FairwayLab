// Phase sensitivity of the detector alone. No noise, timing jitter, blur or lost pixels.
import {Swing} from '../src/swing.js'
const rows=[]
for(const ms of [1,2,5,10,15,20,25,30,35,40,45]){
  const row={'m/s':ms}
  for(const fps of [30,60,120,240]){
    let accepted=0
    for(let i=0;i<100;i++){
      const swing=new Swing()
      for(let k=-35;k<=35;k++){
        const t=1000*(k+i/100)/fps,x=ms*t/1000
        const point=Math.abs(x)<.8?{x,y:0,t,face:null,score:.9}:null
        if(swing.update(point,t)?.valid)accepted++
      }
    }
    row[fps+' FPS']=accepted
  }
  rows.push(row)
}
console.table(rows)
