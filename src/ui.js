export const $=id=>document.getElementById(id)
export function show(id,visible){$(id).hidden=!visible}
export function say(text){
  $('message').textContent=text
  if(!$('info').open)$('info').showModal()
}
export const fmt=(n,d=1,unit='')=>Number.isFinite(n)?n.toFixed(d).replace('.',',')+unit:'–'
export const speedFactor=unit=>unit==='mph'?2.2369363:3.6
export const sources={manual:'Simulation',camera:'Kamera',file:'Video',demo:'Demo',idle:'Illustration'}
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
