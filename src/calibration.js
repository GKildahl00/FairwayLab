// Image points are fractions of the uncropped frame. Mat coordinates are metres.
export const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
export const cross = (a,b,c) => (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)

// Compare lengths in actual image pixels. Normalized coordinates alone would
// turn a portrait frame into a square. Perspective makes this a warning only.
export function likelyRotated({points,width,height},w,h){
  if(points.length<4||!w||!h)return false
  const edges=points.slice(0,4).map((a,i)=>{
    const b=points[(i+1)%4]
    return Math.hypot((a.x-b.x)*w,(a.y-b.y)*h)
  })
  const ratio=(edges[0]+edges[2])/(edges[1]+edges[3])
  return ratio>1.3&&height>width*1.3||ratio<1/1.3&&width>height*1.3
}

// Use the very same inset for detection and for the live sampling guide.
export function trackingArea(points){
  const corners=points.slice(0,4)
  const center=key=>corners.reduce((sum,p)=>sum+p[key],0)/4
  const cx=center('x'),cy=center('y')
  return corners.map(p=>({x:p.x*.96+cx*.04,y:p.y*.96+cy*.04}))
}

// Intersect the actual target line with the tracking polygon in metres.
// Aim for two frame intervals on BOTH sides of the ball. This is a setup
// estimate for straight passes on the ground, never a measured club speed.
export function samplingGuide(cal,p95ms){
  if(!cal||!(p95ms>0&&Number.isFinite(p95ms)))return null
  const corners=trackingArea(cal.points).map(cal.world)
  const edges=[]
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4]
    if((a.y>0)!==(b.y>0))edges.push(a.x-a.y*(b.x-a.x)/(b.y-a.y))
  }
  if(edges.length!==2)return null
  const before=-Math.min(...edges),after=Math.max(...edges)
  const side=Math.max(0,Math.min(before,after))
  const speed=Math.min(side/2,.36)*1000/p95ms
  return {before,after,speed}
}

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
