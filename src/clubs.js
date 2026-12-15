// Adjustable baseline profiles, not individual measurements.
// Name, static loft (deg), length (in), reference speed (m/s), smash,
// launch (deg), spin at reference speed (rpm), assumed attack angle (deg).
const presets=[
  ['Driver',10.5,45.5,45,1.48,13,2450,2],
  ['3 Wood',15,43,42,1.46,12,3500,-1],
  ['5 Wood',18,42,41,1.44,14,4150,-2],
  ['Hybrid',21,40,39.5,1.42,15,4400,-2.5],
  ['3 Iron',20,39,39,1.4,13.5,4050,-3],
  ['4 Iron',23,38.5,38,1.39,15,4500,-3.3],
  ['5 Iron',26,38,37,1.37,16,5050,-3.6],
  ['6 Iron',29,37.5,36,1.35,17.5,5650,-4],
  ['7 Iron',33,37,35,1.32,19,6350,-4.3],
  ['8 Iron',37,36.5,34,1.29,21,7100,-4.5],
  ['9 Iron',41,36,33,1.25,24,7850,-4.8],
  ['Pitching Wedge',46,35.75,32,1.21,26,8500,-5],
  ['Gap Wedge',51,35.5,31,1.17,29,8900,-5],
  ['Sand Wedge',56,35.25,30,1.13,32,9200,-5.5],
  ['Lob Wedge',60,35,29,1.08,35,9500,-5.5]
]
export const clubs=presets.map(([name,loft,length,ref,smash,launch,rpm,attack])=>
  ({name,loft,length,ref,smash,launch,rpm,attack}))
export function delivery({physical,virtual,ms,path,face,profile={}}){
  const c=clubs[virtual]
  const speed=i=>profile[i]??clubs[i].ref
  const effort=ms/speed(physical)
  const clubSpeed=effort*speed(virtual)
  const faceAngle=face??path // explicit neutral face-to-path fallback
  const dynamicLoft=(c.launch-.2*c.attack)/.8
  const spinLoft=dynamicLoft-c.attack
  const faceToPath=faceAngle-path
  const direction=path+faceToPath*(.86-.0028*c.loft)
  const axis=Math.atan2(Math.sin(faceToPath*Math.PI/180), Math.tan(spinLoft*Math.PI/180))*180/Math.PI
  return {clubSpeed,ballSpeed:clubSpeed*c.smash,smash:c.smash,launch:c.launch,
    attack:c.attack,dynamicLoft,spinLoft,spin:c.rpm*effort,axis,direction,faceToPath,faceAssumed:face==null}
}
