type Key='startTime'|'endTime'
export function TimeFields({value,change}:{value:Partial<Record<Key,string>>,change:(k:Key,v:string)=>void}){
 return <>{(['startTime','endTime'] as const).map((k,i)=><label key={k}>{i?'End':'Start'} time (optional)<input type="time" value={value[k]||''} min={i?value.startTime:undefined} onChange={e=>change(k,e.target.value)}/></label>)}</>
}
