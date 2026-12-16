import {trackingArea} from './calibration.js'

export function overlay(g,item,cal,points,zone,{activeIndex,tape=false,preview}={}){
  const w=g.canvas.width,h=g.canvas.height
  const s=points?w/Math.max(1,g.canvas.getBoundingClientRect().width)*.68:w/700
  if(preview)g.drawImage(preview,0,0,w,h)
  else g.clearRect(0,0,w,h)
  const lime='#c3ff57'
  function circle(p,r,color,fill=false){
    g.beginPath();g.arc(p.x*w,p.y*h,r*s,0,Math.PI*2)
    if(fill){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.stroke()}
  }
  function line(pts,color,closed=false){
    g.beginPath();pts.forEach(p=>g.lineTo(p.x*w,p.y*h))
    if(closed)g.closePath()
    g.strokeStyle=color;g.stroke()
  }
  g.save();g.lineWidth=2*s;g.shadowColor='#0008';g.shadowBlur=3*s
  if(cal){
    const pts=cal.points
    g.setLineDash([6*s,5*s]);g.lineWidth=1.5*s
    line(cal.mode==='tape'?trackingArea(pts):pts.slice(0,4),'#ffffffb0',true)
    const a=pts[4],b=pts[5],angle=Math.atan2((b.y-a.y)*h,(b.x-a.x)*w)
    line([{x:2*a.x-b.x,y:2*a.y-b.y},b],'white')
    g.setLineDash([])
    const tip=t=>({x:b.x-.02*Math.cos(angle+t),y:b.y-.02*w/h*Math.sin(angle+t)})
    line([tip(-.5),b,tip(.5)],'white')
    const ring=Array.from({length:48},(_,i)=>cal.image({x:zone/100*Math.sin(i*Math.PI/24),y:zone/100*Math.cos(i*Math.PI/24)}))
    line(ring,lime,true);circle(a,5,'white',true)
  }
  if(item){
    line(item.trail,lime)
    for(const p of item.trail)circle(p,2.4,lime,true)
    for(const blob of item.blobs){
      const [x,y,bw,bh]=blob.box
      g.strokeStyle=item.point?.markers.includes(blob)?lime:'#ffcb7a'
      g.strokeRect(x*w-3*s,y*h-3*s,bw*w+6*s,bh*h+6*s)
    }
    const marks=item.point?.markers
    if(marks){
      if(marks.length===2)line(marks,lime)
      // Dashed envelope of visible markers, not an inferred physical head contour.
      const bounds=marks.map(b=>b.box)
      const l=Math.min(...bounds.map(b=>b[0])),r=Math.max(...bounds.map(b=>b[0]+b[2]))
      const top=Math.min(...bounds.map(b=>b[1])),bottom=Math.max(...bounds.map(b=>b[1]+b[3]))
      if(marks.length===2){
        g.setLineDash([4*s,4*s]);g.strokeStyle=lime
        g.strokeRect(l*w-6*s,top*h-6*s,(r-l)*w+12*s,(bottom-top)*h+12*s)
      }
      circle(item.point.p,3,'white',true)
    }
  }
  if(points){
    g.lineWidth=2.5*s
    const n=tape?2:4
    line(points.slice(0,n),lime,!tape&&points.length>=4)
    if(points.length===n+2){
      const [a,b]=points.slice(n)
      line([a,b],'white')
      g.save()
      g.translate((a.x+b.x)*w/2,(a.y+b.y)*h/2)
      g.rotate(Math.atan2((b.y-a.y)*h,(b.x-a.x)*w))
      g.beginPath();g.moveTo(-6*s,-8*s);g.lineTo(6*s,0);g.lineTo(-6*s,8*s)
      g.strokeStyle='white';g.stroke();g.restore()
    }
    points.forEach((p,i)=>{
      if(i===activeIndex)circle(p,22,'white')
      circle(p,16,'#061107',true)
      circle(p,14,i>=n?'white':lime,true)
      g.fillStyle='#061107';g.textAlign='center';g.textBaseline='middle'
      g.font='bold '+18*s+'px sans-serif';g.fillText(i+1,p.x*w,p.y*h)
    })
  }
  g.restore()
}
