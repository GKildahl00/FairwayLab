export const $=id=>document.getElementById(id)
export function show(id,visible){$(id).hidden=!visible}
export function say(text){
  $('message').textContent=text
  if(!$('info').open)$('info').showModal()
}
// Keep validation text in English even if the device uses another language.
export function setupValidation(){
  for(const field of document.querySelectorAll('input[required]')){
    field.addEventListener('input',()=>field.setCustomValidity(''))
    field.addEventListener('invalid',()=>{
      const {validity:v,min,max,step}=field
      let message='Enter a valid number.'
      if(field.type==='checkbox')message='Confirm that the swing area is clear and the camera is steady.'
      else if(v.rangeUnderflow||v.rangeOverflow)message='Enter a value between '+min+' and '+Number(Number(max).toFixed(2))+'.'
      else if(v.stepMismatch)message='Use increments of '+(step||1)+'.'
      field.setCustomValidity(message)
    })
  }
}
export const fmt=(n,d=1,unit='')=>Number.isFinite(n)?n.toFixed(d)+unit:'–'
export const speedFactor=unit=>unit==='mph'?2.2369363:3.6
export const signedAngle=n=>Number.isFinite(n)?(n>=.05?'+':'')+fmt(Math.abs(n)<.05?0:n,1,'°'):'–'
export const lateral=(n,unit='m')=>fmt(Math.abs(n),1,' '+unit)+(Math.abs(n)<.05?'':n>0?' R':' L')
export const sources={manual:'Simulation',camera:'Camera',file:'Video',demo:'Demo',idle:'Preview'}
export function data(values){
  return '<div class="data">'+Object.entries(values).map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'
}
let audio
export function enableSound(){
  try{
    audio??=new AudioContext()
    audio.resume().catch(()=>{})
  }catch{}
}
export function tone(options,freq){
  if(!options.sound||!audio)return
  const o=audio.createOscillator(),gain=audio.createGain()
  o.frequency.value=freq
  gain.gain.setValueAtTime(.07,audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.19)
  o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+.2)
}
