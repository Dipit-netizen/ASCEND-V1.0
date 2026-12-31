import {confirmAction} from './confirm-action'
import {displayDate,displayTime,type General} from './settings-format'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,CalendarDays,ChevronLeft,ChevronRight,Plus} from 'lucide-react'
import {TimeFields} from './TimeFields'
import './calendar.css'

export type CalendarItem={id:string,title:string,date:string,source:string,category:string,startTime?:string,endTime?:string,notes?:string,recurrence?:string}
const local=(s:string)=>new Date(s+'T12:00:00')
const key=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function shift(s:string,n:number,months=false){const d=local(s);if(months){d.setDate(1);d.setMonth(d.getMonth()+n)}else d.setDate(d.getDate()+n);return key(d)}
const stamp=(s:string)=>Date.parse(s+'T00:00:00Z')/86400000
export function onDay(items:CalendarItem[],day:string){
 return items.filter(e=>{if(e.date===day)return true;if(day<e.date)return false
 switch(e.recurrence){case 'Daily':return true;case 'Weekly':return (stamp(day)-stamp(e.date))%7===0;case 'Monthly':return day.slice(-2)===e.date.slice(-2);case 'Yearly':return day.slice(5)===e.date.slice(5);default:return false}
 }).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||'')||a.title.localeCompare(b.title))
}
const minute=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3))
function position(items:CalendarItem[]){
 const positioned:{event:CalendarItem,start:number,end:number,lane:number,lanes:number}[]=[]
 let group=0,ends:number[]=[]
 function finish(){for(let i=group;i<positioned.length;i++)positioned[i].lanes=ends.length;group=positioned.length;ends=[]}
 for(const event of items){if(!event.startTime)continue
 const start=minute(event.startTime),end=event.endTime?minute(event.endTime):start
 if(ends.length&&ends.every(t=>t<=start))finish()
 let lane=ends.findIndex(t=>t<=start);if(lane<0)lane=ends.length
 ends[lane]=Math.max(start+(event.endTime?1:17),end);positioned.push({event,start,end,lane,lanes:1})
 }finish();return positioned
}
const palette=['#a78bfa','#5dd6bc','#e5c07b','#90b8ed','#eaaaad','#c4a5ce','#9fc998']
const sourceColors:Record<string,string>={'Study Log':'#a78bfa','Exams & Mock Tests':'#e5c07b',Backlogs:'#eaaaad',Revisions:'#5dd6bc','Chapter Tracker':'#c4a5ce',Tasks:'#90b8ed','Reading Library':'#b6c796','Fitness & Gym':'#eda57e'}
function accent(e:CalendarItem){let hash=0;for(const c of e.category)hash=(31*hash+c.charCodeAt(0))>>>0;return {'--ink':sourceColors[e.source]||palette[hash%palette.length]} as CSSProperties}
const uid=(e:CalendarItem)=>e.source+e.id
type Props={general:General,items:CalendarItem[],today:string,open:(e:CalendarItem)=>void,save:(a:string,r:unknown)=>Promise<unknown>}
export function Calendar({general,items,today,open,save}:Props){
 const [selected,select]=useState(today),[month,setMonth]=useState(today.slice(0,7)+'-01'),[daily,planner]=useState(false)
 const [draft,edit]=useState<CalendarItem|null>(null),[busy,lock]=useState(false),[error,fail]=useState('')
 const [now,tick]=useState(()=>new Date()),dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const id=setInterval(()=>tick(new Date()),15000);return ()=>clearInterval(id)},[])
 useEffect(()=>{if(draft&&!dialog.current?.open)dialog.current?.showModal()},[draft])
 const offset=general.weekStart==='Monday'?6:0
 const time=(v?:string)=>displayTime(v,general.timeFormat)
 const labels=offset?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
 const events=onDay(items,selected),first=shift(month,-((local(month).getDay()+offset)%7))
 const weeks=Math.ceil(((local(month).getDay()+offset)%7+local(shift(shift(month,1,true),-1)).getDate())/7)
 function pick(day:string){select(day);setMonth(day.slice(0,7)+'-01');planner(true)}
 function view(e:CalendarItem){if(e.source==='Calendar'){fail('');edit({...e})}else open(e.source==='Fitness & Gym'?{...e,date:selected}:e)}
 function field(k:keyof CalendarItem,v:string){if(draft)edit({...draft,[k]:v})}
 const heading=local(daily?selected:month).toLocaleDateString('en',{month:'long',year:'numeric',...(daily?{weekday:'long',day:'numeric'}:{})})
 return <section className="ascCalendar">
 <div className="calTools"><div><small>{daily?'DAILY PLANNER':'MONTHLY CALENDAR'}</small><h2>{daily?displayDate(selected,general.dateFormat):heading}</h2></div><div>
 {daily&&<button onClick={()=>planner(false)}><ArrowLeft/> Month</button>}
 <button aria-label={'Previous '+(daily?'day':'month')} onClick={()=>daily?pick(shift(selected,-1)):setMonth(shift(month,-1,true))}><ChevronLeft/></button>
 <button onClick={()=>{select(today);setMonth(today.slice(0,7)+'-01')}}>Today</button>
 <button aria-label={'Next '+(daily?'day':'month')} onClick={()=>daily?pick(shift(selected,1)):setMonth(shift(month,1,true))}><ChevronRight/></button>
 <button className="ctGold" onClick={()=>{fail('');edit({id:'',source:'Calendar',title:'',category:'Personal',date:daily||selected.startsWith(month.slice(0,7))?selected:month,recurrence:'Once'})}}><Plus/> Add event</button></div></div>
 {!daily?<div className="monthGrid">{labels.map(d=><strong key={d}>{d}</strong>)}
 {Array.from({length:weeks*7},(_,i)=>{const d=shift(first,i),rows=onDay(items,d)
 return <button key={d} aria-label={'Open planner '+d} className={'calCell '+(d===selected?'selected ':'')+(d===today?'today ':'')+(d.slice(0,7)!==month.slice(0,7)?'outside':'')} onClick={()=>pick(d)}>
 <b>{Number(d.slice(-2))}</b>{rows.slice(0,3).map(e=><span key={uid(e)} style={accent(e)}>{time(e.startTime)} {e.title}</span>)}{rows.length>3&&<small>+{rows.length-3} more</small>}</button>})}</div>:
 <><div className="allDay"><h3><CalendarDays/> All-day events &amp; deadlines</h3>{events.filter(e=>!e.startTime).map(e=><button key={uid(e)} style={accent(e)} onClick={()=>view(e)}>{e.title} <small>{e.category}</small></button>)}{events.every(e=>e.startTime)&&<p>No all-day events.</p>}</div>
 <div className="dayScroll" key={selected}><div className="dayScale">{Array.from({length:24},(_,h)=><div className="hourLine" key={h}><small>{time(String(h).padStart(2,'0')+':00')}</small></div>)}
 <div className="eventArea">{position(events).map(({event:e,start,end,lane,lanes})=><button className={'timeBlock '+(!e.endTime?'point':'')} key={uid(e)} style={{...accent(e),top:start+'px',height:Math.max(1,end-start)+'px',left:100*lane/lanes+'%',width:'calc('+100/lanes+'% - 3px)'}} title={[time(e.startTime),time(e.endTime),e.title].filter(Boolean).join(' · ')} onClick={()=>view(e)}><b>{time(e.startTime)}{e.endTime?'–'+time(e.endTime):''}</b> {e.title}</button>)}
 {selected===today&&<div className="nowLine" aria-label="Current time" style={{top:now.getHours()*60+now.getMinutes()}}/>}</div></div></div>
 <details className="agenda"><summary>Day agenda · {events.length} events</summary>{events.map(e=><button key={uid(e)} onClick={()=>view(e)}>{time(e.startTime)||'All day'} {time(e.endTime)} · {e.title}</button>)}</details></>}
 {draft&&<dialog ref={dialog} onCancel={()=>edit(null)}><form onSubmit={async e=>{e.preventDefault();if(draft.endTime&&(!draft.startTime||draft.endTime<=draft.startTime)){fail('Choose an end time after the start time.');return}lock(true);const ok=await save(draft.id?'schedule-edit':'add',{...draft,kind:'schedule',subject:'General',minutes:0,notes:draft.notes||'',startTime:draft.startTime||'',endTime:draft.endTime||'',recurrence:draft.recurrence||'Once'});lock(false);if(ok)edit(null);else fail('Could not save this event.')}}>
 <h2>{draft.id?'Edit event series':'New calendar event'}</h2><label>Title<input required maxLength={100} value={draft.title} onChange={e=>field('title',e.target.value)}/></label><label>Category<input required maxLength={60} value={draft.category} onChange={e=>field('category',e.target.value)}/></label><label>Event date<input type="date" required value={draft.date} onChange={e=>field('date',e.target.value)}/></label><TimeFields value={draft} change={field}/><label>Recurrence<select value={draft.recurrence||'Once'} onChange={e=>field('recurrence',e.target.value)}>{['Once','Daily','Weekly','Monthly','Yearly'].map(v=><option key={v}>{v}</option>)}</select></label><label>Description<textarea maxLength={3000} value={draft.notes||''} onChange={e=>field('notes',e.target.value)}/></label>
 {error&&<p role="alert">{error}</p>}<div className="calActions"><button type="button" onClick={()=>edit(null)}>Cancel</button>{draft.id&&<button disabled={busy} type="button" onClick={async()=>{if(await confirmAction('Delete this event and all its occurrences?')&&await save('delete',draft))edit(null)}}>Delete</button>}<button className="ctGold" disabled={busy}>Save event</button></div></form></dialog>}
 </section>
}
