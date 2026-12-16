import {cross,trackingArea} from './calibration.js'

// Fast yellow tape blends with dark green turf. Use a wider hue range only
// inside a calibrated mat, where the surrounding floor cannot match it.
export const yellowOnTurf={tracking:true,tapeMode:'color',color:65,tolerance:42,
  saturation:22,minBrightness:23,minArea:6,matOnly:true,motion:false,pair:false}

// Cache the convex quadrilateral in analysis pixels. Keep a small margin
// inside the four taps so a few pixels of floor cannot dominate the track.
function matMask(points,w,h){
  const mask=new Uint8Array(w*h)
  const quad=trackingArea(points).map(p=>({x:p.x*w,y:p.y*h}))
  const left=Math.max(0,Math.floor(Math.min(...quad.map(p=>p.x))))
  const right=Math.min(w,Math.ceil(Math.max(...quad.map(p=>p.x))))
  for(let y=0;y<h;y++)for(let x=left;x<right;x++){
    const p={x:x+.5,y:y+.5}
    if(quad.every((a,i)=>cross(a,quad[(i+1)%4],p)>=0))mask[y*w+x]=1
  }
  return mask
}

// HSV hue is circular. Skip weakly saturated pixels before converting.
export function hue(r,g,b){
  const high=Math.max(r,g,b), d=high-Math.min(r,g,b)
  if(!d) return 0
  return ((high===r?(g-b)/d:high===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360
}
// Estimate the tape color in a 5 × 5 patch. A dark neutral sample has no useful hue.
const neutral=(peak,spread)=>spread<=Math.max(12,peak*.36)
export function sampleTape(frame,x,y){
  const {data,width:w,height:h}=frame
  const dark=[],colored=[]
  for(let j=Math.floor(h*y)-2;j<=Math.floor(h*y)+2;j++)
    for(let i=Math.floor(w*x)-2;i<=Math.floor(w*x)+2;i++){
      if(i<0||j<0||i>=w||j>=h) continue
      const k=(j*w+i)*4, r=data[k],g=data[k+1],b=data[k+2]
      const peak=Math.max(r,g,b),spread=peak-Math.min(r,g,b)
      if(peak<=85&&neutral(peak,spread))dark.push(peak)
      else if(peak>=55&&spread>=Math.max(12,.08*peak))
        colored.push({angle:hue(r,g,b)*Math.PI/180,sat:100*spread/peak,peak})
    }
  const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
  if(dark.length>=5&&dark.length>colored.length)
    return {tapeMode:'black',blackLimit:Math.round(median(dark)/2.55)+8}
  const sx=colored.reduce((s,p)=>s+Math.cos(p.angle),0)
  const sy=colored.reduce((s,p)=>s+Math.sin(p.angle),0)
  if(colored.length<5||Math.hypot(sx,sy)<colored.length*.8)
    throw Error('No clear tape sample. Tap the center of the tape away from edges and glare.')
  const sat=median(colored.map(p=>p.sat))
  return {tapeMode:'color',color:Math.round(Math.atan2(sy,sx)*180/Math.PI+360)%360,
    saturation:Math.max(6,Math.round(sat*.6)),tolerance:sat<40?12:16,
    minBrightness:Math.round(median(colored.map(p=>p.peak))*.65/2.55)}
}

export class Vision {
  reset(){ this.previous=null }
  detect(frame,{color,tolerance,saturation,minArea,motion,tracking,tapeMode,minBrightness,blackLimit,matOnly},cal){
    const {data,width:w,height:h}=frame, size=w*h
    // Tape Measure spans both turf and floor. Suppress the stationary floor
    // before growing blobs, otherwise yellow tape can merge with warm wood.
    const lane=cal?.mode==='tape'
    if(lane)matOnly=true
    const reference=lane&&cal.background?.width===w&&cal.background?.height===h?cal.background.data:null
    if(!tracking||(matOnly&&!cal)){ this.reset();return [] }
    if(this.mask?.length!==size||this.width!==w){
      this.width=w;this.region=null
      this.mask=new Uint8Array(size)
      this.queue=new Int32Array(size)
      this.reset()
    }
    if(matOnly&&this.region?.points!==cal.points)
      this.region={points:cal.points,mask:matMask(cal.points,w,h)}
    const roi=matOnly?this.region.mask:null
    const mask=this.mask, q=this.queue, prev=this.previous
    const black=tapeMode==='black',low=minBrightness*255/100,high=blackLimit*255/100
    const yellow=!black&&color>=25&&color<=75
    // Tape Measure has an isotropic pixel scale. A floor patch covering more
    // than a 12 × 12 cm square cannot be a single tape marker.
    const maxArea=lane?Math.min(size*.065,size*.12**2/cal.frameArea):size*.065
    // Black tape on dark grass changes fewer RGB levels than a bright marker.
    const motionThreshold=black?28:65
    for(let i=0,j=0;i<size;i++,j+=4){
      if(roi&&!roi[i])continue
      const r=data[j],g=data[j+1],b=data[j+2], hi=Math.max(r,g,b)
      if(reference){
        const dr=r-reference[j],dg=g-reference[j+1],db=b-reference[j+2]
        if(Math.abs(dr)+Math.abs(dg)+Math.abs(db)<55)continue
        // A passing shaft can darken yellow wood without adding any yellow.
        // A bright marker should brighten red/green or add yellow relative to blue.
        if(yellow){
          if(Math.max(dr,dg)<5&&dr+dg-2*db<20)continue
          // A change in exposure can brighten a whole pine board. On warm
          // wood require extra yellow relative to brightness, not just RGB
          // distance. Keep the wide hue range for motion blur over dark turf.
          const r0=reference[j],g0=reference[j+1],b0=reference[j+2]
          if(r0>g0&&g0>b0&&r0>50&&(2*g-r-b)*r0<=(2*g0-r0-b0+.08*r0)*hi)continue
        }
      }
      if(black){
        if(hi>high||!neutral(hi,hi-Math.min(r,g,b)))continue
      }else{
        if(hi<low||hi-Math.min(r,g,b)<saturation*hi/100)continue
        const dif=Math.abs(hue(r,g,b)-color)
        if(Math.min(dif,360-dif)>tolerance)continue
      }
      mask[i]=motion && prev && Math.abs(r-prev[j])+Math.abs(g-prev[j+1])+Math.abs(b-prev[j+2])>motionThreshold ? 2:1
    }
    this.previous=motion?data:null
    const blobs=[]
    // 4-connected components. Moving edges qualify the entire blob, preserving its centroid.
    for(let i=0;i<size;i++) {
      if(!mask[i]) continue
      let head=0,n=1,x0=w,x1=0,y0=h,y1=0,sx=0,sy=0,moved=+(mask[i]===2)
      q[0]=i;mask[i]=0
      let clipped=false
      function add(j){
        if(roi&&!roi[j])clipped=true
        if(mask[j]){moved+=+(mask[j]===2);mask[j]=0;q[n++]=j}
      }
      while(head<n){
        const p=q[head++],x=p%w,y=(p/w)|0
        sx+=x; sy+=y
        x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
        if(x>0) add(p-1)
        if(x<w-1) add(p+1)
        if(y>0) add(p-w)
        if(y<h-1) add(p+w)
      }
      if(n<minArea||n>maxArea||(motion&&moved/n<.1)) continue
      const bw=x1-x0+1,bh=y1-y0+1
      // Wide lanes can extend beyond the camera, with no outside ROI pixel
      // to identify a marker cut off at the edge of the source frame.
      if(lane&&(x0===0||x1===w-1||y0===0||y1===h-1))clipped=true
      // Narrow slivers along a floorboard can survive a small camera shift.
      if(lane&&Math.max(bw,bh)>10*Math.min(bw,bh))continue
      const fill=n/(bw*bh)
      if(fill<.15) continue
      const score=Math.min(1,n/(minArea*3))*.45+fill*.55
      blobs.push({x:(sx/n+.5)/w,y:(sy/n+.5)/h,area:n,score,clipped,
        box:[x0/w,y0/h,bw/w,bh/h]})
    }
    return blobs.sort((a,b)=>b.score*b.area-a.score*a.area).slice(0,24)
  }
}
