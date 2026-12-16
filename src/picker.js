// Use client coordinates for the gesture and normalized, uncropped video
// coordinates for the measurement. The overlay never enters the magnifier.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))

export function precisionPicker({canvas,frozen,stage,lens,selection,preview,commit}){
  const ctx=lens.getContext('2d')
  let drag=null
  function drawLens(x,y,p,box){
    const area=stage.getBoundingClientRect()
    const size=Math.min(118,area.height-12,area.width-12)
    if(size<36)return
    // Keep the lens away from the contact, including at the frame corners.
    const left=x-area.left+(x<area.left+area.width/2?42:-42-size)
    const top=y-area.top-size*.72
    lens.style.width=lens.style.height=size+'px'
    lens.style.left=clamp(left,6,area.width-size-6)+'px'
    lens.style.top=clamp(top,6,area.height-size-6)+'px'
    const w=lens.width,h=lens.height,zoom=4
    ctx.fillStyle='#111817';ctx.fillRect(0,0,w,h)
    const dw=zoom*box.width*w/size,dh=zoom*box.height*h/size
    ctx.drawImage(frozen,w/2-p.x*dw,h/2-p.y*dh,dw,dh)
    ctx.save();ctx.translate(w/2,h/2)
    ctx.beginPath()
    for(let i=0;i<4;i++){
      ctx.moveTo(0,9);ctx.lineTo(0,38);ctx.rotate(Math.PI/2)
    }
    ctx.lineWidth=7;ctx.strokeStyle='#06110c';ctx.stroke()
    ctx.lineWidth=3;ctx.strokeStyle='#c3ff57';ctx.stroke()
    ctx.fillStyle='white';ctx.fillRect(-2,-2,4,4)
    ctx.restore()
    lens.hidden=false
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return
    const {box,dx,dy,index,points}=drag
    const p={x:clamp((e.clientX-box.left+dx)/box.width,0,1),
      y:clamp((e.clientY-box.top+dy)/box.height,0,1)}
    drag.point=p
    const draft=points.slice()
    draft[index]=p
    preview(draft,index)
    drawLens(e.clientX,e.clientY,p,box)
  }
  function cancel(){
    if(!drag)return
    const {id,points}=drag
    drag=null;lens.hidden=true
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    preview(points)
  }
  canvas.addEventListener('pointerdown',e=>{
    const state=selection()
    if(!state||drag||!e.isPrimary||e.button!==0)return
    e.preventDefault()
    const {points,limit}=state,box=canvas.getBoundingClientRect()
    let index=points.length,dx=0,dy=0
    // Allow close new taps until all points are placed. Then enlarge the handles.
    let best=index===limit?24:11
    points.forEach((p,i)=>{
      const ox=box.left+p.x*box.width-e.clientX,oy=box.top+p.y*box.height-e.clientY
      const d=Math.hypot(ox,oy)
      if(d<best){best=d;index=i;dx=ox;dy=oy}
    })
    if(index>=limit)return
    drag={id:e.pointerId,box,dx,dy,index,points}
    canvas.setPointerCapture(e.pointerId)
    move(e)
  })
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return
    move(e)
    const {point,index}=drag
    drag=null;lens.hidden=true
    commit(point,index)
  })
  for(const name of ['pointercancel','lostpointercapture']){
    canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId)cancel()})
  }
  canvas.addEventListener('contextmenu',e=>{if(selection())e.preventDefault()})
  window.addEventListener('resize',cancel)
  window.addEventListener('blur',cancel)
  return cancel
}
