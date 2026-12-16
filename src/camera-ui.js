import {getCamera,observe,diagnostics,Metrics,RateCheck} from './camera.js'
import {Lab} from './lab.js'
import {calibrate,distance,samplingGuide,likelyRotated,trackingWidth} from './calibration.js'
import {paintDemo,demoCal,guide} from './demo.js'
import {sampleTape} from './vision.js'
import {overlay} from './overlay.js'
import {precisionPicker} from './picker.js'
import {load,save,download,json,defaults} from './storage.js'
import {$,show,fmt,say,sources,data,tone,enableSound,speedFactor,signedAngle,lateral} from './ui.js'

export function cameraUI(options,onShot,onChange){
  const lab=new Lab(),video=$('video'),stage=$('stage')
  const frameBox=$('frame')
  const g=$('feed').getContext('2d',{alpha:false}),ink=$('ink').getContext('2d')
  const analysis=document.createElement('canvas'),cv=analysis.getContext('2d',{willReadFrequently:true})
  const copy=document.createElement('canvas'),cp=copy.getContext('2d')
  let source='idle',cal=null,calData=null,info={},stopLoop,objectURL,token=0,opening=false
  let startupTimer,previewTimer,compatibility=false,highSpeed=false,lastDraw=-Infinity
  const rateCheck=new RateCheck()
  let latest=null
  let pick='',points=[],playing=false,replay=null,lastUI=0,ended=false,remembered=false,check=null,keepSize=false
  const demoOptions={...defaults,zone:7.5}
  const opts=()=>source==='demo'?demoOptions:options
  const hasTiming=()=>['mediaTime','captureTime','VideoFrame'].includes(info.timing)
  const notice=text=>{$('notice').textContent=text;show('notice',!!text)}
  const steps=['Top left corner','Top right corner','Bottom right corner','Bottom left corner','Virtual Ball Position','Target Line']
  const tapeSteps=['First scale mark','Second scale mark','Virtual Ball Position','Target Line']
  const tapeSetup=()=>pick==='cal'&&$('calMethod').value==='tape'
  const pointLimit=()=>pick==='cal'?(tapeSetup()?4:6):pick==='ruler'?2:1
  const background=document.createElement('canvas')
  function backgroundFrame(){
    cv.drawImage(background,0,0,analysis.width,analysis.height)
    return cv.getImageData(0,0,analysis.width,analysis.height)
  }
  function setBackground(image){
    background.width=copy.width;background.height=copy.height
    background.getContext('2d').drawImage(image,0,0,background.width,background.height)
    cal.background=backgroundFrame()
  }
  function fit(){
    const ratio=g.canvas.width/g.canvas.height
    const box=stage.getBoundingClientRect()
    frameBox.style.width=Math.min(box.width,box.height*ratio)+'px'
    frameBox.style.aspectRatio=String(ratio)
  }
  new ResizeObserver(fit).observe(stage)
  function size(w,h){
    const scale=Math.min(1,1280/Math.max(w,h)),small=Math.min(1,opts().analysis/Math.max(w,h))
    for(const canvas of [g.canvas,ink.canvas]){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    }
    analysis.width=Math.round(w*small);analysis.height=Math.round(h*small)
    if(cal?.mode==='tape')cal.background=backgroundFrame()
    stage.style.aspectRatio=String(Math.max(.86,Math.min(1.95,w/h)))
    fit()
  }
  function status(){
    if(!options.tracking && source!=='demo')return 'Tracking Off'
    if(pick||replay)return 'Analysis Paused'
    if(source==='idle')return 'Start the camera in Camera Lab'
    if(source==='demo')return 'Simulated Demo'
    if(source==='camera'&&!hasTiming()){
      if(!cal)return 'Preview Only · Calibrate'
      return lab.preview.until>performance.now()?'Pass Detected · No Speed':'Pass Detection Only'
    }
    if(!cal)return 'Calibration Required'
    if(source==='file'&&!+$('slow').value)return 'Set Video Timing'
    if(!hasTiming())return 'Frame Timing Unavailable'
    if(ended)return 'End of Video'
    if(source==='file'&&video.paused)return 'Video Paused'
    return lab.swing.state
  }
  function controls(){
    const idle=source==='idle',demo=source==='demo',active=!idle&&!demo
    $('source').textContent=sources[source]
    frameBox.classList.toggle('live-preview',active&&!pick&&!replay)
    $('source').classList.toggle('live',source==='camera')
    $('start').querySelector('span').textContent=active?(source==='file'?'Close Video':'Stop Camera'):'Start Camera'
    $('start').classList.toggle('stop',active)
    $('format').textContent=info.width?info.width+' × '+info.height:''
    show('demo',(idle||demo)&&!replay&&!pick)
    $('demo').lastChild.textContent=idle?'Try Demo':ended?'Replay Demo':'Stop Demo'
    show('phase',!idle&&!pick&&!replay&&!demo)
    show('expand',!pick)
    stage.querySelector('.hud').hidden=!!pick
    show('filebar',source==='file'&&!pick&&!replay)
    show('ruler',!!cal&&active&&!pick&&!replay)
    show('measurement',!!check)
    show('tools',!pick&&!replay)
    show('backgroundTools',active&&cal?.mode==='tape'&&!pick&&!replay)
    if(cal?.mode==='tape'){
      const select=$('trackingWidth')
      const auto=trackingWidth({...options,trackingWidthCm:0})*100
      select.options[0].textContent='Auto · '+fmt(auto,0,' cm')
      for(const entry of select.options)entry.disabled=entry.value!=='0'&&+entry.value<auto
      select.value=String(options.trackingWidthCm>=auto?options.trackingWidthCm:0)
      $('widthHint').textContent='Impact Radius · '+fmt(options.zone,1,' cm')
    }
    speedDisplay(lab.last)
    show('picker',!!pick);show('playback',!!replay)
    if(pick||replay)show('samplingHint',false)
    $('ink').classList.toggle('pick',!!pick)
    $('calibrate').disabled=demo
    $('sample').disabled=demo
    for(const id of ['replay','snapshot','exportLab'])$(id).disabled=!lab.last||!!pick
    $('calStatus').textContent=cal?demo?'Demo':cal.mode==='tape'?'Tape Measure':remembered?'Restored':'Calibrated':'Not Set'
    $('calStatus').classList.toggle('good',!!cal)
    const black=opts().tapeMode==='black'
    const label=black?'Black':opts().color+'°'
    $('colorName').textContent=opts().tracking?label+(opts().pair?' · 2 markers':'')+(cal?.mode==='tape'?' · Target line':opts().matOnly?' · Mat only':''):'Off'
    $('swatch').style.background=black?'#090909':'hsl('+opts().color+' 75% 62%)'
    const requested=highSpeed?240:compatibility?30:options.fps
    show('speedCheck',(idle||source==='camera')&&!pick&&!replay)
    show('test240',idle&&!opening)
    $('request').textContent=(source==='camera'||idle?requested:'–')+' / '+fmt(info.fps,0)+' FPS'
    $('pixels').textContent=$('format').textContent||'–'
    $('cap').textContent=fmt(info.max,0,' FPS')
    $('timing').textContent=info.timing||'–'
    $('facing').textContent=({environment:'Rear Camera',user:'Front Camera'})[info.facing]||'–'
    $('exposure').textContent=fmt(info.exposure,2)
    $('phase').textContent=status()
    onChange(status())
  }
  function rateStatus(){
    if(pick||replay||!(source==='idle'||source==='camera'))return
    const result=rateCheck.result
    let title='High-speed camera',detail='Check live frame timing on the rear camera. No swing required.'
    if(opening){
      title=highSpeed?'Requesting 240 FPS…':'Opening camera…'
      detail='Allow camera access to start the live check.'
    }else if(source==='camera'){
      const label=highSpeed?'240 FPS test':'Live frame check'
      if(!hasTiming()){
        title=label+' · Timing unavailable'
        detail='The browser is not supplying frame timestamps. Try Open Video with an original slow-motion file.'
      }else if(!result){
        title=label+' · Measuring…'
        detail='Keep the camera running for 3 seconds. No swing required.'
      }else{
        title=result.near240?'Live analysis near 240 FPS':label+' · Below 240 FPS target'
        detail=fmt(result.received)+' FPS received · '+fmt(result.processed)+' FPS processed · '+
          fmt(result.p95,2,' ms')+' p95 · '+result.timing+'. '+
          (cal&&options.tracking?'Measured with tracking. ':'Calibrate and enable tracking to check under load. ')+
          (result.near240?'Check marker visibility in Replay.':'For faster swings, import a high-speed video.')
      }
    }
    $('rateTitle').textContent=title
    $('rateDetail').textContent=detail
    $('rateTitle').classList.toggle('good',!!result?.near240)
  }
  function readouts(item){
    const m=lab.metrics.read(),demo=source==='demo'
    const timed=!demo&&hasTiming()
    $('actual').textContent=timed?fmt(m.actual):'–'
    $('processing').textContent=demo?'–':fmt(m.processing)
    $('interval').textContent=timed?fmt(m.interval,1,' ms'):'–'
    const rate=source==='file'?+$('slow').value:1
    const stride=m.p95*3.5/rate
    $('stride').textContent=!timed||!m.p95||!rate?'–':fmt(stride,0,' cm')
    $('stride').classList.toggle('warn',timed&&!!rate&&stride>52)
    $('cost').textContent=fmt(m.cost,1,' ms')
    $('lag').textContent=fmt(m.lag,1,' ms')
    $('drops').textContent=fmt(m.missed,0)+' / '+fmt(m.dropped,0)
    $('objects').textContent=item?item.blobs.length+' / '+item.trail.length:'–'
    $('quality').textContent=fmt(item?.point?.score*100,0,'%')
    $('fill').style.width=(item?.point?.score||0)*100+'%'
    $('phase').textContent=status()
    speedDisplay(item)
    rateStatus()
    updateSamplingHint(m)
    if(source==='file'&&Number.isFinite(video.duration)){
      $('position').value=video.currentTime/video.duration
      $('clock').textContent=fmt(video.currentTime,2,'s')
    }
    onChange(status())
  }
  function updateSamplingHint(metrics){
    const active=source==='camera'&&options.tracking&&!pick&&!replay&&cal
    show('samplingHint',!!active)
    if(!active)return
    const {actual,p95}=metrics
    const tape=cal.mode==='tape'
    const guide=options.matOnly||tape?samplingGuide(cal,p95):null
    const target=tape?4:6
    $('samplingTitle').textContent=actual?'Live analysis · '+fmt(actual,0,' FPS'):hasTiming()?'Live analysis':'Pass detection only · No frame timing'
    let advice='A swing needs at least two marker frames on each side of the ball. Swing from point '+(target-1)+' towards point '+target+'.'
    if(!hasTiming())advice='Move the marker slowly from behind the ball towards point '+target+'. Passes can be replayed. For Club Speed and ball flight, use Open Video with a high-speed recording.'
    else if(p95>55)advice='Frame gaps exceed 55 ms. Reduce the analysis size or use Open Video.'
    else if(guide){
      const {before,after,speed}=guide
      $('samplingTitle').textContent+=' · '+fmt(100*(before+after),0,tape?' cm tracked':' cm on mat')
      advice=speed<.65||before<.035?'Place the ball closer to the center of the marked area and check the target direction.':
        'Try a slow pass below about '+fmt(speed*speedFactor(options.unit),0,' '+options.unit)+
        '. We need two marker frames on each side of the ball. For faster swings, import a high-speed recording.'
    }
    $('samplingAdvice').textContent=advice
    const brief=lab.brief
    show('shortTrack',!!brief)
    if(brief)$('shortTrack').textContent=briefText(brief)
  }
  function briefText(brief){
    if(brief.edge)return 'Tape cut off near impact. Increase Tracking Width or center the target line.'
    return 'Only '+brief.count+' marker sample'+(brief.count===1?'':'s')+' near the ball. Try a slower pass.'
  }
  function speedDisplay(item){
    const visible=!pick&&!replay&&(source!=='idle'||!!latest)
    show('clubReadout',visible)
    if(!visible)return
    // A few sightings can indicate a new attempt. Never present the previous
    // speed alongside a warning that this pass could not be measured.
    const brief=lab.brief&&hasTiming()?lab.brief:null
    const event=brief?null:latest?.event
    $('clubValue').textContent=event?.valid?fmt(event.ms*speedFactor(options.unit)):'–'
    $('clubUnit').textContent=options.unit
    let note
    if(brief)note=briefText(brief)
    else if(event?.valid){
      note=(latest.source==='demo'?'Simulated swing':'Last '+sources[latest.source].toLowerCase()+
        (event.limited?' estimate · Limited data':' estimate'))+' · '+event.count+' points'
    }else if(event)note=event.reason+' · '+event.count+(event.count===1?' point':' points')
    else if(latest?.pass)note='Pass detected without frame timing. Use Open Video for speed.'
    else if(!opts().tracking)note='Enable tracking in Settings.'
    else if(!cal)note='Calibrate to measure club speed.'
    else if(source==='file'&&!+$('slow').value)note='Set Video Timing to measure speed.'
    else if(source!=='demo'&&!hasTiming())note='Waiting for frame timing. Use Open Video if unavailable.'
    else if(item?.point?.clipped)note=cal?.mode==='tape'?'Tape cut off. Try a wider Tracking Width.':'Marker cut off. Keep the tape inside the tracking area.'
    else if(item?.point)note='Tracking tape. Swing through the ball along the arrow.'
    else if(item?.blobs.length)note=cal.mode==='tape'?'Unclear marker. Clear the area and tap Set Background.':'Unclear marker. Check the tape and tracking settings.'
    else note='Waiting for tape. Check that the green box follows it.'
    $('clubNote').textContent=note
    $('clubNote').classList.toggle('warn',!!(event&&!event.valid||event?.limited||latest?.pass||brief))
  }
  function showResult(){
    if(!latest){
      $('eventSource').textContent='No Data'
      $('eventData').innerHTML=source==='idle'?'<p>Start the camera and calibrate your mat, or try a simulated swing in the demo.</p>':
        '<p>Club Speed needs at least two tracking points on each side of the ball.</p>'
      return
    }
    if(latest.pass){
      $('eventSource').textContent='Pass Detected'
      $('eventData').innerHTML='<p>The marker crossed the impact zone. No frame timing was available, so no speed or shot was recorded.</p>'
      return
    }
    const {event,source:origin}=latest
    $('eventSource').textContent=sources[origin]+(event.valid?' · Estimated':' · Rejected')
    if(!event.valid){
      $('eventData').innerHTML='<p class="warn">'+event.reason+'. '+event.count+(event.count===1?' tracking point.':' tracking points.')+'</p>'
      return
    }
    const warning=event.limited?'<p class="warn">Limited tracking data. '+(event.clipped?
      'A marker was partly outside the tracking area.':'Only four tracking points were available.')+
      ' Treat speed and path as rough estimates.</p>':''
    $('eventData').innerHTML=warning+data({'Club Speed':fmt(event.ms*speedFactor(options.unit),1,' '+options.unit),
      'Club Path':signedAngle(event.path),'Face Angle':signedAngle(event.face),'Face to Path':signedAngle(event.faceToPath),
      'Tracking Confidence':event.confidence+'%','Marker Offset':lateral(event.offset*100,'cm'),'Tracking Points':event.count})+
      '<p>'+(origin==='demo'?'Simulated frames. Demo swings are not saved.':
        'Club Speed and Club Path are 2D estimates. '+(event.face==null?'Face Angle requires two visible markers.':'Face Angle is experimental.')+
        ' Marker Offset shows how far the tape passes left or right of the virtual ball.')+'</p>'
  }
  function idleScreen(){
    size(1280,800);paintDemo(g);guide(ink)
  }
  function reset(keepResult=false){
    if(!keepResult)latest=null
    showResult()
    lab.reset();lastUI=0;lastDraw=-Infinity;rateCheck.reset()
    ink.clearRect(0,0,ink.canvas.width,ink.canvas.height)
    controls();readouts()
  }
  function clear(keepResult=false){
    cancelDrag()
    background.width=0
    token++;opening=false;stopLoop?.();stopLoop=null
    clearTimeout(startupTimer);clearTimeout(previewTimer);compatibility=false;highSpeed=false;video.autoplay=false
    if(video.srcObject)for(const track of video.srcObject.getTracks()){track.onended=null;track.stop()}
    video.pause();video.srcObject=null;video.removeAttribute('src');video.load()
    if(objectURL)URL.revokeObjectURL(objectURL)
    objectURL=null;pick='';replay=null;cal=null;calData=null;check=null;remembered=false;ended=false;info={};source='idle'
    stage.classList.remove('big')
    reset(keepResult);idleScreen();notice('')
  }
  function tick(stamp,directFrame){
    if(pick||replay||source==='idle')return
    const start=performance.now(),demo=source==='demo'
    if(!demo){
      if(!video.videoWidth||!video.videoHeight)return
      if(video.videoWidth!==info.width||video.videoHeight!==info.height){
        info=diagnostics(video);cal=calData=check=null;size(info.width,info.height);reset()
        notice('The frame size changed. Calibrate again.')
      }
      const timing=stamp.approximate?'Approximate':stamp.timing
      if(info.timing!==timing){
        info.timing=timing
        // Never fit a swing across different clocks.
        reset()
      }
    }
    // Sample the video directly. A full-size canvas readback can cost a frame at 240 fps.
    cv.drawImage(demo?g.canvas:(directFrame??video),0,0,analysis.width,analysis.height)
    const frame=cv.getImageData(0,0,analysis.width,analysis.height)
    const t=stamp.media/(source==='file'?+$('slow').value||1:1)
    const previous=lab.swing.state
    const timed=demo||(hasTiming()&&(source!=='file'||+$('slow').value>0))
    const item=lab.process(frame,stamp,opts(),cal,t,start,timed,!timed&&source==='camera')
    if(source==='camera')rateCheck.add({...stamp,now:performance.now()})
    // Analyze every delivered frame. Bound the much slower visible overlay.
    if(!$('camera').hidden&&(source!=='camera'||stamp.now-lastDraw>=15||item.event||item.pass)){
      // Some portrait iPhone streams appear inset inside the native player.
      // Paint the camera and its markers in the same coordinates. Keep the
      // native preview underneath so it can take over if callbacks stop.
      const sync=source==='camera'&&cal&&options.tracking&&info.height>info.width
      overlay(ink,item,cal,null,opts().zone,{preview:sync?(directFrame??video):null})
      lastDraw=stamp.now
      if(sync){
        clearTimeout(previewTimer)
        previewTimer=setTimeout(()=>{
          if(!pick&&!replay)ink.clearRect(0,0,ink.canvas.width,ink.canvas.height)
        },250)
      }
    }
    if(lab.buffer.length===1)controls()
    if(item.state!==previous&&item.state==='Follow-Through')tone(options,720)
    if(item.state!==previous&&item.state==='Ready')tone(options,540)
    if(item.event||item.pass){
      latest={event:item.event,pass:item.pass,source}
      showResult()
      tone(options,item.pass?720:item.event.valid?1040:210)
      if(item.event?.valid&&!demo)onShot(item.event,source)
    }
    if(stamp.now-lastUI>150||item.event||item.pass||!lastUI){readouts(item);lastUI=stamp.now}
  }
  function startDemo(){
    clear();source='demo';calData=demoCal;cal=calibrate(calData);size(1280,800);controls();showResult()
    notice('Simulated swing. The club moves back to the right, then through the ball to the left. Select Replay to step through impact.')
    let n=0,id
    function step(){
      if(!replay){
        const media=n++*1000/60
        paintDemo(g,media);tick({media,now:performance.now()})
        if(media>=2250){ended=true;controls();readouts(lab.last);return}
      }
      id=setTimeout(step,1000/60)
    }
    stopLoop=()=>clearTimeout(id)
    step()
  }
  function fail(e){
    clear()
    say(({NotAllowedError:'Allow camera access in your browser settings, then try again.',
      NotFoundError:'No camera is available. Try opening a video.',
      NotReadableError:'Camera in use. Close other camera apps and try again.',
      NotSupportedError:'Unsupported video format. Try an H.264 MP4 file.'})[e.name]||
      (e.constructor===Error?e.message:'Could not start the camera or video. Try again or choose a different source.'))
  }
  async function begin(file,safeMode=false,test240=false){
    clear();opening=true;compatibility=safeMode;highSpeed=test240;const run=token
    show('test240',false);rateStatus()
    function stalled(){
      if(run!==token||document.hidden||pick||replay)return
      if(test240){
        clear()
        notice('The high-speed preview stalled. No rate was confirmed. Try Start Camera or Open Video.')
        return
      }
      if(!safeMode){begin(null,true);return}
      clear()
      say('No new camera frames arrived. Close FairwayLab and open the same page directly in Safari, then tap Start Camera.')
    }
    if(options.sound)enableSound()
    notice(file?'Opening video…':safeMode?'Camera stalled. Retrying at 30 FPS…':'Waiting for camera access…')
    $('start').querySelector('span').textContent='Cancel'
    try{
      video.muted=true;video.defaultMuted=true;video.playsInline=true
      if(file){
        objectURL=URL.createObjectURL(file)
        $('slow').value='0'
        video.src=objectURL
        applyPlaybackSpeed()
      }else{
        const stream=await getCamera(safeMode?{fps:30,resolution:640}:options,test240)
        if(token!==run||document.hidden){
          stream.getTracks().forEach(t=>t.stop())
          if(token===run)clear()
          return
        }
        video.autoplay=true
        frameBox.classList.add('live-preview')
        ink.clearRect(0,0,ink.canvas.width,ink.canvas.height)
        video.srcObject=stream
        const track=stream.getVideoTracks()[0]
        track.onended=()=>{clear(true);notice('Camera disconnected. Start the camera again.')}
        startupTimer=setTimeout(stalled,5000)
      }
      await video.play()
      if(token!==run)return
      clearTimeout(startupTimer)
      // Playback was explicitly started. Keep it running when switching to Driving Range.
      video.autoplay=false
      opening=false;source=file?'file':'camera'
      showResult()
      info=diagnostics(video)
      if(info.width&&info.height)size(info.width,info.height)
      controls()
      stopLoop=observe(video,tick,stalled,test240)
      if(file){video.pause();video.currentTime=0}
      notice((safeMode?'Camera restarted with a 30 FPS request. Check calibration. ':'')+
        (info.facing==='user'?'Your browser selected the front camera. ':'')+
        (options.matOnly?'Choose Calibrate to start tracking. Keep the marker inside the rectangle around impact.':
          'For yellow tape on green turf, use Settings → Tracking → Yellow Tape on Turf. For other tape, select Sample Tape. Then choose Calibrate.'))
    }catch(e){
      if(token!==run)return
      if(test240&&['OverconstrainedError','NotFoundError'].includes(e.name)){
        clear()
        $('rateTitle').textContent='240 FPS request declined'
        $('rateDetail').textContent='The browser could not open this rear camera at 235 FPS or higher. Try Start Camera for the available rate, or Open Video for high-speed footage.'
        return
      }
      fail(e)
    }
  }
  $('test240').onclick=()=>begin(null,false,true)
  $('start').onclick=()=>source==='camera'||source==='file'||opening?clear(true):begin()
  $('liveStop').onclick=()=>clear(true)
  $('demo').onclick=()=>source==='demo'&&!ended?clear():startDemo()
  $('open').onclick=()=>$('file').click()
  $('file').onchange=e=>{
    const f=e.target.files[0];e.target.value=''
    if(f)begin(f)
  }
  $('expand').onclick=()=>{stage.classList.toggle('big');fit()}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){stage.classList.remove('big');fit()}})
  window.addEventListener('pagehide',()=>clear(true))
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&(source==='camera'||(opening&&video.srcObject))){clear(true);notice('The camera stopped when the app went into the background.')}
  })
  video.onplay=()=>{ended=false;$('play').textContent='Pause'}
  video.onpause=()=>{$('play').textContent='Play';onChange(status())}
  video.onended=()=>{ended=true;controls()}
  video.onseeked=()=>{
    if(source==='file'&&!pick&&!replay){
      readouts(lab.last)
      overlay(ink,null,cal,null,options.zone)
    }
  }
  $('play').onclick=()=>{if(video.paused){if(ended)reset();video.play().catch(fail)}else video.pause()}
  $('position').oninput=e=>{
    if(!Number.isFinite(video.duration))return
    // reset() refreshes the slider from the old clock. Capture the user's seek first.
    const time=+e.target.value*video.duration
    video.pause();reset();video.currentTime=time
    readouts()
  }
  function applyPlaybackSpeed(){
    const select=$('rate')
    try{video.playbackRate=+select.value}
    catch{
      select.value=[...select.options].find(o=>+o.value===video.playbackRate)?.value||'1'
      say('This playback speed is unavailable on your device. Try a faster speed.')
    }
  }
  $('rate').onchange=applyPlaybackSpeed
  $('slow').onchange=()=>{reset();notice('Video timing updated. Replay from just before the swing.')}
  function freeze(){
    playing=source==='file'&&!video.paused
    if(playing)video.pause()
    // Only the explicit still-image tools should cover the native preview.
    if(source==='camera'||source==='file'){
      g.drawImage(video,0,0,g.canvas.width,g.canvas.height)
      frameBox.classList.remove('live-preview')
    }
    copy.width=g.canvas.width;copy.height=g.canvas.height;cp.drawImage(g.canvas,0,0)
  }
  function unfreeze(){
    cancelDrag()
    pick='';replay=null
    g.drawImage(copy,0,0);overlay(ink,null,cal,null,opts().zone)
    if(source==='camera'){lab.swing.reset();lab.vision.reset();lab.resetPass();lab.trail=[];lab.metrics=new Metrics();rateCheck.reset()}
    controls()
    if(playing&&source==='file')video.play().catch(fail)
    readouts(lab.last)
  }
  function configureMethod(){
    const tape=tapeSetup(),previous=load('cal',null)
    show('matSetup',!tape);show('tapeSetup',tape)
    $('matW').disabled=$('matH').disabled=tape
    $('refLength').disabled=!tape
    $('mark').textContent=tape?'Mark 4 Points':'Mark 6 Points'
    show('restore',!!previous&&(previous.mode==='tape')===tape&&previous.format===info.width+'x'+info.height&&source==='camera')
  }
  $('calMethod').onchange=configureMethod
  function openPick(mode){
    if(opening||source==='camera'&&video.readyState<2){notice('Wait for a live camera frame before marking points.');return}
    if(source==='idle'){say('Start the camera or open a video first. The demo has its own calibration.');return}
    freeze();pick=mode;points=[];keepSize=false
    if(mode==='cal'){
      const previous=load('cal',null)
      for(const field of $('calForm').querySelectorAll('input'))field.setCustomValidity('')
      $('safe').checked=false
      $('calMethod').value=previous?.mode==='tape'?'tape':'mat'
      $('matW').value=previous?.width?+(previous.width*100).toFixed(1):''
      $('matH').value=previous?.height?+(previous.height*100).toFixed(1):''
      $('refLength').value=previous?.length?+(previous.length*100).toFixed(1):80
      configureMethod()
      $('setup').showModal()
    }else renderPoints()
  }
  const laneWidth=()=>trackingWidth(options)
  function updateLane(){
    if(cal?.mode!=='tape'||calData.laneWidth===laneWidth())return
    calData={...calData,laneWidth:laneWidth()}
    cal={...calibrate(calData),background:cal.background}
    if(source==='camera'&&!save('cal',calData))say('The tracking area will only last for this session.')
  }
  $('trackingWidth').onchange=e=>{
    if(cal?.mode!=='tape'||pick||replay)return
    options.trackingWidthCm=+e.target.value
    if(!save('settings',options))say('The tracking width will only last for this session.')
    updateLane()
    reset()
    overlay(ink,null,cal,null,options.zone)
    notice('Tracking area updated. The impact circle stays the same. If the floor lights up, clear the view and tap Set Background.')
  }
  const currentSpec=(draft=points)=>({points:draft,format:info.width+'x'+info.height,
    ...(tapeSetup()?{mode:'tape',length:+$('refLength').value/100,laneWidth:laneWidth()}:
      {width:+$('matW').value/100,height:+$('matH').value/100})})
  const swapped=()=>!tapeSetup()&&likelyRotated(currentSpec(),info.width,info.height)
  function previewPoints(draft,index){
    let lane
    if(tapeSetup()&&draft.length===4){
      try{lane=calibrate(currentSpec(draft))}catch{ /* Validate on Save. */ }
    }
    overlay(ink,null,lane,pick==='sample'?null:draft,options.zone,{activeIndex:index,tape:tapeSetup()})
  }
  function renderPoints(){
    controls()
    $('step').textContent=pick==='sample'?'Tap the center of the tape':points.length<6?
      (points.length+1)+' / 6 · '+steps[points.length]:'Review the six points'
    $('stepInfo').textContent=pick==='sample'?'Hold and drag to aim the magnifier at the tape. Release to sample.':
      points.length===5?'Place point 6 at least 8 cm from the ball in the direction of your shot.':
      points.length===6?'Drag any point to adjust. The arrow from 5 to 6 must follow your downswing.':
      'Hold to magnify, drag to aim and release to place. Drag any marker to adjust.'
    if(tapeSetup()){
      const length=$('refLength').value
      $('step').textContent=points.length<4?(points.length+1)+' / 4 · '+tapeSteps[points.length]:'Review · '+length+' cm reference'
      $('stepInfo').textContent=['Mark the first graduation on the tape measure.',
        'Mark the graduation '+length+' cm from point 1.',
        'Place the virtual ball where the clubhead marker should cross.',
        'Mark the target direction at least 8 cm beyond the ball.',
        'Check the tracking area and the arrow from 3 to 4. Drag any point to adjust.'][points.length]
    }
    if(pick==='ruler'){
      $('step').textContent=points.length<2?(points.length+1)+' / 2 · Check Distance':
        fmt(100*distance(...points.map(cal.world)),1,' cm')
      $('stepInfo').textContent='Mark both ends of a known distance. Hold and drag either point to adjust.'
    }
    const warn=pick==='cal'&&points.length===6&&!keepSize&&swapped()
    show('sizeCheck',warn)
    if(warn){
      $('sizeNote').textContent='The long side looks reversed. Check the dimensions before saving.'
      $('swapSize').textContent='Use '+$('matH').value+' × '+$('matW').value+' cm'
      $('keepSize').textContent='Keep '+$('matW').value+' × '+$('matH').value+' cm'
    }
    if(pick==='cal'&&points.length===6)$('step').textContent='Review · '+$('matW').value+' cm across × '+$('matH').value+' cm down'
    show('commit',pick!=='sample');$('commit').disabled=warn||points.length!==pointLimit()
    show('undo',pick!=='sample');$('undo').disabled=!points.length
    previewPoints(points)
    if(!points.length)stage.scrollIntoView({block:'start'})
  }
  $('calibrate').onclick=()=>openPick('cal')
  $('ruler').onclick=()=>openPick('ruler')
  $('sample').onclick=()=>openPick('sample')
  $('setup').onclose=()=>{if(pick==='cal'&&$('setup').returnValue!=='mark')unfreeze();$('setup').returnValue=''}
  $('calForm').onsubmit=e=>{e.preventDefault();$('setup').close('mark');renderPoints()}
  $('cancel').onclick=unfreeze
  $('keepSize').onclick=()=>{keepSize=true;renderPoints()}
  $('swapSize').onclick=()=>{
    const w=$('matW').value
    $('matW').value=$('matH').value;$('matH').value=w
    renderPoints()
  }
  $('undo').onclick=()=>{points.pop();renderPoints()}
  const cancelDrag=precisionPicker({
    canvas:ink.canvas,frozen:copy,stage,lens:$('loupe'),
    selection:()=>pick&&!$('setup').open?{points,limit:pointLimit()}:null,
    preview:previewPoints,
    commit:placePoint
  })
  function placePoint(p,index){
    if(pick==='sample'){
      try{
        const sampled=sampleTape(cp.getImageData(0,0,copy.width,copy.height),p.x,p.y)
        Object.assign(options,sampled)
        options.tracking=true
        updateLane()
        if(!save('settings',options))say('The tape settings will only last for this session.')
        reset();unfreeze()
        notice(sampled.tapeMode==='black'?'Black tape selected. Check that the green box follows the tape and stays clear of shadows.':
          cal?.mode==='tape'?'Tape sampled. If the green box follows the floor, remove the club and tap Set Background.':
          'Tape sampled. Check that the green box follows the tape. If the floor also lights up, enable Require motion in Tracking.')
      }catch(err){$('stepInfo').textContent=err.constructor===Error?err.message:'Could not sample this frame. Try a different frame.'}
    }else{if(index<4)keepSize=false;points[index]=p;renderPoints()}
  }
  function applyCal(spec,reuse=false){
    try{
      const next=calibrate(spec)
      calData=spec;cal=next;remembered=reuse;check=null
      if(next.mode==='tape'){
        setBackground(copy)
        $('backgroundHelp').textContent='Remove the tape measure and club. Keep the phone still.'
      }else background.width=0
      if(source==='camera'&&!save('cal',spec))say('Calibration will only last for this session.')
      reset();unfreeze();notice(next.mode==='tape'?
        'Remove the tape measure and club, then tap Set Background. Use Check Distance to verify the scale.':
        'Calibrated. Start with a slow swing through the circle in the direction of the arrow.')
      tone(options,540)
    }catch(e){renderPoints();$('stepInfo').textContent=e.constructor===Error?e.message:'Calibration failed. Check your points.'}
  }
  $('setBackground').onclick=()=>{
    if(cal?.mode!=='tape'||pick||replay)return
    if(video.readyState<2||video.seeking){
      $('backgroundHelp').textContent='Wait for a clear frame, then tap Set Background again.'
      return
    }
    setBackground(video)
    reset()
    $('backgroundHelp').textContent='Background updated. Repeat with an empty view if the floor lights up.'
    notice('Background updated. Check that the green box follows only the tape on the club.')
  }
  $('commit').onclick=()=>{
    if(pick==='ruler'){
      check={points,metres:distance(...points.map(cal.world))}
      $('measurement').textContent='Measured Distance · '+fmt(100*check.metres,1,' cm')
      unfreeze()
    }else applyCal(currentSpec())
  }
  $('restore').onclick=()=>{
    if(!$('calForm').reportValidity())return
    points=load('cal').points
    $('setup').close('mark')
    if(swapped()){renderPoints();stage.scrollIntoView({block:'start'});return}
    applyCal(currentSpec(),true)
  }
  function replayAt(i){
    const index=Math.max(0,Math.min(replay.length-1,i))
    $('scrub').value=index
    const item=replay[index],f=item.frame
    cv.putImageData(f,0,0);g.drawImage(analysis,0,0,g.canvas.width,g.canvas.height)
    overlay(ink,item,cal,null,opts().zone)
    const timeLabel=item.timed?fmt(item.t-replay[0].t,1,' ms'):'Untimed'
    $('frameInfo').textContent=(index+1)+'/'+replay.length+' · '+timeLabel+' · '+item.state
    $('prev').disabled=index===0;$('next').disabled=index===replay.length-1
    readouts(item)
  }
  function chooseClip(passage){
    replay=passage?lab.saved:lab.buffer
    show('replayChoice',!!lab.saved.length)
    $('usePassage').classList.toggle('selected',passage)
    $('useLatest').classList.toggle('selected',!passage)
    controls();$('scrub').max=replay.length-1
    const crossing=replay.findIndex(r=>r.state==='Follow-Through'||r.pass)
    replayAt(crossing>=0?crossing:replay.length-1)
  }
  $('replay').onclick=()=>{freeze();chooseClip(!!lab.saved.length)}
  $('usePassage').onclick=()=>chooseClip(true)
  $('useLatest').onclick=()=>chooseClip(false)
  $('scrub').oninput=e=>replayAt(+e.target.value)
  $('prev').onclick=()=>replayAt(+$('scrub').value-1)
  $('next').onclick=()=>replayAt(+$('scrub').value+1)
  $('closeReplay').onclick=unfreeze
  $('snapshot').onclick=$('shotFrame').onclick=()=>{
    const image=document.createElement('canvas')
    image.width=g.canvas.width;image.height=g.canvas.height
    const context=image.getContext('2d')
    const live=(source==='camera'||source==='file')&&!replay&&!pick
    context.drawImage(live?video:g.canvas,0,0,image.width,image.height)
    context.drawImage(ink.canvas,0,0)
    image.toBlob(blob=>blob?download(blob,'FairwayLab-'+source+'-'+Date.now()+'.png'):say('Could not save this frame.'))
  }
  $('exportLab').onclick=()=>json({schema:'fairwaylab-lab-v1',source,options:opts(),info,compatibility,highSpeed,rateCheck:rateCheck.result,
    calibration:calData,check,metrics:source==='demo'?null:lab.metrics.read(),
    slowFactor:source==='file'?+$('slow').value:null,
    frames:(replay??(lab.saved.length?lab.saved:lab.buffer)).map(({frame,trail,...row})=>row)},'FairwayLab-test-'+Date.now())
  clear()
  return {status,source:()=>source,refresh(restart){
    if(source==='camera'&&restart)return begin()
    if(replay||pick)unfreeze()
    if(source==='demo')return clear()
    if(source==='idle'){controls();showResult();return}
    updateLane()
    size(info.width,info.height);reset()
    overlay(ink,null,cal,null,options.zone)
  },fit}
}
