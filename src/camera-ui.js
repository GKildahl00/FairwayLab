import {getCamera,observe,diagnostics,Metrics} from './camera.js'
import {Lab} from './lab.js'
import {calibrate,distance,samplingGuide,likelyRotated} from './calibration.js'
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
  let startupTimer,compatibility=false
  let pick='',points=[],playing=false,replay=null,lastUI=0,ended=false,remembered=false,check=null,keepSize=false
  const demoOptions={...defaults,zone:7.5}
  const opts=()=>source==='demo'?demoOptions:options
  const hasTiming=()=>['mediaTime','captureTime','VideoFrame'].includes(info.timing)
  const notice=text=>{$('notice').textContent=text;show('notice',!!text)}
  const steps=['Top left corner','Top right corner','Bottom right corner','Bottom left corner','Virtual Ball Position','Target Line']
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
    stage.style.aspectRatio=String(Math.max(.86,Math.min(1.95,w/h)))
    fit()
  }
  function status(){
    if(!options.tracking && source!=='demo')return 'Tracking Off'
    if(pick||replay)return 'Analysis Paused'
    if(source==='idle')return 'Start the camera in Camera Lab'
    if(source==='demo')return 'Simulated Demo'
    if(source==='camera'&&!hasTiming()){
      if(!cal)return 'Preview Only · Calibrate Mat'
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
    show('picker',!!pick);show('playback',!!replay)
    if(pick||replay)show('samplingHint',false)
    $('ink').classList.toggle('pick',!!pick)
    $('calibrate').disabled=demo
    $('sample').disabled=demo
    for(const id of ['replay','snapshot','exportLab'])$(id).disabled=!lab.last||!!pick
    $('calStatus').textContent=cal?demo?'Demo':remembered?'Restored':'Calibrated':'Not Set'
    $('calStatus').classList.toggle('good',!!cal)
    const black=opts().tapeMode==='black'
    const label=black?'Black':opts().color+'°'
    $('colorName').textContent=opts().tracking?label+(opts().pair?' · 2 markers':'')+(opts().matOnly?' · Mat only':''):'Off'
    $('swatch').style.background=black?'#090909':'hsl('+opts().color+' 75% 62%)'
    const requested=compatibility?30:options.fps
    $('request').textContent=(source==='camera'||idle?requested:'–')+' / '+fmt(info.fps,0)+' FPS'
    $('pixels').textContent=$('format').textContent||'–'
    $('cap').textContent=fmt(info.max,0,' FPS')
    $('timing').textContent=info.timing||'–'
    $('facing').textContent=({environment:'Rear Camera',user:'Front Camera'})[info.facing]||'–'
    $('exposure').textContent=fmt(info.exposure,2)
    $('phase').textContent=status()
    onChange(status())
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
    const guide=options.matOnly?samplingGuide(cal,p95):null
    $('samplingTitle').textContent=actual?'Live analysis · '+fmt(actual,0,' FPS'):hasTiming()?'Live analysis':'Pass detection only · No frame timing'
    let advice='A swing needs at least two marker frames on each side of the ball. Swing from point 5 towards point 6.'
    if(!hasTiming())advice='Move the tape slowly from behind the ball towards point 6. Passes can be replayed. For Club Speed and ball flight, use Open Video with a high-speed recording.'
    else if(p95>55)advice='Frame gaps exceed 55 ms. Reduce the analysis size or use Open Video.'
    else if(guide){
      const {before,after,speed}=guide
      $('samplingTitle').textContent+=' · '+fmt(100*(before+after),0,' cm on mat')
      advice=speed<.65||before<.035?'Place the ball closer to the center of the marked area and check the target direction.':
        'Try a slow pass below about '+fmt(speed*speedFactor(options.unit),0,' '+options.unit)+
        '. We need two marker frames on each side of the ball. For faster swings, import a high-speed recording.'
    }
    $('samplingAdvice').textContent=advice
    const brief=lab.brief
    show('shortTrack',!!brief)
    if(brief)$('shortTrack').textContent='Only '+brief.count+' marker sample'+(brief.count===1?'':'s')+
      ' near the ball. Try a slower pass.'
  }
  function result(event){
    $('eventSource').textContent=sources[source]+(event.valid?' · Estimated':' · Rejected')
    if(!event.valid){
      $('eventData').innerHTML='<p class="warn">'+event.reason+'. '+event.count+(event.count===1?' tracking point.':' tracking points.')+'</p>'
      tone(options,210);return
    }
    const warning=event.limited?'<p class="warn">Limited tracking data. '+(event.clipped?
      'A marker was partly outside the calibrated mat.':'Only four tracking points were available.')+
      ' Treat speed and path as rough estimates.</p>':''
    $('eventData').innerHTML=warning+data({'Club Speed':fmt(event.ms*speedFactor(options.unit),1,' '+options.unit),
      'Club Path':signedAngle(event.path),'Face Angle':signedAngle(event.face),'Face to Path':signedAngle(event.faceToPath),
      'Tracking Confidence':event.confidence+'%','Marker Offset':lateral(event.offset*100,'cm'),'Tracking Points':event.count})+
      '<p>'+(source==='demo'?'Simulated frames. Demo swings are not saved.':
        'Club Speed and Club Path are 2D estimates. '+(event.face==null?'Face Angle requires two visible markers.':'Face Angle is experimental.')+
        ' Marker Offset shows how far the tape passes left or right of the virtual ball.')+'</p>'
    tone(options,1040)
    if(source!=='demo')onShot(event,source)
  }
  function idleScreen(){
    size(1280,800);paintDemo(g);guide(ink)
  }
  function reset(){
    lab.reset();lastUI=0
    ink.clearRect(0,0,ink.canvas.width,ink.canvas.height)
    controls();readouts()
  }
  function clear(){
    cancelDrag()
    token++;opening=false;stopLoop?.();stopLoop=null
    clearTimeout(startupTimer);compatibility=false;video.autoplay=false
    if(video.srcObject)for(const track of video.srcObject.getTracks()){track.onended=null;track.stop()}
    video.pause();video.srcObject=null;video.removeAttribute('src');video.load()
    if(objectURL)URL.revokeObjectURL(objectURL)
    objectURL=null;pick='';replay=null;cal=null;calData=null;check=null;remembered=false;ended=false;info={};source='idle'
    stage.classList.remove('big')
    $('eventSource').textContent='No Data'
    $('eventData').innerHTML='<p>Start the camera and calibrate your mat, or try a simulated swing in the demo.</p>'
    reset();idleScreen();notice('')
  }
  function tick(stamp,directFrame){
    if(pick||replay||source==='idle')return
    const start=performance.now(),demo=source==='demo'
    if(!demo){
      if(!video.videoWidth||!video.videoHeight)return
      if(video.videoWidth!==info.width||video.videoHeight!==info.height){
        info=diagnostics(video);size(info.width,info.height);cal=calData=check=null;reset()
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
    // Keep measuring on Driving Range without drawing a second, invisible view.
    if(!$('camera').hidden)overlay(ink,item,cal,null,opts().zone)
    if(lab.buffer.length===1)controls()
    if(item.state!==previous&&item.state==='Follow-Through')tone(options,720)
    if(item.state!==previous&&item.state==='Ready')tone(options,540)
    if(item.event)result(item.event)
    if(item.pass){
      $('eventSource').textContent='Pass Detected'
      $('eventData').innerHTML='<p>The marker crossed the impact zone. No frame timing was available, so no speed or shot was recorded. Select Replay to review the pass.</p>'
      tone(options,720)
    }
    if(stamp.now-lastUI>150||item.event||item.pass||!lastUI){readouts(item);lastUI=stamp.now}
  }
  function startDemo(){
    clear();source='demo';calData=demoCal;cal=calibrate(calData);size(1280,800);controls()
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
  async function begin(file,safeMode=false){
    clear();opening=true;compatibility=safeMode;const run=token
    function stalled(){
      if(run!==token||document.hidden||pick||replay)return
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
        const stream=await getCamera(safeMode?{fps:30,resolution:640}:options)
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
        track.onended=()=>{clear();notice('Camera disconnected. Start the camera again.')}
        startupTimer=setTimeout(stalled,5000)
      }
      await video.play()
      if(token!==run)return
      clearTimeout(startupTimer)
      // Playback was explicitly started. Keep it running when switching to Driving Range.
      video.autoplay=false
      opening=false;source=file?'file':'camera'
      $('eventData').innerHTML='<p>After calibration, swing through the impact zone.</p>'
      info=diagnostics(video)
      if(info.width&&info.height)size(info.width,info.height)
      controls()
      stopLoop=observe(video,tick,stalled)
      if(file){video.pause();video.currentTime=0}
      notice((safeMode?'Camera restarted with a 30 FPS request. Check calibration. ':'')+
        (info.facing==='user'?'Your browser selected the front camera. ':'')+
        (options.matOnly?'Calibrate the mat to start tracking. Keep the marker inside the rectangle around impact.':
          'For yellow tape on green turf, use Settings → Tracking → Yellow Tape on Turf. For other tape, select Sample Tape. Then calibrate the mat.'))
    }catch(e){if(token===run)fail(e)}
  }
  $('start').onclick=()=>source==='camera'||source==='file'||opening?clear():begin()
  $('liveStop').onclick=clear
  $('demo').onclick=()=>source==='demo'&&!ended?clear():startDemo()
  $('open').onclick=()=>$('file').click()
  $('file').onchange=e=>{
    const f=e.target.files[0];e.target.value=''
    if(f)begin(f)
  }
  $('expand').onclick=()=>{stage.classList.toggle('big');fit()}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){stage.classList.remove('big');fit()}})
  window.addEventListener('pagehide',clear)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&(source==='camera'||(opening&&video.srcObject))){clear();notice('The camera stopped when the app went into the background.')}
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
    if(source==='camera'){lab.swing.reset();lab.vision.reset();lab.resetPass();lab.trail=[];lab.metrics=new Metrics()}
    controls()
    if(playing&&source==='file')video.play().catch(fail)
    readouts(lab.last)
  }
  function openPick(mode){
    if(opening||source==='camera'&&video.readyState<2){notice('Wait for a live camera frame before marking points.');return}
    if(source==='idle'){say('Start the camera or open a video first. The demo has its own calibration.');return}
    freeze();pick=mode;points=[];keepSize=false
    if(mode==='cal'){
      const previous=load('cal',null)
      for(const field of $('calForm').querySelectorAll('input'))field.setCustomValidity('')
      $('safe').checked=false
      $('matW').value=previous?+(previous.width*100).toFixed(1):''
      $('matH').value=previous?+(previous.height*100).toFixed(1):''
      show('restore',!!previous && previous.format===info.width+'x'+info.height&&source==='camera')
      $('setup').showModal()
    }else renderPoints()
  }
  const currentSpec=()=>({points,width:+$('matW').value/100,height:+$('matH').value/100,format:info.width+'x'+info.height})
  const swapped=()=>likelyRotated(currentSpec(),info.width,info.height)
  function renderPoints(){
    controls()
    $('step').textContent=pick==='sample'?'Tap the center of the tape':points.length<6?
      (points.length+1)+' / 6 · '+steps[points.length]:'Review the six points'
    $('stepInfo').textContent=pick==='sample'?'Hold and drag to aim the magnifier at the tape. Release to sample.':
      points.length===5?'Place point 6 at least 8 cm from the ball in the direction of your shot.':
      points.length===6?'Drag any point to adjust. The arrow from 5 to 6 must follow your downswing.':
      'Hold to magnify, drag to aim and release to place. Drag any marker to adjust.'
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
    show('commit',pick!=='sample');$('commit').disabled=warn||points.length!==(pick==='ruler'?2:6)
    show('undo',pick!=='sample');$('undo').disabled=!points.length
    overlay(ink,null,null,points,options.zone)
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
    selection:()=>pick&&!$('setup').open?{points,limit:pick==='cal'?6:pick==='ruler'?2:1}:null,
    preview:(draft,index)=>overlay(ink,null,null,pick==='sample'?null:draft,options.zone,index),
    commit:placePoint
  })
  function placePoint(p,index){
    if(pick==='sample'){
      try{
        const sampled=sampleTape(cp.getImageData(0,0,copy.width,copy.height),p.x,p.y)
        Object.assign(options,sampled)
        options.tracking=true
        if(!save('settings',options))say('The tape settings will only last for this session.')
        reset();unfreeze()
        notice(sampled.tapeMode==='black'?'Black tape selected. Check that the green box follows the tape and stays clear of shadows.':
          'Tape sampled. Check that the green box follows the tape. If the floor also lights up, enable Require motion in Tracking.')
      }catch(err){$('stepInfo').textContent=err.constructor===Error?err.message:'Could not sample this frame. Try a different frame.'}
    }else{if(index<4)keepSize=false;points[index]=p;renderPoints()}
  }
  function applyCal(spec,reuse=false){
    try{
      const next=calibrate(spec)
      calData=spec;cal=next;remembered=reuse;check=null
      if(source==='camera'&&!save('cal',spec))say('Calibration will only last for this session.')
      reset();unfreeze();notice('Calibrated. Start with a slow swing through the circle in the direction of the arrow.')
      tone(options,540)
    }catch(e){$('stepInfo').textContent=e.constructor===Error?e.message:'Calibration failed. Mark the six points again.'}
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
    $('frameInfo').textContent=(index+1)+'/'+replay.length+' · '+fmt(item.t-replay[0].t,1,' ms')+' · '+item.state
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
  $('exportLab').onclick=()=>json({schema:'fairwaylab-lab-v1',source,options:opts(),info,
    calibration:calData,check,metrics:source==='demo'?null:lab.metrics.read(),
    slowFactor:source==='file'?+$('slow').value:null,
    frames:(replay??(lab.saved.length?lab.saved:lab.buffer)).map(({frame,trail,...row})=>row)},'FairwayLab-test-'+Date.now())
  clear()
  return {status,source:()=>source,refresh(restart){
    if(source==='camera'&&restart)return begin()
    if(replay||pick)unfreeze()
    if(source==='demo')return clear()
    if(source==='idle'){controls();return}
    size(info.width,info.height);reset()
  },fit}
}
