import {createContext,useContext} from 'react'
import {initial,displayDate,displayTime} from './settings-format'

export const FormatContext=createContext(initial)
export function useFormats(){
 const p=useContext(FormatContext)
 return {
  weekStart:p.weekStart,
  day:(value:string|null|undefined)=>value?displayDate(value,p.dateFormat):'',
  clock:(value:string|undefined)=>displayTime(value,p.timeFormat)
 }
}
export function Day({value}:{value:string|null|undefined}){
 const {day}=useFormats()
 return value?<time dateTime={value}>{day(value)}</time>:null
}
export function Clock({value}:{value:string|undefined}){
 const {clock}=useFormats()
 return value?<time dateTime={value}>{clock(value)}</time>:null
}
