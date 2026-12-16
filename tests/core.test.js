import test from 'node:test'
import assert from 'node:assert/strict'
import {calibrate,samplingGuide,likelyRotated,trackingWidth} from '../src/calibration.js'
import {Vision,sampleTape,yellowOnTurf} from '../src/vision.js'
import {analyse} from '../src/analysis.js'
import {fmt,lateral,signedAngle} from '../src/ui.js'
import {track} from '../src/tracker.js'
import {Swing,PreviewPass} from '../src/swing.js'
import {defaults,importShots} from '../src/storage.js'
import {Metrics,RateCheck,tryFrameRates} from '../src/camera.js'
import {demoCal,demoPose} from '../src/demo.js'
import {Lab} from '../src/lab.js'
import {shot} from '../src/game.js'
import {clubs,delivery} from '../src/clubs.js'
import {classify} from '../src/classify.js'
import {statistics} from '../src/stats.js'
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
const p=(x,y)=>({x,y})
const cal=calibrate(demoCal)
test('Tape measure beside the mat establishes a pixel scale independent of the target direction',()=>{
  const spec={mode:'tape',length:.8,format:'360x640',points:[p(.1,.1),p(.1,.9),p(.55,.5),p(.55,.85)]}
  const c=calibrate(spec)
  near(c.world(p(.55,.8)).x,.30)
  near(c.world(p(.55-64/360,.5)).y,.10)
  near(samplingGuide(c,1000/240).before,.384)
  const r=calibrate({...spec,points:[...spec.points.slice(0,3),p(.55,.15)]})
  near(r.world(p(.55,.8)).x,-.30)
  for(const a of spec.points){near(c.image(c.world(a)).x,a.x);near(c.image(c.world(a)).y,a.y)}
  assert.throws(()=>calibrate({...spec,length:0}))
  assert.throws(()=>calibrate({...spec,points:[p(.1,.1),p(.1,.11),...spec.points.slice(2)]}))
  assert.throws(()=>calibrate({...spec,points:[...spec.points.slice(0,3),p(.55,.51)]}))
})
test('Tape Measure rejects stationary wood and finds yellow markers beyond the small mat',()=>{
  const c=calibrate({mode:'tape',length:.8,format:'100x100',points:[p(.1,.1),p(.9,.1),p(.5,.5),p(.8,.5)]})
  const floor=[198,147,89],yellow=[255,207,12]
  c.background=tape(20,50,floor,floor)
  const vision=new Vision()
  assert.equal(vision.detect(c.background,yellowOnTurf,c).length,0)
  assert.equal(vision.detect(tape(20,50,[150,110,66],floor),yellowOnTurf,c).length,0)
  const marker=vision.detect(tape(20,50,yellow,floor),yellowOnTurf,c)
  assert.equal(marker.length,1)
  near(c.world(marker[0]).x,-.295)
  assert.equal(vision.detect(tape(20,20,yellow,floor),yellowOnTurf,c).length,0)
})
test('Narrow hue samples get an edge margin without extending the wide turf or shadow masks',()=>{
  near(trackingWidth({...defaults,...sampleTape(tape(),.4,.5)}),.21)
  near(trackingWidth({...defaults,...yellowOnTurf}),.15)
  near(trackingWidth({...defaults,tapeMode:'black'}),.15)
  near(trackingWidth({...defaults,pair:true,spacing:60}),.27)
})
test('A brighter wooden floor cannot steal a 30 FPS pass from sampled yellow tape',()=>{
  const c=calibrate({mode:'tape',length:.9,format:'100x100',points:[p(.1,.05),p(.1,.95),p(.5,.5),p(.5,.85)]})
  const floor=[198,147,89],yellow=[233,189,42],dark=[138,103,62]
  c.background=tape(50,50,dark,dark)
  const options={...defaults,...sampleTape(tape(50,50,yellow,floor),.5,.5)}
  const lab=new Lab(),events=[]
  for(let i=0;i<20;i++){
    const t=i*1000/30,y=14+(i-5)*9
    const frame=y>=14&&y<=86?tape(50,y,yellow,floor):tape(50,50,floor,floor)
    const row=lab.process(frame,{media:t,now:t},options,c,t,performance.now())
    if(y>=14&&y<=86)near(row.point.x,(y-49.5)/100)
    else assert.equal(row.point,null)
    if(row.event)events.push(row.event)
  }
  assert.equal(events.length,1)
  assert.ok(events[0].valid)
  near(events[0].ms,2.7)
})
test('Tape Measure ignores oversized floor patches and slivers while tracking the marker',()=>{
  const c=calibrate({mode:'tape',length:.8,format:'100x100',points:[p(.1,.1),p(.9,.1),p(.5,.5),p(.8,.5)]})
  const wood=[193,128,65],yellow=[230,191,44]
  c.background=tape(50,50,wood,wood)
  const frame=tape(50,50,yellow,wood)
  for(let y=44;y<56;y++)for(let x=14;x<34;x++)frame.data.set(yellow,4*(y*100+x))
  for(let x=60;x<85;x++)frame.data.set(yellow,4*(48*100+x))
  const markers=new Vision().detect(frame,yellowOnTurf,c)
  assert.equal(markers.length,1)
  near(markers[0].x,.505)
})
test('240 FPS check needs both sustained timing and throughput and resets across sources',()=>{
  const feed=(mediaFPS,wallFPS)=>{
    const r=new RateCheck()
    for(let i=0;i<=wallFPS*3;i++)r.add({media:i*1000/mediaFPS,now:i*1000/wallFPS,timing:'VideoFrame'})
    return r
  }
  const r=feed(240,240)
  assert.ok(r.result.near240)
  near(r.result.p95,1000/240)
  assert.equal(r.result.frames,721)
  assert.equal(feed(240,60).result.near240,false)
  assert.equal(feed(60,240).result.near240,false)
  r.add({media:3010,now:3010,timing:'mediaTime'})
  assert.equal(r.result,null)
  const noTiming=feed(240,240)
  noTiming.add({media:3010,now:3010,approximate:true})
  assert.equal(noTiming.result,null)
})
test('Irregular or repeated timestamps cannot confirm 240 FPS from requested rate alone',()=>{
  const r=new RateCheck(),stale=new RateCheck()
  for(let i=0;i<=720;i++){
    const now=i*1000/240
    r.add({media:now+i%2*2,now,timing:'VideoFrame'})
    stale.add({media:0,now,timing:'VideoFrame'})
  }
  assert.equal(stale.result,null)
  near(r.result.received,240)
  assert.equal(r.result.near240,false)
})
test('Portrait mat needs 15 cm across and 30 cm down. Normalized coordinates alone are ambiguous',()=>{
  const points=[p(.44,.4),p(.66,.4),p(.66,.65),p(.44,.65),p(.55,.52),p(.55,.82)]
  assert.ok(likelyRotated({points,width:.30,height:.15},360,640))
  assert.ok(!likelyRotated({points,width:.15,height:.30},360,640))
  assert.ok(!likelyRotated({points,width:.30,height:.15},640,360))
  assert.ok(!likelyRotated({points,width:.30,height:.30},360,640))
  near(calibrate({points,width:.15,height:.30}).world(points[5]).x,.36)
})
test('Untimed pass requires distinct forward positions, ignores stationary, reverse and off-zone movement',()=>{
  function run(xs,y=0,dt=33){
    const detector=new PreviewPass()
    return xs.filter((x,i)=>detector.update({t:i*dt,x,y,score:.9},i*dt,.075)).length
  }
  const xs=[-.10,-.04,0,.04,.08]
  assert.equal(run(xs),1)
  assert.equal(run(xs.toReversed()),0)
  assert.equal(run(xs,.08),0)
  assert.equal(run(xs,0,120),0)
  assert.equal(run([-.1,-.1,-.1,.1,.1]),0)
  assert.equal(run([-.04,-.03,0,0,0]),0)
})
test('Untimed passes remain replayable without measuring or saving a shot. Unknown video timing is excluded',()=>{
  for(const preview of [true,false]){
    const lab=new Lab()
    for(const [i,x] of [58,55,52,49,46,43].entries()){
      const t=i*33
      const row=lab.process(tape(x,53),{media:t,now:t,approximate:true},defaults,cal,t,performance.now(),false,preview)
      assert.equal(row.event,null)
    }
    assert.equal(lab.saved.filter(r=>r.pass).length,preview?1:0)
    assert.equal(lab.metrics.read().actual,null)
  }
})
test('Demo backs away to the right, accelerates and crosses the ball towards the left',()=>{
  const [address,top,before,impact,after,finish]=[0,1120,1600,1620,1640,2120].map(demoPose)
  assert.ok(top.x>address.x&&address.x>before.x&&before.x>impact.x&&impact.x>after.x&&after.x>finish.x)
  assert.ok(top.y<impact.y&&finish.y<impact.y)
  const position=p=>cal.world({x:p.x/1280,y:p.y/800})
  near(position(impact).x,0);near(position(impact).y,0)
  assert.ok(position(before).x<0&&position(after).x>0)
  near((position(after).x-position(before).x)/.04,2,.01)
})
test('Sampling guide accounts for mat inset, target direction, ball offset and real frame spacing',()=>{
  const spec={width:.30,height:.15,points:[p(.1,.1),p(.9,.1),p(.9,.9),p(.1,.9),p(.5,.5),p(.8,.5)]}
  const center=calibrate(spec)
  near(samplingGuide(center,1000/30).speed,2.16)
  near(samplingGuide(center,1000/60).speed,4.32)
  const reverse=calibrate({...spec,points:[...spec.points.slice(0,4),p(.6,.5),p(.3,.5)]})
  near(samplingGuide(reverse,20).before,.1065)
  near(samplingGuide(reverse,20).after,.1815)
  assert.equal(samplingGuide(center,null),null)
})
test('Camera negotiates a supported intermediate rate and keeps a working stream',async()=>{
  let fps=30
  const requests=[]
  const track={
    getCapabilities:()=>({frameRate:{max:240}}),
    getSettings:()=>({frameRate:fps}),
    async applyConstraints({frameRate,width}){
      requests.push([frameRate.ideal,width.ideal])
      if(frameRate.ideal>60)throw Error('Unavailable')
      fps=60
    }}
  await tryFrameRates(track,1280,240)
  assert.equal(fps,60)
  assert.deepEqual(requests,[[240,1280],[240,640],[120,1280],[120,640],[60,1280]])
  await tryFrameRates(track,1280,60)
  assert.equal(requests.length,5)
})
test('A single near-ball sighting is diagnostic only and never creates a shot',()=>{
  const lab=new Lab()
  lab.process(tape(52,53),{media:0,now:0},defaults,cal,0,performance.now())
  const after=lab.process(tape(50,40,[8,40,22]),{media:100,now:100},defaults,cal,100,performance.now())
  assert.equal(lab.brief.count,1)
  assert.ok(!after.event&&!lab.saved.length)
  lab.reset()
  assert.equal(lab.brief,null)
})
test('Perspective, known distances, axes, inverse transform',()=>{
  const spec={width:1,height:.5,points:[p(.2,.2),p(.8,.2),p(.9,.8),p(.1,.8),p(.5,.46),p(.75,.46)]}
  const {world,image}=calibrate(spec)
  near(world(spec.points[0]).x,-.5)
  near(world(spec.points[2]).y-world(spec.points[0]).y,.5)
  for(const a of spec.points){near(image(world(a)).x,a.x);near(image(world(a)).y,a.y)}
  const reverse=calibrate({...demoCal,points:[...demoCal.points.slice(0,5),p(.2,.535)]})
  near(reverse.world(p(.32,.435)).x,.32);near(reverse.world(p(.32,.435)).y,.1)
})
test('Reject reversed corners, near-singular input, bad dimensions and short aim',()=>{
  for(const points of [demoCal.points.toReversed(),Array(6).fill(p(.5,.5)),[...demoCal.points.slice(0,5),p(.52,.536)]])
    assert.throws(()=>calibrate({...demoCal,points}))
  assert.throws(()=>calibrate({...demoCal,width:0}))
})
function tape(x=40,y=50,col=[255,206,23],background=[19,76,44]){
  const data=new Uint8ClampedArray(40000)
  for(let i=0;i<data.length;i+=4)data.set(background,i)
  for(let i=x-3;i<=x+3;i++)for(let j=y-2;j<=y+2;j++)data.set(col,4*(j*100+i))
  return {data,width:100,height:100}
}
test('Tape blob, colour wrap, motion gate, no phantom masks',()=>{
  const v=new Vision(),frame=tape(),det=v.detect(frame,defaults)
  assert.equal(det.length,1);near(det[0].x,.405);assert.equal(det[0].area,35)
  assert.ok(Math.abs(sampleTape(frame,.4,.5).color-47)<3)
  assert.throws(()=>sampleTape(tape(40,50,[193,193,193]),.4,.5))
  assert.equal(v.detect(tape(20,40,[2,105,6]),defaults).length,0)
  assert.equal(v.detect(tape(50,40,[255,0,4]),{...defaults,color:1}).length,1)
  const opt={...defaults,motion:true}
  assert.equal(v.detect(frame,opt).length,0)
  assert.equal(v.detect(frame,opt).length,0)
  assert.equal(v.detect(tape(49),opt).length,1)
  assert.equal(v.detect(frame,{...defaults,tracking:false}).length,0)
})
test('Yellow, sand, black and custom tape can be sampled and tracked on green turf',()=>{
  const v=new Vision()
  for(const [color,mode] of [[[255,211,0],'color'],[[223,207,179],'color'],[[36,35,34],'black'],[[255,12,150],'color']]){
    const frame=tape(40,50,color),config={...defaults,...sampleTape(frame,.4,.5)}
    assert.equal(config.tapeMode,mode)
    const found=v.detect(frame,config)
    assert.equal(found.length,1)
    near(found[0].x,.405);near(found[0].y,.505)
    assert.equal(v.detect(tape(40,50,[8,40,22]),config).length,0)
  }
})
test('Motion gate rejects static wood matching sand tape and static dark objects',()=>{
  for(const color of [[217,192,147],[33,32,32]]){
    const grass=[21,62,34],frame=tape(40,50,color,grass),v=new Vision()
    const config={...defaults,...sampleTape(frame,.4,.5),motion:true}
    const scene=other=>{
      for(let y=40;y<45;y++)for(let x=10;x<18;x++)other.data.set(color,4*(100*y+x))
      return other
    }
    v.detect(scene(frame),config)
    assert.equal(v.detect(scene(frame),config).length,0)
    const moved=v.detect(scene(tape(62,50,color,grass)),config)
    assert.equal(moved.length,1);near(moved[0].x,.625)
  }
})
test('Calibrated turf preset excludes wood and keeps a blurred marker when the mat moves',()=>{
  const v=new Vision(),config={...defaults,...yellowOnTurf}
  const frame=tape(40,50,[65,82,45],[6,74,50])
  for(let y=35;y<55;y++)for(let x=70;x<88;x++)frame.data.set([212,164,93],4*(100*y+x))
  const rect=dx=>calibrate({width:.30,height:.15,
    points:[p(.18+dx,.29),p(.60+dx,.32),p(.62+dx,.73),p(.16+dx,.71),p(.40+dx,.5),p(.56+dx,.5)]})
  assert.deepEqual(v.detect(frame,config,null),[])
  const markers=v.detect(frame,config,rect(0))
  assert.equal(markers.length,1);near(markers[0].x,.405);assert.equal(markers[0].clipped,false)
  const shifted=v.detect(frame,config,rect(.24))
  assert.ok(shifted[0].x>.70);assert.ok(shifted[0].clipped)
  assert.ok(v.detect(frame,{...config,matOnly:false})[0].area>300)
})
test('Cropped markers are excluded when possible, flagged if essential and rejected on both edges',()=>{
  const points=[-2,-1,1,2].map(n=>({x:n*.04,y:0,t:n*5,score:.95,clipped:false}))
  const all=analyse(points,0,.075)
  assert.ok(all.valid&&all.limited)
  points[0].clipped=true
  const one=analyse(points,0,.075)
  assert.ok(one.valid&&one.limited&&one.clipped===1&&one.confidence<all.confidence)
  points[3].clipped=true
  assert.equal(analyse(points,0,.075).valid,false)
  const extra=[-1.5,1.5,1.75].map(n=>({x:n*.04,y:0,t:n*5,score:.95,clipped:false}))
  const clean=analyse([...points,...extra],0,.075)
  assert.ok(clean.valid&&!clean.limited);assert.equal(clean.count,5);near(clean.ms,8)
})
test('English formatting keeps SI distances and distinguishes left and right',()=>{
  assert.equal(defaults.unit,'km/h');assert.equal(fmt(12.3,1,' m'),'12.3 m')
  assert.equal(lateral(-2.7),'2.7 m L');assert.equal(lateral(3.6),'3.6 m R')
  assert.equal(lateral(.01),'0.0 m');assert.equal(signedAngle(2.2),'+2.2°')
  assert.equal(signedAngle(null),'–')
  assert.equal(clubs[5].name,'4 Iron')
})
test('Face requires two separated markers. Positive points right of target',()=>{
  const blob=(x,y)=>({...cal.image(p(x,y)),area:20,score:.9})
  const a=blob(0,-.03),b=blob(0,.03),options={...defaults,pair:true}
  near(track([a,b],cal,options,0).face,0)
  near(track([blob(.006,-.03),blob(-.006,.03)],cal,options,0).face,11.31,.01)
  assert.equal(track([a,b],cal,defaults,0),null)
  assert.equal(track([a,blob(0,.08)],cal,options,0),null)
  assert.equal(track([a],cal,defaults,0).face,null)
})
function passage({ms=2,fps=60,angle=0,offset=0,score=.9,start=500,s=new Swing()}={}){
  const events=[]
  for(let n=-12;n<=15;n++){
    const t=start+(n+.45)*1000/fps,d=ms*(t-start)/1000,theta=angle*Math.PI/180
    const point=Math.abs(d)>.76?null:{t,x:d*Math.cos(theta),y:offset+d*Math.sin(theta),face:1,score}
    const e=s.update(point,t)
    if(e)events.push(e)
  }
  return events
}
test('Edge fragments cannot trigger impact or block a valid swing immediately afterwards',()=>{
  const s=new Swing()
  for(const [t,x] of [[0,-.12],[4,.10],[8,.11]]){
    s.update({t,x,y:0,clipped:true,score:.8},t)
    assert.equal(s.impact,null)
    assert.equal(s.until,-Infinity)
  }
  assert.ok(passage({ms:4,s,start:350})[0].valid)
})
test('Time-based speed and path, interpolated impact, multiple swings',()=>{
  const s=new Swing()
  for(const start of [500,2200]){
    const events=passage({ms:4.7,angle:-7.3,start,s})
    assert.equal(events.length,1)
    const [e]=events
    assert.ok(e.valid);near(e.ms,4.7);near(e.path,-7.3);near(e.faceToPath,8.3);near(e.impact,start)
  }
})
test('Sparse fast swing rejected. Sufficiently sampled ideal trace accepted',()=>{
  assert.equal(passage({ms:35,fps:60})[0].valid,false)
  const [fast]=passage({ms:35,fps:240})
  assert.ok(fast.valid);near(fast.ms,35)
})
test('A rejected jump across the floor does not lock out the following swing',()=>{
  const s=new Swing()
  s.update({t:0,x:-.4,y:0,score:.8},0)
  s.update({t:33,x:.4,y:0,score:.8},33)
  const rejected=s.update(null,132)
  assert.equal(rejected.valid,false)
  const [next]=passage({ms:2.6,fps:30,s,start:600})
  assert.ok(next.valid)
  near(next.ms,2.6)
})
test('A well-sampled slow pass remains measurable at higher frame rates',()=>{
  for(const ms of [1,2,5])for(const fps of [30,60,120,240]){
    const [e]=passage({ms,fps})
    assert.ok(e?.valid,ms+' m/s at '+fps+' FPS')
    near(e.ms,ms)
  }
})
test('No shots from reverse, off-zone, slow placement, low confidence or stationary samples',()=>{
  for(const args of [{offset:.16},{ms:-1},{ms:0},{ms:.3},{score:.01}])
    assert.equal(passage(args).some(e=>e.valid),false)
})
test('Camera FPS, processing FPS, missed callbacks and p95 are distinct',()=>{
  const m=new Metrics()
  for(let i=0;i<30;i++)m.add({media:i*10,now:i*20,frames:i+(i>10?3:1),dropped:4,cost:3})
  const r=m.read()
  near(r.actual,100);near(r.processing,50);near(r.p95,10)
  assert.equal(r.missed,2);assert.equal(r.dropped,4)
})
const input={date:1234,virtual:8,physical:5,ms:38,face:0,path:0,hand:'right',source:'manual',confidence:null}
test('All 15 club profiles deterministic and plausible at reference effort',()=>{
  assert.equal(clubs.length,15)
  const ranges=clubs.map((c,virtual)=>{
    const args={...input,virtual},a=shot(args)
    assert.deepEqual(a,shot(args))
    const {carry,total,apex,time,landing,clubSpeed}=a.record
    assert.ok(carry>60&&carry<270&&carry<total&&apex>10&&apex<50&&time>3&&landing>20)
    assert.equal(clubSpeed,c.ref)
    assert.equal(a.trajectory.at(-1).z,0);assert.ok(a.trajectory.every(q=>q.z>=0))
    return carry
  })
  for(let i=1;i<ranges.length;i++)assert.ok(ranges[i]<ranges[i-1])
  assert.ok(shot({...input,ms:19,virtual:11}).record.carry<ranges[11]*.58)
  near(delivery({...input,profile:{5:40,8:34}}).clubSpeed,32.3)
})
test('Start and curvature separate, mirrored shape labels, unknown face stays null',()=>{
  const right=shot({...input,face:4,path:-2}).record,left=shot({...input,face:-4,path:2}).record
  near(right.offline,-left.offline);assert.ok(right.offline>0)
  assert.equal(right.shape,'Push Fade');assert.equal(left.shape,'Pull Draw')
  assert.equal(shot({...input,face:4,path:-2,hand:'left'}).record.shape,'Pull Draw')
  const unknown=shot({...input,path:4,face:null}).record
  assert.ok(unknown.faceAssumed);assert.equal(unknown.face,null);near(unknown.axis,0)
  for(const [direction,axis,label] of [[0,0,'Straight'],[3,0,'Push'],[-3,0,'Pull'],[0,6,'Fade'],[0,-6,'Draw'],[0,30,'Slice'],[0,-30,'Hook'],[3,-5,'Push Draw'],[-3,5,'Pull Fade']])
    assert.equal(classify({direction,axis},'right'),label)
})
test('JSON import recomputes results, deduplicates dates and rejects untrusted input',()=>{
  const obj={schema:'fairwaylab-shots-v1',rows:[{...input,shape:'<script>',carry:-10}]}
  const rows=importShots(obj,[])
  assert.equal(rows[0].shape,'Straight');assert.ok(rows[0].carry>100)
  assert.deepEqual(importShots(obj,rows),rows)
  assert.throws(()=>importShots({...obj,rows:[{...input,virtual:15}]},[]))
  assert.throws(()=>importShots({...obj,rows:[{...input,ms:Infinity}]},[]))
  near(statistics(rows).deviation,0)
  assert.equal(statistics(rows).typical,'Straight')
})
