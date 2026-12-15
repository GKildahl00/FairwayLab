// HSV hue is circular. Skip weakly saturated pixels before converting.
export function hue(r,g,b){
  const high=Math.max(r,g,b), d=high-Math.min(r,g,b)
  if(!d) return 0
  return ((high===r?(g-b)/d:high===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360
}
export function sampleHue(frame,x,y){
  const {data,width:w,height:h}=frame
  let sx=0, sy=0, count=0
  for(let j=Math.floor(h*y)-2;j<=Math.floor(h*y)+2;j++)
    for(let i=Math.floor(w*x)-2;i<=Math.floor(w*x)+2;i++){
      if(i<0||j<0||i>=w||j>=h) continue
      const k=(j*w+i)*4, r=data[k],g=data[k+1],b=data[k+2]
      if(Math.max(r,g,b)-Math.min(r,g,b)<35) continue
      const a=hue(r,g,b)*Math.PI/180
      sx+=Math.cos(a);sy+=Math.sin(a);count++
    }
  if(count<3||Math.hypot(sx,sy)<count*0.65) throw Error('Vælg midten af et mere farvemættet mærke.')
  return Math.round(Math.atan2(sy,sx)*180/Math.PI+360)%360
}

export class Vision {
  reset(){ this.previous=null }
  detect(frame,{color,tolerance,saturation,minArea,motion,tracking}){
    const {data,width:w,height:h}=frame, size=w*h
    if(!tracking){ this.reset();return [] }
    if(this.mask?.length!==size){
      this.mask=new Uint8Array(size)
      this.queue=new Int32Array(size)
      this.reset()
    }
    const mask=this.mask, q=this.queue, prev=this.previous
    for(let i=0,j=0;i<size;i++,j+=4){
      const r=data[j],g=data[j+1],b=data[j+2], hi=Math.max(r,g,b)
      if(hi<55 || hi-Math.min(r,g,b)<saturation*hi/100) continue
      const dif=Math.abs(hue(r,g,b)-color)
      if(Math.min(dif,360-dif)>tolerance) continue
      mask[i]=motion && prev && Math.abs(r-prev[j])+Math.abs(g-prev[j+1])+Math.abs(b-prev[j+2])>65 ? 2:1
    }
    this.previous=motion?data:null
    const blobs=[]
    // 4-connected components. Moving edges qualify the entire blob, preserving its centroid.
    for(let i=0;i<size;i++) {
      if(!mask[i]) continue
      let head=0,n=1,x0=w,x1=0,y0=h,y1=0,sx=0,sy=0,moved=+(mask[i]===2)
      q[0]=i;mask[i]=0
      function add(j){if(mask[j]){moved+=+(mask[j]===2);mask[j]=0;q[n++]=j}}
      while(head<n){
        const p=q[head++],x=p%w,y=(p/w)|0
        sx+=x; sy+=y
        x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
        if(x>0) add(p-1)
        if(x<w-1) add(p+1)
        if(y>0) add(p-w)
        if(y<h-1) add(p+w)
      }
      if(n<minArea||n>size*.065||(motion&&moved/n<.1)) continue
      const fill=n/((x1-x0+1)*(y1-y0+1))
      if(fill<.15) continue
      const score=Math.min(1,n/(minArea*3))*.45+fill*.55
      blobs.push({x:(sx/n+.5)/w,y:(sy/n+.5)/h,area:n,score,
        box:[x0/w,y0/h,(x1-x0+1)/w,(y1-y0+1)/h]})
    }
    return blobs.sort((a,b)=>b.score*b.area-a.score*a.area).slice(0,24)
  }
}
