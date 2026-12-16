import {icons} from './icons.js'
import {$,show,fmt,say,sources,data,tone,enableSound,speedFactor,signedAngle,lateral,setupValidation} from './ui.js'
import {cameraUI} from './camera-ui.js'
import {yellowOnTurf} from './vision.js'
import {clubs} from './clubs.js'
import {shot} from './game.js'
import {defaults,load,save,importShots,json} from './storage.js'
import {statistics} from './stats.js'
import {drawRange,scatter} from './render.js'

icons()
setupValidation()
const options={...defaults,...load('settings',{})}
// Keep previously saved metric settings when switching to the English unit label.
options.unit=options.unit==='mph'?'mph':'km/h'
let rows=load('shots',[]),tab='camera',mode='manual',view='back',stopRender,last={}
const factor=()=>speedFactor(options.unit)
const speed=ms=>fmt(ms*factor(),1,' '+options.unit)
const m=n=>fmt(n,1,' m'),deg=n=>fmt(n,1,'°')
const persist=()=>{if(!save('settings',options))say('Local storage is unavailable. These settings will last until you close the app.')}
for(const id of ['physical','virtual','clubFilter']){
  if(id==='clubFilter')$(id).add(new Option('All Clubs','all'))
  clubs.forEach((c,i)=>$(id).add(new Option(c.name,i)))
}
$('virtual').value=options.virtual;$('target').value=options.target
let camera
camera=cameraUI(options,register,(state)=>{
  const live=camera?.source()==='camera'
  show('liveStop',live&&tab!=='camera')
  $('rangeStatus').textContent=live?state:'Start the rear camera in Camera Lab and calibrate your mat.'
  $('rangeSource').classList.toggle('live',mode==='camera'&&live)
})
function visit(name){
  tab=name
  show('liveStop',camera.source()==='camera'&&tab!=='camera')
  for(const node of document.querySelectorAll('[data-tab]')){
    const active=node.dataset.tab===tab
    node.classList.toggle('selected',active)
    node.setAttribute('aria-current',active?'page':'false')
    show(node.dataset.tab,active)
    if(active)document.title='FairwayLab · '+node.textContent
  }
  stopRender?.()
  if(tab==='range')renderRange()
  if(tab==='history')historyView()
  if(tab==='camera')camera.fit()
  window.scrollTo(0,0)
}
document.querySelectorAll('[data-tab]').forEach(node=>node.onclick=()=>visit(node.dataset.tab))
$('goLab').onclick=()=>visit('camera')
document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close('cancel'))

