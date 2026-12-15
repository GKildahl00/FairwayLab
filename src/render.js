// Orthographic and perspective views use the same physical trajectory.
const lime='#c3ff56'
function stroke(g,points,color,width=2){
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.stroke()
}
function oval(g,x,y,w,h,fill){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=fill;g.fill()
}
function gradient(g,y,h,colors){
  const grad=g.createLinearGradient(0,y,0,h)
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
  return grad
}
function landscape(g,view){
  const top=view==='top',side=view==='side',h=side?600:276
  g.fillStyle=gradient(g,0,h,['#346888','#82b2c2','#f8eaca']);g.fillRect(0,0,1200,780)
  let seed=3652
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  if(!top){
    const sun=g.createRadialGradient(910,h-130,10,910,h-130,250)
    sun.addColorStop(0,'#fffadaec');sun.addColorStop(1,'#ffecb600');g.fillStyle=sun;g.fillRect(0,0,1200,h)
    for(let i=0;i<60;i++)oval(g,rnd()*1200,h-140-rnd()*128,120*rnd(),rnd()*6,'#ffffff14')
    for(let i=0;i<3;i++){
      g.fillStyle=['#7c9f9e','#547f76','#2d624c'][i]
      g.beginPath();g.moveTo(0,h)
      for(let x=0;x<=1210;x+=10)g.lineTo(x,h-25-(3-i)*(20+13*Math.cos(x/137+i)+7*Math.cos(x/39)+rnd()*3))
      g.lineTo(1210,h);g.fill()
    }
  }
  g.fillStyle=gradient(g,top?0:h,780,['#579854','#316c43','#144534']);g.fillRect(0,top?0:h,1200,780)
  for(let i=0;i<20;i++){
    const a=top?0:h+502/(1+i*.36),b=top?0:h+502/(1+(i+1)*.36)
    g.fillStyle=i%2?'#ffffff0d':'#12311c16'
    if(top)g.fillRect(0,i*40,1200,40)
    else g.fillRect(0,b,1200,a-b)
  }
  if(!side){
    g.fillStyle=gradient(g,0,780,['#9ebb62','#73a944','#3b8138'])
    g.beginPath();g.moveTo(top?245:530,top?0:h)
    g.bezierCurveTo(top?70:436,380,top?290:260,top?460:460,top?180:-240,780)
    g.lineTo(top?970:1400,780);g.bezierCurveTo(top?1030:850,450,top?890:920,330,top?946:670,top?0:h);g.fill()
    g.save();g.clip()
    for(let i=-16;i<16;i+=2){
      g.fillStyle='#e2fdb516';g.beginPath();g.moveTo(600+i*48,0);g.lineTo(648+i*48,0)
      g.lineTo(600+(i+1)*(top?48:160),780);g.lineTo(600+i*(top?48:160),780);g.fill()
    }
    g.restore()
  }
  for(let i=0;i<260;i++){
    const x=rnd()*1200
    if(top&&x>143&&x<1040)continue
    const base=top?rnd()*800:h+(side?0:Math.pow(Math.abs(x-600)/600,4)*rnd()*131)
    const size=top?8+rnd()*17:(.5+rnd())*(side?35:18+81*Math.pow(Math.abs(x-600)/600,3))
    const color=['#173f32','#255539','#32603a','#203e31'][i%4]
    if(top){oval(g,x,base,size,size,color);oval(g,x+3,base-3,size*.7,size*.7,'#56814285');continue}
    g.fillStyle='#2c4127';g.fillRect(x-2,base-size*.5,4,size*.5)
    for(let n=0;n<3;n++){
      g.fillStyle=color;g.beginPath();g.moveTo(x,base-size+n*size*.2)
      g.lineTo(x+size*(.15+n*.042),base-size*.5+n*size*.2);g.lineTo(x-size*(.15+n*.042),base-size*.5+n*size*.2);g.fill()
    }
  }
  for(let i=0;i<21000;i++){
    const y=top?rnd()*780:h+rnd()*(780-h)
    g.fillStyle=i%2?'#e4fbb115':'#09281018';g.fillRect(rnd()*1200,y,2,1+(y/780)**4*4)
  }
}
function projection(view,limit){
  if(view==='top') return ({x,y})=>[600+y*660/limit,718-x*660/limit]
  if(view==='side') return ({x,z})=>[75+x*1050/limit,648-z*1050/limit]
  return ({x,y,z})=>[600+y*1330/(x+32),252+(15000-z*1170)/(x+32)]
}
export function drawRange(canvas,view,target,current,previous,animate,onDistance){
  const g=canvas.getContext('2d'),record=current?.record
  const limit=Math.max(280,target+20,(record?.total||0)*1.12)
  const project=projection(view,limit)
  landscape(g,view)
  const xy=x=>project({x,y:0,z:0})
  g.setLineDash([11,10]);stroke(g,[xy(0),xy(limit)],'#ffffffaa',2);g.setLineDash([])
  g.font='600 20px sans-serif';g.textAlign='center'
  for(let d=50;d<limit;d+=50){
    const [x,y]=xy(d)
    if(view==='back'&&d>200)continue
    const w=view==='side'?1:view==='back'?16000/(d+30):220
    stroke(g,[[x-w,y],[x+w,y]],'#efffdb99',2)
    const tx=view==='side'?x:x-w-37,ty=view==='side'?y+37:y+6
    g.fillStyle='#153626ba';g.fillRect(tx-26,ty-19,52,25);g.fillStyle='#fff';g.fillText(d,tx,ty)
  }
  const [x,y]=xy(target)
  for(const [r,c] of [[48,'#ecf8c5a6'],[36,'#92c958'],[19,'#f3fcca']])
    oval(g,x,y,r,view==='top'?r:r*.26,c)
  stroke(g,[[x,y],[x,y-72]],'#ffffff',3)
  g.fillStyle='#ff623d';g.beginPath();g.moveTo(x,y-72);g.lineTo(x+41,y-58);g.lineTo(x,y-46);g.fill()
  for(const r of previous){
    const p=project({x:Math.sqrt(Math.max(0,r.carry**2-r.offline**2)),y:r.offline,z:0})
    oval(g,...p,5,5,'#fff9')
  }
  const base=document.createElement('canvas')
  base.width=1200;base.height=780;base.getContext('2d').drawImage(canvas,0,0)
  const list=current?.trajectory||[{x:0,y:0,z:0,t:0}]
  const start=performance.now(),duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?3000:0
  let id
  function render(now){
    const f=duration?Math.max(0,Math.min(1,(now-start)/duration)):1
    const last=Math.floor((list.length-1)*f)
    g.drawImage(base,0,0)
    const pts=list.slice(0,last+1).map(project),p=pts.at(-1),ball=list[last]
    stroke(g,pts,'#04352ec9',9);stroke(g,pts,lime,5)
    if(record&&ball.t>=record.time){
      const land=project(list.find(q=>q.t>=record.time))
      oval(g,...land,11,11,'#14362b');oval(g,...land,7,7,lime)
    }
    const shadow=project({...ball,z:0})
    oval(g,shadow[0],shadow[1]+6,13,5,'#12271066')
    oval(g,...p,record?8:14,record?8:14,'white')
    onDistance(Math.hypot(ball.x,ball.y))
    if(f<1)id=requestAnimationFrame(render)
  }
  render(start)
  return ()=>cancelAnimationFrame(id)
}
export function scatter(canvas,rows,target){
  const g=canvas.getContext('2d')
  g.clearRect(0,0,560,280)
  const radius=Math.max(25,...rows.map(r=>Math.max(Math.abs(r.offline),Math.abs(r.carry-target))))
  for(let i=1;i<=3;i++){
    g.beginPath();g.arc(280,140,42*i,0,Math.PI*2);g.strokeStyle='#344940';g.lineWidth=2;g.stroke()
  }
  stroke(g,[[0,140],[560,140]],'#344940');stroke(g,[[280,0],[280,280]],'#344940')
  rows.forEach((r,i)=>oval(g,280+r.offline*125/radius,140-(r.carry-target)*125/radius,8,8,i?'#c3ff5677':'white'))
  return Math.round(radius)
}
