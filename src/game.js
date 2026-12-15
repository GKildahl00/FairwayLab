import {delivery} from './clubs.js'
import {flight} from './physics.js'
import {classify} from './classify.js'

export function shot(input){
  const launch=delivery(input)
  const {trajectory,...result}=flight(launch)
  return {trajectory,record:{...input,...launch,...result,shape:classify(launch,input.hand)}}
}