function switchButtons(selector,key,value){
  document.querySelectorAll(selector).forEach(b=>{
    const active=b.dataset[key]===value
    b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)
  })
}
function panel(key){
  switchButtons('[data-panel]','panel',key)
  for(const id of ['general','capture','tracking'])show(id,id===key)
}
const configIds=Object.keys(defaults).filter(k=>!['target','virtual','trackingWidthCm'].includes(k))
const inputFor=k=>$(k==='tracking'?'trackingOn':k)
function tapeControls(){
  const black=$('tapeMode').value==='black'
  show('colorFields',!black);show('blackField',black)
  for(const field of $('colorFields').querySelectorAll('input'))field.disabled=black
  $('blackLimit').disabled=!black
  $('tapeHelp').textContent=black?
    'Black tape works best against a bright surface. Shadows and dark parts of the club can look like tape. Lower the brightness limit or enable Require motion if needed.':
    'Try yellow or sand-colored tape. Use Sample Tape in Camera Lab to match it to your lighting. Enable Require motion if the floor is a similar color.'
}
$('tapeMode').onchange=tapeControls
function fillSettings(values){
  for(const [k,value] of Object.entries(values)){
    if(!configIds.includes(k))continue
    const input=inputFor(k)
    input.setCustomValidity('')
    if(input.type==='checkbox')input.checked=value
    else input.value=value
  }
  tapeControls()
}
$('turfPreset').onclick=()=>{
  fillSettings(yellowOnTurf)
  $('tapeHelp').textContent='Yellow Tape on Turf selected. Save Settings, then check the marker box on the calibrated mat.'
}
function settings(section){
  fillSettings(options);panel(section);$('config').showModal()
}
$('settings').onclick=()=>settings('general')
$('tune').onclick=()=>settings('capture')
$('trackingOptions').onclick=()=>settings('tracking')
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>panel(b.dataset.panel))
$('configForm').addEventListener('invalid',e=>{
  const id=e.target.closest('#capture, #general, #tracking')?.id
  if(['capture','general','tracking'].includes(id))panel(id)
},true)
$('configForm').onsubmit=e=>{
  e.preventDefault()
  const old={...options}
  for(const k of configIds){
    const input=inputFor(k)
    if(input.disabled)continue
    options[k]=input.type==='checkbox'?input.checked:typeof defaults[k]==='number'?+input.value:input.value
  }
  if(options.sound){enableSound();tone(options,540)}
  if(old.unit!==options.unit)$('speed').value=(+$('speed').value*factor()/speedFactor(old.unit)).toFixed(1)
  persist();$('config').close()
  camera.refresh(old.fps!==options.fps||old.resolution!==options.resolution)
  if(tab==='range')renderRange()
  if(tab==='history')historyView()
}
function saveRows(){
  if(!save('shots',rows))say('Shots are only in memory. Export your shot history before closing the app.')
}
function register({ms,path,face,confidence=null,limited=false},source){
  const {physical,virtual,hand}=options
  const run=shot({date:Date.now(),physical,virtual,hand,ms,path,face,source,confidence,limited})
  last[source]=run
  rows.unshift(run.record)
  if(rows.length>2000){
    rows.pop();say('Shot History has reached its 2,000-shot limit. The oldest shot was removed. Export your shots to keep a copy.')
  }
  saveRows()
  if(tab==='range'&&mode===source)renderRange(true)
  if(tab==='history')historyView()
}
function detailed(r){
  const manual=r.source==='manual'
  const provenance=manual?'Manual swing data.':'Club Speed and Club Path are 2D estimates from the tape.'
  const faceNote=r.faceAssumed?' Face Angle is unknown. The model assumes a face square to the path.':
    manual?'':' Face Angle is an experimental estimate.'
  return (r.limited?'<p class="warn">Limited tracking data. Treat speed and path as rough estimates.</p>':'')+
    data({'Carry':m(r.carry),'Total':m(r.total),'Side':lateral(r.offline),'Apex Height':m(r.apex),
    'Club Speed':speed(r.ms),'Virtual Club Speed':speed(r.clubSpeed),'Ball Speed':speed(r.ballSpeed),'Smash Factor':fmt(r.smash,2),
    'Club Path':signedAngle(r.path),'Face Angle':signedAngle(r.face),'Face to Path':r.faceAssumed?'–':signedAngle(r.faceToPath),
    'Spin Rate':fmt(r.spin,0,' rpm')})+
    '<p>Physical '+clubs[r.physical].name+' → Virtual '+clubs[r.virtual].name+'. '+provenance+faceNote+' Ball flight is simulated.</p>'+
    '<details><summary>Ball Flight &amp; Model Assumptions</summary>'+
    data({'Launch Angle':deg(r.launch),'Launch Direction':signedAngle(r.direction),'Spin Axis':signedAngle(r.axis),
      'Hang Time':fmt(r.time,2,' s'),'Landing Angle':deg(r.landing),'Roll':m(r.roll),
      'Dynamic Loft':deg(r.dynamicLoft),'Attack Angle':signedAngle(r.attack),'Spin Loft':deg(r.spinLoft),
      ...(manual?{}:{'Tracking Confidence':fmt(r.confidence,0,'%')})})+
    '<p>Side shows how far left or right the ball lands relative to the target line. The model uses the virtual club for Smash Factor and Ball Speed. It assumes center contact, Dynamic Loft and Attack Angle. Swing tempo and actual strike location are unknown.</p></details>'
}
function renderRange(animate=false){
  stopRender?.()
  const manual=mode==='manual',current=last[mode],r=current?.record
  show('manualFields',manual);show('cameraFields',!manual)
  switchButtons('[data-mode]','mode',mode);switchButtons('[data-view]','view',view)
  $('rangeSource').textContent=(manual?'Simulation':'Camera')+' · '+options.target+' m'
  $('rangeSource').classList.toggle('live',!manual&&camera.source()==='camera')
  $('rangeStatus').textContent=camera.source()==='camera'?camera.status():'Start the rear camera in Camera Lab and calibrate your mat.'
  $('speedLabel').textContent='Club Speed · Physical '+clubs[options.physical].name+' ('+options.unit+')'
  $('speed').max=65*factor()
  const filtered=rows.filter(row=>row.source===mode&&row.virtual===options.virtual).slice(0,40)
  $('again').disabled=!r
  $('shape').textContent=r?r.shape:'No Shots'
  $('results').innerHTML=r?detailed(r):'<p>'+(manual?'Simulate a shot to see its ball flight.':'Waiting for a swing after calibration.')+'</p>'
  stopRender=drawRange($('course'),view,options.target,current,filtered.filter(row=>row.date!==r?.date),animate,d=>{
    $('distance').textContent=r?m(d):''
  })
  const radius=scatter($('dispersion'),filtered,options.target)
  $('scatterInfo').textContent=shotCount(filtered.length)+' · '+clubs[options.virtual].name+' · Target '+options.target+' m · Radius '+radius+' m'
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;renderRange()})
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;renderRange()})
$('again').onclick=()=>renderRange(true)
$('virtual').onchange=()=>{
  options.virtual=+$('virtual').value
  last={};persist();renderRange()
}
$('target').onchange=()=>{
  if(!$('target').reportValidity())return
  options.target=+$('target').value;persist();renderRange()
}
$('rangeForm').onsubmit=e=>{
  e.preventDefault()
  if(mode==='manual')register({ms:+$('speed').value/factor(),path:+$('path').value,face:+$('face').value},'manual')
}
const shotCount=n=>n+(n===1?' shot':' shots')
function historyView(){
  const source=$('filter').value,club=$('clubFilter').value
  const filtered=rows.filter(r=>r.source===source&&(club==='all'||r.virtual===+club))
  const s=statistics(filtered)
  $('export').disabled=!rows.length
  $('statistics').innerHTML='<h2>Stats · '+shotCount(filtered.length)+'</h2>'
  if(!s){
    $('rows').innerHTML='<div class="card pad">No shots match these filters.<p>Camera, video and simulated shots have separate histories. Select a different source or club above.</p></div>'
    return
  }
  let html=data({'Avg. Carry':m(s.carry),'Longest Carry':m(s.longest),'Avg. Club Speed':speed(s.speed),
    'Carry Std. Dev.':m(s.deviation),'Side Std. Dev.':m(s.dispersion),'Typical Shot Shape':s.typical})
  html+='<h3>Average Carry by Club</h3><dl>'
  clubs.forEach((c,i)=>{
    const part=statistics(filtered.filter(r=>r.virtual===i))
    if(part)html+='<dt>'+c.name+'</dt><dd>'+m(part.carry)+'</dd>'
  })
  html+='</dl><h3>Shot Shapes</h3><dl>'+Object.entries(s.shapes).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'
  if(s.trend.length>=2){
    const high=Math.max(...s.trend),low=Math.min(...s.trend)
    const points=s.trend.map((v,i)=>(5+290*i/(s.trend.length-1))+','+(68-60*(v-low)/(high-low||1)))
    html+='<h3>Carry · Last '+points.length+'</h3><svg viewBox="0 0 300 78" role="img" aria-label="Carry trend"><polyline points="'+points.join(' ')+'" fill="none" stroke="#bbf658" stroke-width="3"/></svg><small>'+m(low)+' to '+m(high)+' · most recent on the right</small>'
  }
  $('statistics').innerHTML+=html
  $('rows').replaceChildren()
  const more=document.createElement('button')
  more.textContent='Show More'
  let n=0
  function page(){
    more.remove()
    for(const r of filtered.slice(n,n+25)){
      const row=document.createElement('details')
      row.className='card'
      row.innerHTML='<summary>'+clubs[r.virtual].name+' · '+r.shape+' <span>'+m(r.carry)+'</span><br><small>'+
        new Date(r.date).toLocaleString('en-GB')+' · '+sources[r.source]+'</small></summary>'+detailed(r)
      $('rows').append(row)
    }
    n+=25
    if(n<filtered.length)$('rows').append(more)
  }
  more.onclick=page;page()
}
$('filter').onchange=$('clubFilter').onchange=historyView
$('export').onclick=()=>json({schema:'fairwaylab-shots-v1',rows},'FairwayLab-shot-history')
$('import').onclick=()=>$('dataFile').click()
$('dataFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>5000000)throw Error('Choose a file up to 5 MB.')
    const before=rows.length
    rows=importShots(JSON.parse(await file.text()),rows)
    saveRows();historyView();say(shotCount(rows.length-before)+' imported.')
  }catch(err){
    say(err instanceof SyntaxError?'The file is not valid JSON.':
      err.constructor===Error?err.message:'Could not read the file. Choose a FairwayLab shot history export.')
  }
}
visit('camera')
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
    $('offline').textContent='Offline Ready'
  }).catch(()=>{$('offline').textContent='Online Only'})
}else $('offline').textContent='Online Only'
