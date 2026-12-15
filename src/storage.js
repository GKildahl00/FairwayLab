import {clubs} from './clubs.js'
import {shot} from './game.js'

export const defaults={physical:5,virtual:8,hand:'right',unit:'km/t',target:150,sound:false,
  fps:240,resolution:1280,analysis:480,color:326,tolerance:23,saturation:43,minArea:6,
  motion:false,tracking:true,pair:false,spacing:60,zone:7.5}
const prefix='fairwaylab.v1.'
export function load(key,fallback){
  try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}
}
export function save(key,value){
  try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}catch{return false}
}
export function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function json(data,name){
  download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),name+'.json')
}
// Only import bounded numeric inputs. Rebuild derived results using this version.
export function importShots(data,rows){
  if(data?.schema!=='fairwaylab-shots-v1'||!Array.isArray(data.rows)||data.rows.length>2000)
    throw Error('Vælg en FairwayLab-slagbog med op til 2.000 slag.')
  const output=new Map(rows.map(r=>[r.date,r]))
  const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b
  for(const r of data.rows){
    const {date,source,physical,virtual,hand,ms,path,face,confidence}=r
    if(!between(date,1,1e14)||!['manual','camera','file'].includes(source)
      ||![physical,virtual].every(i=>Number.isInteger(i)&&clubs[i])
      ||!['right','left'].includes(hand)||!between(ms,.1,65)||!between(path,-35,35)
      ||!(face===null||between(face,-55,55))||!(confidence===null||between(confidence,0,100)))
      throw Error('Ugyldige slagdata. Filen blev ikke indlæst.')
    if(!output.has(date)) output.set(date,shot({date,source,physical,virtual,hand,ms,path,face,confidence}).record)
  }
  if(output.size>2000) throw Error('Der er plads til 2.000 slag. Eksportér din nuværende slagbog først.')
  return [...output.values()].sort((a,b)=>b.date-a.date)
}
