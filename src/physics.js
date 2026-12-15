// SI, +x downrange, +y right, +z up. Simplified dimensionless coefficients.
const rad=Math.PI/180
export const environment={gravity:9.81, rho:1.205, mass:.04593, radius:.021335,
  drag:.22, spinDrag:.105, liftSlope:1.65, liftMax:.29, spinDecay:.045, step:.008}
export function flight({ballSpeed,launch,direction,axis,spin},env=environment){
  const {gravity:g,rho,mass,radius,step:dt}=env
  const k=.5*rho*Math.PI*radius**2/mass, az=direction*rad, el=launch*rad
  let vx=ballSpeed*Math.cos(el)*Math.cos(az),vy=ballSpeed*Math.cos(el)*Math.sin(az),vz=ballSpeed*Math.sin(el)
  let x=0,y=0,z=0,t=0,apex=0
  const trajectory=[{x,y,z,t}]
  const cos=Math.cos(axis*rad),sin=Math.sin(axis*rad)
  for(let i=1;i<=2000;i++){
    const v=Math.hypot(vx,vy,vz),h=Math.hypot(vx,vy)||1
    const ratio=spin*Math.PI/30*Math.exp(-env.spinDecay*t)*radius/Math.max(.1,v)
    const drag=k*v*(env.drag+env.spinDrag*Math.min(1,ratio))
    const lift=k*v*v*Math.min(env.liftMax,env.liftSlope*ratio)
    const forward=-cos*vz/Math.max(.1,v)
    const ax=-drag*vx+lift*(forward*vx-sin*vy)/h
    const ay=-drag*vy+lift*(forward*vy+sin*vx)/h
    const azimuthUp=-g-drag*vz+lift*cos*h/Math.max(.1,v)
    let step=dt
    if(z+vz*dt+.5*azimuthUp*dt*dt<0){
      step=dt*z/(z-(z+vz*dt+.5*azimuthUp*dt*dt))
    }
    x+=(vx+.5*ax*step)*step;y+=(vy+.5*ay*step)*step;z+=(vz+.5*azimuthUp*step)*step
    vx+=ax*step;vy+=ay*step;vz+=azimuthUp*step;t+=step
    apex=Math.max(apex,z)
    if(step<dt || z<=0){z=0;break}
    if(i%5===0)trajectory.push({x,y,z,t})
  }
  const landing=Math.atan2(-vz,Math.hypot(vx,vy))/rad
  const carry=Math.hypot(x,y),offline=y,time=t
  trajectory.push({x,y,z,t})
  // Firm level turf. One damped bounce followed by constant rolling deceleration.
  const retain=Math.max(.08,.57-.006*landing-.000012*spin)
  const bounce=-vz*.13, duration=2*bounce/g
  vx*=retain;vy*=retain
  for(let n=1;n<=10;n++){
    const d=duration*n/10
    trajectory.push({x:x+vx*d,y:y+vy*d,z:Math.max(0,bounce*d-.5*g*d*d),t:t+d})
  }
  x+=vx*duration;y+=vy*duration;t+=duration
  const stop=Math.hypot(vx,vy)/2.8
  for(let n=1;n<=24;n++){
    const u=n/24, f=stop*u*(1-.5*u)
    trajectory.push({x:x+vx*f,y:y+vy*f,z:0,t:t+stop*u})
  }
  const end=trajectory.at(-1),total=Math.hypot(end.x,end.y)
  return {trajectory,apex,carry,total,roll:total-carry,offline,time,landing}
}

