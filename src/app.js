import {icons} from './icons.js'
import {$,show,fmt,say,sources,data,tone,enableSound,speedFactor} from './ui.js'
import {cameraUI} from './camera-ui.js'
import {clubs} from './clubs.js'
import {shot} from './game.js'
import {defaults,load,save,importShots,json} from './storage.js'
import {statistics} from './stats.js'
import {drawRange,scatter} from './render.js'

icons()
const options={...defaults,...load('settings',{})}
let rows=load('shots',[]),tab='camera',mode='manual',view='back',stopRender,last={}
const factor=()=>speedFactor(options.unit)
const speed=ms=>fmt(ms*factor(),1,' '+options.unit)
const m=n=>fmt(n,1,' m'),deg=n=>fmt(n,1,'°')
const persist=()=>{if(!save('settings',options))say('Lokal lagring er blokeret. Indstillingerne gælder for denne session.')}
for(const id of ['physical','virtual','clubFilter']){
  if(id==='clubFilter')$(id).add(new Option('Alle køller','all'))
  clubs.forEach((c,i)=>$(id).add(new Option(c.name,i)))
}
$('virtual').value=options.virtual;$('target').value=options.target
let camera
camera=cameraUI(options,register,(state)=>{
  const live=camera?.source()==='camera'
  show('liveStop',live&&tab!=='camera')
  $('rangeStatus').textContent=live?state:'Start bagkameraet i Camera Lab og kalibrer først.'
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
const configIds=Object.keys(defaults).filter(k=>!['target','virtual'].includes(k))
const inputFor=k=>$(k==='tracking'?'trackingOn':k)
function settings(section){
  for(const k of configIds){
    const input=inputFor(k)
    if(input.type==='checkbox')input.checked=options[k]
    else input.value=options[k]
  }
  panel(section);$('config').showModal()
}
$('settings').onclick=()=>settings('general')
$('tune').onclick=()=>settings('capture')
$('trackingOptions').onclick=()=>settings('tracking')
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>panel(b.dataset.panel))
$('configForm').addEventListener('invalid',e=>{
  const id=e.target.parentElement.closest('[id]')?.id
  if(['capture','general','tracking'].includes(id))panel(id)
},true)
$('configForm').onsubmit=e=>{
  e.preventDefault()
  const old={...options}
  for(const k of configIds){
    const input=inputFor(k)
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
  if(!save('shots',rows))say('Slagene er kun i hukommelsen. Eksportér slagbogen før du lukker appen.')
}
function register({ms,path,face,confidence=null},source){
  const {physical,virtual,hand}=options
  const run=shot({date:Date.now(),physical,virtual,hand,ms,path,face,source,confidence})
  last[source]=run
  rows.unshift(run.record)
  if(rows.length>2000){
    rows.pop();say('Slagbogens grænse på 2.000 slag er nået. Det ældste slag er udgået. Eksportér din slagbog.')
  }
  saveRows()
  if(tab==='range'&&mode===source)renderRange(true)
  if(tab==='history')historyView()
}
function detailed(r){
  return data({'Carry':m(r.carry),'Total':m(r.total),'Side · + højre':m(r.offline),'Tophøjde':m(r.apex),
    'Fysisk fart':speed(r.ms),'Virtuel fart':speed(r.clubSpeed),'Køllebane':deg(r.path),'Slagflade':deg(r.face)})+
    '<details><summary>Boldflugt og antagelser</summary>'+
    data({'Boldfart':speed(r.ballSpeed),'Smash':fmt(r.smash,2),'Udgangsvinkel':deg(r.launch),
      'Startretning':deg(r.direction),'Spin':fmt(r.spin,0,' rpm'),'Spinakse':deg(r.axis),
      'Flyvetid':fmt(r.time,2,' s'),'Landing':deg(r.landing),'Efter landing':m(r.roll),
      'Flade − bane':r.faceAssumed?'–':deg(r.faceToPath),'Dynamisk loft':deg(r.dynamicLoft),
      'Angrebsvinkel':deg(r.attack),'Spin loft':deg(r.spinLoft),'Sporkvalitet':fmt(r.confidence,0,' %')})+
    '<p>'+clubs[r.physical].name+' fysisk → '+clubs[r.virtual].name+' virtuelt. '+
    (r.source==='manual'?'Fart, bane og flade er indtastet. ':'Fart og bane er 2D-estimater. ')+
    (r.faceAssumed?'Slagfladen er ukendt og antages at følge banen. ':r.source==='manual'?'':'Slagfladen er et eksperimentelt skøn. ')+
    'Centralt træf, loft og angrebsvinkel antages. Al boldflugt er simuleret. Svingtempo og faktisk træfpunkt er ukendte.</p></details>'
}
function renderRange(animate=false){
  stopRender?.()
  const manual=mode==='manual',current=last[mode],r=current?.record
  show('manualFields',manual);show('cameraFields',!manual)
  switchButtons('[data-mode]','mode',mode);switchButtons('[data-view]','view',view)
  $('rangeSource').textContent=(manual?'Simulation':'Kamera')+' · '+options.target+' m'
  $('rangeSource').classList.toggle('live',!manual&&camera.source()==='camera')
  $('rangeStatus').textContent=camera.source()==='camera'?camera.status():'Start bagkameraet i Camera Lab og kalibrer først.'
  $('speedLabel').textContent='Fysisk '+clubs[options.physical].name+' · '+options.unit
  $('speed').max=65*factor()
  const filtered=rows.filter(row=>row.source===mode&&row.virtual===options.virtual).slice(0,40)
  $('again').disabled=!r
  $('shape').textContent=r?r.shape:'Ingen slag'
  $('results').innerHTML=r?detailed(r):'<p>'+(manual?'Simuler et slag for at se boldflugten.':'Afventer et kalibreret sving.')+'</p>'
  stopRender=drawRange($('course'),view,options.target,current,filtered.filter(row=>row.date!==r?.date),animate,d=>{
    $('distance').textContent=r?m(d):''
  })
  const radius=scatter($('dispersion'),filtered,options.target)
  $('scatterInfo').textContent=filtered.length+' slag med '+clubs[options.virtual].name+' · centrum '+options.target+' m · radius '+radius+' m'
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
function historyView(){
  const source=$('filter').value,club=$('clubFilter').value
  const filtered=rows.filter(r=>r.source===source&&(club==='all'||r.virtual===+club))
  const s=statistics(filtered)
  $('export').disabled=!rows.length
  $('statistics').innerHTML='<h2>Statistik · '+filtered.length+' slag</h2>'
  if(!s){
    $('rows').innerHTML='<div class="card pad">Ingen slag fra denne kilde endnu.<p>Kamera, video og manuel simulation har hver sin historik. Vælg kilden ovenfor.</p></div>'
    return
  }
  let html=data({'Gns. carry':m(s.carry),'Længste carry':m(s.longest),'Gns. fysisk fart':speed(s.speed),
    'Carry · σ':m(s.deviation),'Side · σ':m(s.dispersion),'Typisk':s.typical})
  html+='<h3>Gennemsnitlig carry</h3><dl>'
  clubs.forEach((c,i)=>{
    const part=statistics(filtered.filter(r=>r.virtual===i))
    if(part)html+='<dt>'+c.name+'</dt><dd>'+m(part.carry)+'</dd>'
  })
  html+='</dl><h3>Slagtyper</h3><dl>'+Object.entries(s.shapes).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'
  if(s.trend.length>=2){
    const high=Math.max(...s.trend),low=Math.min(...s.trend)
    const points=s.trend.map((v,i)=>(5+290*i/(s.trend.length-1))+','+(68-60*(v-low)/(high-low||1)))
    html+='<h3>Carry · seneste '+points.length+'</h3><svg viewBox="0 0 300 78" role="img" aria-label="Udvikling i carry"><polyline points="'+points.join(' ')+'" fill="none" stroke="#bbf658" stroke-width="3"/></svg><small>'+m(low)+' til '+m(high)+' · nyeste til højre</small>'
  }
  $('statistics').innerHTML+=html
  $('rows').replaceChildren()
  const more=document.createElement('button')
  more.textContent='Vis flere'
  let n=0
  function page(){
    more.remove()
    for(const r of filtered.slice(n,n+25)){
      const row=document.createElement('details')
      row.className='card'
      row.innerHTML='<summary>'+clubs[r.virtual].name+' · '+r.shape+' <span>'+m(r.carry)+'</span><br><small>'+
        new Date(r.date).toLocaleString('da-DK')+' · '+sources[r.source]+'</small></summary>'+detailed(r)
      $('rows').append(row)
    }
    n+=25
    if(n<filtered.length)$('rows').append(more)
  }
  more.onclick=page;page()
}
$('filter').onchange=$('clubFilter').onchange=historyView
$('export').onclick=()=>json({schema:'fairwaylab-shots-v1',rows},'FairwayLab-slagbog')
$('import').onclick=()=>$('dataFile').click()
$('dataFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>5000000)throw Error('Filen må højst fylde 5 MB.')
    const before=rows.length
    rows=importShots(JSON.parse(await file.text()),rows)
    saveRows();historyView();say((rows.length-before)+' nye slag indlæst.')
  }catch(err){say(err instanceof SyntaxError?'Filen er ikke gyldig JSON.':err.message)}
}
visit('camera')
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
    $('offline').textContent='Offlineklar'
  }).catch(()=>{$('offline').textContent='Kun online'})
}else $('offline').textContent='Kun online'
