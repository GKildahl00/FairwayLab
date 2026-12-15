import {getCamera,observe,diagnostics,Metrics} from './camera.js'
import {Lab} from './lab.js'
import {calibrate,distance} from './calibration.js'
import {paintDemo,demoCal,guide} from './demo.js'
import {sampleHue} from './vision.js'
import {overlay} from './overlay.js'
import {load,save,download,json,defaults} from './storage.js'
import {$,show,fmt,say,sources,data,tone,enableSound,speedFactor} from './ui.js'

export function cameraUI(options,onShot,onChange){
  const lab=new Lab(),video=$('video'),stage=$('stage')
  const g=$('feed').getContext('2d',{alpha:false}),ink=$('ink').getContext('2d')
  const analysis=document.createElement('canvas'),cv=analysis.getContext('2d',{willReadFrequently:true})
  const copy=document.createElement('canvas'),cp=copy.getContext('2d')
  let source='idle',cal=null,calData=null,info={},stopLoop,objectURL,token=0
  let pick='',points=[],playing=false,replay=null,lastUI=0,ended=false,remembered=false,check=null
  const demoOptions={...defaults,zone:7.5}
  const opts=()=>source==='demo'?demoOptions:options
  const notice=text=>{$('notice').textContent=text;show('notice',!!text)}
  const steps=['Øverste venstre hjørne','Øverste højre hjørne','Nederste højre hjørne','Nederste venstre hjørne','Virtuel bold','Målretning']
  function fit(){
    const ratio=g.canvas.width/g.canvas.height
    const box=stage.getBoundingClientRect()
    $('frame').style.width=Math.min(box.width,box.height*ratio)+'px'
    $('frame').style.aspectRatio=String(ratio)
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
    if(!options.tracking && source!=='demo')return 'Sporing er slået fra'
    if(pick||replay)return 'Analysen er sat på pause'
    if(source==='idle')return 'Start kameraet i Camera Lab'
    if(source==='demo')return 'Syntetisk demo'
    if(!cal)return 'Mangler kalibrering'
    if(source==='file'&&!+$('slow').value)return 'Angiv filens tidsbase'
    if(info.timing!=='mediaTime')return 'Billedtider er ikke tilgængelige'
    if(ended)return 'Video slut'
    if(source==='file'&&video.paused)return 'Video på pause'
    return lab.swing.state
  }
  function controls(){
    const idle=source==='idle',demo=source==='demo',active=!idle&&!demo
    $('source').textContent=sources[source]
    $('source').classList.toggle('live',source==='camera')
    $('start').querySelector('span').textContent=active?(source==='file'?'Luk video':'Stop kamera'):'Start kamera'
    $('start').classList.toggle('stop',active)
    $('format').textContent=info.width?info.width+' × '+info.height:''
    show('demo',(idle||demo)&&!replay&&!pick)
    $('demo').lastChild.textContent=idle?'Prøv demo':ended?'Gentag demo':'Stop demo'
    show('phase',!idle&&!pick&&!replay&&!demo)
    show('expand',!pick)
    stage.querySelector('.hud').hidden=!!pick
    show('filebar',source==='file'&&!pick&&!replay)
    show('ruler',!!cal&&active&&!pick&&!replay)
    show('measurement',!!check)
    show('tools',!pick&&!replay)
    show('picker',!!pick);show('playback',!!replay)
    $('ink').classList.toggle('pick',!!pick)
    $('calibrate').disabled=demo
    $('sample').disabled=demo
    for(const id of ['replay','snapshot','exportLab'])$(id).disabled=!lab.last||!!pick
    $('calStatus').textContent=cal?demo?'Demo':remembered?'Genbrugt':'Kalibreret':'Mangler'
    $('calStatus').classList.toggle('good',!!cal)
    $('colorName').textContent=opts().tracking?opts().color+'°'+(opts().pair?' · 2 mærker':''):'Fra'
    $('swatch').style.background='hsl('+opts().color+' 95% 56%)'
    $('request').textContent=(source==='camera'||idle?options.fps:'–')+' / '+fmt(info.fps,0)+' FPS'
    $('pixels').textContent=$('format').textContent||'–'
    $('cap').textContent=fmt(info.max,0,' FPS')
    $('timing').textContent=info.timing||'–'
    $('facing').textContent=({environment:'Bagkamera',user:'Frontkamera'})[info.facing]||'–'
    $('exposure').textContent=fmt(info.exposure,2)
    $('phase').textContent=status()
    onChange(status())
  }
  function readouts(item){
    const m=lab.metrics.read(),demo=source==='demo'
    $('actual').textContent=demo?'–':fmt(m.actual)
    $('processing').textContent=demo?'–':fmt(m.processing)
    $('interval').textContent=demo?'–':fmt(m.interval,1,' ms')
    const rate=source==='file'?+$('slow').value:1
    const stride=m.p95*3.5/rate
    $('stride').textContent=demo||!m.p95||!rate?'–':fmt(stride,0,' cm')
    $('stride').classList.toggle('warn',!demo&&!!rate&&stride>52)
    $('cost').textContent=fmt(m.cost,1,' ms')
    $('lag').textContent=fmt(m.lag,1,' ms')
    $('drops').textContent=fmt(m.missed,0)+' / '+fmt(m.dropped,0)
    $('objects').textContent=item?item.blobs.length+' / '+item.trail.length:'–'
    $('quality').textContent=fmt(item?.point?.score*100,0,' %')
    $('fill').style.width=(item?.point?.score||0)*100+'%'
    $('phase').textContent=status()
    if(source==='file'&&Number.isFinite(video.duration)){
      $('position').value=video.currentTime/video.duration
      $('clock').textContent=fmt(video.currentTime,2,'s')
    }
    onChange(status())
  }
  function result(event){
    $('eventSource').textContent=sources[source]+(event.valid?' · estimat':' · afvist')
    if(!event.valid){
      $('eventData').innerHTML='<p class="warn">'+event.reason+'. '+event.count+' punkter.</p>'
      tone(options,210);return
    }
    $('eventData').innerHTML=data({'Fart i planet':fmt(event.ms*speedFactor(options.unit),1,' '+options.unit),
      'Køllebane':fmt(event.path,1,'°'),'Slagflade · forsøg':fmt(event.face,1,'°'),'Sporkvalitet':event.confidence+' %',
      'Afvigelse':fmt(event.offset*100,1,' cm'),'Punkter':event.count})+
      '<p>'+(source==='demo'?'Syntetiske billeder. Demoen gemmes ikke.':'2D-estimat fra markørens bevægelse. Højde og træf er ukendte.')+'</p>'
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
    token++;stopLoop?.();stopLoop=null
    if(video.srcObject)for(const track of video.srcObject.getTracks()){track.onended=null;track.stop()}
    video.pause();video.srcObject=null;video.removeAttribute('src');video.load()
    if(objectURL)URL.revokeObjectURL(objectURL)
    objectURL=null;pick='';replay=null;cal=null;calData=null;check=null;remembered=false;ended=false;info={};source='idle'
    stage.classList.remove('big')
    $('eventSource').textContent='Ingen data'
    $('eventData').innerHTML='<p>Start kameraet og kalibrer, eller prøv et syntetisk sving med demoen.</p>'
    reset();idleScreen();notice('')
  }
  function tick(stamp){
    if(pick||replay||source==='idle')return
    const start=performance.now(),demo=source==='demo'
    if(!demo){
      if(video.videoWidth!==info.width||video.videoHeight!==info.height){
        info=diagnostics(video);size(info.width,info.height);cal=calData=check=null;reset()
        notice('Billedformatet er ændret. Kalibrer igen.')
      }
      g.drawImage(video,0,0,g.canvas.width,g.canvas.height)
    }
    cv.drawImage(g.canvas,0,0,analysis.width,analysis.height)
    const frame=cv.getImageData(0,0,analysis.width,analysis.height)
    const t=stamp.media/(source==='file'?+$('slow').value||1:1)
    const previous=lab.swing.state
    const timed=demo||(info.timing==='mediaTime'&&(source!=='file'||+$('slow').value>0))
    const item=lab.process(frame,stamp,opts(),cal,t,start,timed)
    overlay(ink,item,cal,null,opts().zone)
    if(lab.buffer.length===1)controls()
    if(item.state!==previous&&item.state==='Gennemsving')tone(options,720)
    if(item.state!==previous&&item.state==='Klar')tone(options,540)
    if(item.event)result(item.event)
    if(stamp.now-lastUI>150||item.event||!lastUI){readouts(item);lastUI=stamp.now}
  }
  function startDemo(){
    clear();source='demo';calData=demoCal;cal=calibrate(calData);size(1280,800);controls()
    notice('Demo med syntetisk tid og automatisk kalibrering. Brug Replay til at se hvert billede.')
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
    say(({NotAllowedError:'Tillad kameraet i browserens webstedsindstillinger, og start igen.',
      NotFoundError:'Intet tilgængeligt kamera. Prøv en lokal video.',
      NotReadableError:'Kameraet er optaget. Luk andre kameraapps og prøv igen.',
      NotSupportedError:'Videoformatet understøttes ikke. Prøv MP4 med H.264.'})[e.name]||e.message)
  }
  async function begin(file){
    clear();const run=token
    if(options.sound)enableSound()
    notice(file?'Åbner video …':'Venter på kameraadgang …')
    $('start').querySelector('span').textContent='Annuller'
    try{
      if(file){
        objectURL=URL.createObjectURL(file)
        $('slow').value='0'
        video.src=objectURL
        video.playbackRate=+$('rate').value
      }else{
        const stream=await getCamera(options)
        if(token!==run){stream.getTracks().forEach(t=>t.stop());return}
        video.srcObject=stream
        stream.getVideoTracks()[0].onended=()=>{clear();notice('Kameraforbindelsen sluttede. Start igen.')}
      }
      await video.play()
      if(token!==run)return
      source=file?'file':'camera'
      $('eventData').innerHTML='<p>Afventer en passage gennem impactzonen efter kalibrering.</p>'
      info=diagnostics(video)
      size(info.width,info.height);controls()
      stopLoop=observe(video,tick)
      if(file){
        video.pause();video.currentTime=0
        g.drawImage(video,0,0,g.canvas.width,g.canvas.height)
      }
      notice((info.facing==='user'?'Frontkamera valgt af browseren. ':'')+'Markér køllen med pink tape. Kalibrer opstillingen, og vælg tapens farve i billedet.')
    }catch(e){if(token===run)fail(e)}
  }
  $('start').onclick=()=>source==='camera'||source==='file'||$('start').textContent.includes('Annuller')?clear():begin()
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
    if(document.hidden&&source==='camera'){clear();notice('Kameraet stoppede, da appen gik i baggrunden.')}
  })
  video.onplay=()=>{ended=false;$('play').textContent='Pause'}
  video.onpause=()=>{$('play').textContent='Afspil';onChange(status())}
  video.onended=()=>{ended=true;controls()}
  video.onseeked=()=>{
    if(source==='file'&&!pick&&!replay){
      g.drawImage(video,0,0,g.canvas.width,g.canvas.height);readouts(lab.last)
      overlay(ink,null,cal,null,options.zone)
    }
  }
  $('play').onclick=()=>{if(video.paused){if(ended)reset();video.play().catch(fail)}else video.pause()}
  $('position').oninput=e=>{if(Number.isFinite(video.duration)){video.pause();reset();video.currentTime=e.target.value*video.duration}}
  $('rate').onchange=e=>{video.playbackRate=+e.target.value}
  $('slow').onchange=()=>{reset();notice('Tidsbase valgt. Afspil passagen fra før svinget.')}
  function freeze(){
    playing=source==='file'&&!video.paused
    if(playing)video.pause()
    copy.width=g.canvas.width;copy.height=g.canvas.height;cp.drawImage(g.canvas,0,0)
  }
  function unfreeze(){
    pick='';replay=null
    g.drawImage(copy,0,0);overlay(ink,null,cal,null,opts().zone)
    if(source==='camera'){lab.swing.reset();lab.vision.reset();lab.trail=[];lab.metrics=new Metrics()}
    controls()
    if(playing&&source==='file')video.play().catch(fail)
    readouts(lab.last)
  }
  function openPick(mode){
    if(source==='idle'){say('Start kameraet eller åbn en video først. Demoen har sin egen kalibrering.');return}
    freeze();pick=mode;points=[]
    if(mode==='cal'){
      const previous=load('cal',null)
      $('safe').checked=false
      $('matW').value=previous?+(previous.width*100).toFixed(1):''
      $('matH').value=previous?+(previous.height*100).toFixed(1):''
      show('restore',!!previous && previous.format===info.width+'x'+info.height&&source==='camera')
      $('setup').showModal()
    }else renderPoints()
  }
  function renderPoints(){
    controls()
    $('step').textContent=pick==='sample'?'Tryk midt på tapen':points.length<6?
      (points.length+1)+' / 6 · '+steps[points.length]:'Kontrollér punkterne'
    $('stepInfo').textContent=pick==='sample'?'Billedet er frosset. Brug et tydeligt, farvet mærke.':
      points.length===5?'Tryk i slagretningen, mindst 8 cm fra bolden.':
      points.length===6?'Målretningen går fra 5 til 6.':'Tryk på billedet for at markere punktet.'
    if(pick==='ruler'){
      $('step').textContent=points.length<2?(points.length+1)+' / 2 · Kontrollér afstanden':
        fmt(100*distance(...points.map(cal.world)),1,' cm')
      $('stepInfo').textContent='Markér enderne af en kendt strækning på måtten, og sammenlign med dit målebånd.'
    }
    show('commit',pick!=='sample');$('commit').disabled=points.length!==(pick==='ruler'?2:6)
    show('undo',pick!=='sample');$('undo').disabled=!points.length
    overlay(ink,null,null,points,options.zone)
    stage.scrollIntoView({block:'start'})
  }
  $('calibrate').onclick=()=>openPick('cal')
  $('ruler').onclick=()=>openPick('ruler')
  $('sample').onclick=()=>openPick('sample')
  $('setup').onclose=()=>{if(pick==='cal'&&$('setup').returnValue!=='mark')unfreeze();$('setup').returnValue=''}
  $('calForm').onsubmit=e=>{e.preventDefault();$('setup').close('mark');renderPoints()}
  $('cancel').onclick=unfreeze
  $('undo').onclick=()=>{points.pop();renderPoints()}
  $('ink').onclick=e=>{
    if(!pick)return
    const box=ink.canvas.getBoundingClientRect()
    const p={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height}
    if(pick==='sample'){
      try{
        options.color=sampleHue(cp.getImageData(0,0,copy.width,copy.height),p.x,p.y)
        options.tracking=true
        if(!save('settings',options))say('Farven gælder kun i denne session.')
        reset();unfreeze();notice('Farve valgt. Kontrollér den grønne ramme omkring tapen.')
      }catch(err){$('stepInfo').textContent=err.message}
    }else if(points.length<(pick==='ruler'?2:6)){points.push(p);renderPoints()}
  }
  function applyCal(spec,reuse=false){
    try{
      const next=calibrate(spec)
      calData=spec;cal=next;remembered=reuse;check=null
      if(source==='camera'&&!save('cal',spec))say('Kalibrering gælder kun i denne session.')
      reset();unfreeze();notice('Kalibreret. Start med en langsom passage gennem cirklen mod pilen.')
      tone(options,540)
    }catch(e){$('stepInfo').textContent=e.message}
  }
  $('commit').onclick=()=>{
    if(pick==='ruler'){
      check={points,metres:distance(...points.map(cal.world))}
      $('measurement').textContent='Kontrolmål · '+fmt(100*check.metres,1,' cm')
      unfreeze()
    }else applyCal({points,width:+$('matW').value/100,height:+$('matH').value/100,format:info.width+'x'+info.height})
  }
  $('restore').onclick=()=>{
    if(!$('calForm').reportValidity())return
    $('setup').close('mark');applyCal(load('cal'),true)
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
    const crossing=replay.findIndex(r=>r.state==='Gennemsving')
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
    context.drawImage(g.canvas,0,0);context.drawImage(ink.canvas,0,0)
    image.toBlob(blob=>blob?download(blob,'FairwayLab-'+source+'-'+Date.now()+'.png'):say('Foto kunne ikke gemmes.'))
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
    if(source==='file')g.drawImage(video,0,0,g.canvas.width,g.canvas.height)
  },fit}
}
