// Image points are fractions of the uncropped frame. Mat coordinates are metres.
export const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
export const cross = (a,b,c) => (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)

export function homography(from,to) {
  const m = from.flatMap(({x,y},i) => {
    const {x:u,y:v} = to[i]
    return [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]
  })
  for(let k=0;k<8;k++){
    let pivot=k
    for(let i=k+1;i<8;i++) if(Math.abs(m[i][k])>Math.abs(m[pivot][k])) pivot=i
    ;[m[k],m[pivot]]=[m[pivot],m[k]]
    const d=m[k][k]
    if(Math.abs(d)<1e-10) throw Error('The points are too close. Choose four distinct corners.')
    m[k]=m[k].map(n=>n/d)
    for(let i=0;i<8;i++) if(i!==k){
      const f=m[i][k]
      for(let j=k;j<=8;j++) m[i][j]-=f*m[k][j]
    }
  }
  const [a,b,c,d,e,f,g,h]=m.map(row=>row[8])
  return ({x,y})=>({x:(a*x+b*y+c)/(g*x+h*y+1),y:(d*x+e*y+f)/(g*x+h*y+1)})
}

export function calibrate({points,width,height}) {
  if(points.length!==6 || !points.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)
      || !(width>=0.1&&height>=0.1&&width<=5&&height<=5)) throw Error('Mark six points and enter dimensions between 10 and 500 cm.')
  const corners=points.slice(0,4)
  for(let i=0;i<4;i++){
    const a=corners[i], b=corners[(i+1)%4]
    if(cross(a,b,corners[(i+2)%4])<0.003 || distance(a,b)<0.04)
      throw Error('Mark the corners clockwise. Use a larger rectangle if the points are too close.')
    if(cross(a,b,points[4])<0) throw Error('Place the virtual ball inside the rectangle.')
  }
  const rect=[{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}]
  const plane=homography(corners,rect), pixel=homography(rect,corners)
  const origin=plane(points[4]), aim=plane(points[5]), d=distance(origin,aim)
  if(!(d>=0.08 && d<6) || distance(points[4],points[5])<0.05)
    throw Error('Choose a point farther along the target line, at least 8 cm from the ball.')
  const ux=(aim.x-origin.x)/d, uy=(aim.y-origin.y)/d
  // Positive lateral displacement = right, looking along the target line.
  function world(p){
    const q=plane(p), x=q.x-origin.x, y=q.y-origin.y
    return {x:x*ux+y*uy,y:y*ux-x*uy}
  }
  function image({x,y}){
    return pixel({x:origin.x+x*ux-y*uy,y:origin.y+x*uy+y*ux})
  }
  return {world,image,points, width,height}
}
