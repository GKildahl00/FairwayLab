// Known synthetic scene. The same pixels go through the detector as a real camera.
export const demoCal={width:1.28,height:.8,points:[[.1,.1],[.9,.1],[.9,.9],[.1,.9],[.52,.535],[.21,.535]].map(([x,y])=>({x,y}))}
// Top-down practice stroke. The shaft turns towards a pivot above the mat.
// The club accelerates from the top of the backswing, reaching ~2 m/s at impact.
export function demoPose(time){
  const ball=demoCal.points[4],address=74,radius=1080
  const t=time??0
  const d=t<420?address:t<1120?
    address+(510-address)*(1-Math.cos((t-420)*Math.PI/700))/2:
    510*Math.cos(Math.min(1,(t-1120)/1000)*Math.PI)
  return {x:1280*ball.x+d,y:800*ball.y+Math.sqrt(radius**2-d**2)-radius,angle:-Math.asin(d/radius)}
}
let turf
function surface(){
  const c=document.createElement('canvas')
  c.width=1280;c.height=800
  const g=c.getContext('2d')
  let seed=23
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.fillStyle='#13513a';g.fillRect(0,0,1280,800)
  g.save();g.rotate(.39);g.fillStyle='rgba(153,219,102,.065)'
  for(let i=0;i<8;i++)g.fillRect(290*i,-700,145,1800)
  g.restore()
  const pixels=g.getImageData(0,0,1280,800)
  for(let i=0;i<pixels.data.length;i+=4){
    const f=.64+rnd()*.72
    for(let j=0;j<3;j++)pixels.data[i+j]*=f
  }
  g.putImageData(pixels,0,0)
  for(let i=0;i<195000;i++){
    const x=rnd()*1280,y=rnd()*800
    g.strokeStyle=i%3?'rgba(181,228,127,.135)':'rgba(0,24,7,.38)'
    g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd()*3-1.5,y-rnd()*5);g.stroke()
  }
  const shade=g.createRadialGradient(660,404,120,660,404,760)
  shade.addColorStop(0,'rgba(76,158,66,.08)');shade.addColorStop(1,'rgba(0,13,12,.76)')
  g.fillStyle=shade;g.fillRect(0,0,1280,800)
  return c
}
function iron(g,{x,y,angle}){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(-.54,.54)
  function metal(x0,x1,colors){
    const fill=g.createLinearGradient(x0,0,x1,0)
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v))
    return fill
  }
  g.save();g.translate(-8,-88);g.rotate(-.055)
  g.shadowColor='#001608b0';g.shadowBlur=15;g.shadowOffsetX=26;g.shadowOffsetY=16
  g.fillStyle=metal(-16,16,['#263030','#bac9c6','#fff','#82908e','#303b3c','#e4ebe4'])
  g.fillRect(-15,-1100,30,1110)
  g.shadowBlur=0;g.shadowColor='transparent'
  g.fillStyle='#192124';g.fillRect(-16,-130,32,40)
  g.fillStyle='#ccd2c7';g.fillRect(-16,-120,32,3)
  g.fillStyle=metal(-19,19,['#343b3c','#fff','#82918b','#253138','#b7c2be'])
  g.fillRect(-19,-90,38,103);g.restore()
  const head=new Path2D('M-25 -108 Q-12 -138 21 -112 Q43 -99 46 -54 L46 100 Q43 132 10 133 L-26 128 Q-52 122 -49 88 L-43 -49 Q-43 -85 -25 -108')
  g.shadowColor='#001406bd';g.shadowBlur=22;g.shadowOffsetX=18;g.shadowOffsetY=16
  g.fillStyle=metal(-49,46,['#263032','#cad4d2','#fff','#94a1a0','#3c4647','#eef4e8'])
  g.fill(head);g.shadowColor='transparent'
  g.lineWidth=2;g.strokeStyle='#e2e8de';g.stroke(head)
  g.fillStyle=metal(-34,42,['#475251','#919e9c','#566564','#2f3c3c','#8f9a99'])
  g.beginPath();g.roundRect(-33,-90,72,206,[25,15,17,18]);g.fill()
  g.strokeStyle='#d2ded994';g.lineWidth=1.5
  for(let i=-21;i<37;i+=6){g.beginPath();g.moveTo(i,-72);g.lineTo(i,104);g.stroke()}
  g.fillStyle='#ffce17';g.beginPath();g.roundRect(-26,-13,52,26,4);g.fill()
  g.restore()
}
export function paintDemo(g,time=null){
  turf??=surface()
  g.save();g.scale(g.canvas.width/1280,g.canvas.height/800)
  g.drawImage(turf,0,0)
  iron(g,demoPose(time))
  g.restore()
}
export function guide(g){
  g.save();g.scale(g.canvas.width/1280,g.canvas.height/800)
  g.strokeStyle='#e5ffbdab';g.lineWidth=2.2
  g.setLineDash([12,12]);g.beginPath();g.moveTo(52,428);g.lineTo(1220,428);g.stroke()
  g.setLineDash([]);g.beginPath();g.moveTo(75,417);g.lineTo(52,428);g.lineTo(75,439);g.stroke()
  g.strokeStyle='#c0ff49';g.lineWidth=3
  for(let i=0;i<4;i++){
    g.save();g.translate(740,425);g.scale(i%2?-.59:.59,i>=2?-.59:.59)
    g.beginPath();g.moveTo(70,118);g.lineTo(70,156);g.lineTo(32,156);g.stroke();g.restore()
  }
  g.translate(666,428);g.scale(.58,.58);g.translate(-666,-428)
  g.beginPath();g.arc(666,428,63,0,Math.PI*2);g.strokeStyle='#efffd576';g.lineWidth=1.5;g.stroke()
  g.shadowColor='#001a09ba';g.shadowBlur=12;g.shadowOffsetY=12;g.shadowOffsetX=6
  const ball=g.createRadialGradient(651,407,6,666,428,42)
  ball.addColorStop(0,'#fff');ball.addColorStop(.68,'#e2e9de');ball.addColorStop(1,'#93a299')
  g.fillStyle=ball;g.beginPath();g.arc(666,428,42,0,Math.PI*2);g.fill()
  g.clip();g.shadowColor='transparent'
  for(let y=-39;y<44;y+=9) for(let x=-42;x<44;x+=10){
    g.beginPath();g.arc(666+x+(y%2?5:0),428+y,3.8,0,Math.PI*2)
    g.strokeStyle='#ffffff88';g.lineWidth=1;g.fillStyle='#52635b20';g.stroke();g.fill()
  }
  g.restore()
}
