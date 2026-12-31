import {Day} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {useState,type FormEvent} from 'react'
import {Check,ChevronLeft,ChevronRight,Plus} from 'lucide-react'
import {habitData,scheduled,consistency,streaks,type RoutineRow,type TaskData} from '../routine-model.mjs'
import './routines.css'

const priorities=['High','Medium','Low']
const labels=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
type Props={rows:RoutineRow[],today:string,save:(action:string,r:unknown)=>Promise<unknown>,busy:boolean}
const priority=(r:RoutineRow)=>(r.routine as TaskData)?.priority||'Medium'
function fields(e:FormEvent<HTMLFormElement>){e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget))}
export function Tasks({rows,today,save,busy}:Props){
 const [editor,edit]=useState<RoutineRow|null>(null),[order,sort]=useState('Deadline')
 const sorted=rows.slice().sort((a,b)=>{const date=a.date.localeCompare(b.date),rank=priorities.indexOf(priority(a))-priorities.indexOf(priority(b));return (order==='Priority'?rank||date:date||rank)||a.title.localeCompare(b.title)})
 return <section className="rh"><div className="rhBar"><h2>Tasks <small>{rows.filter(r=>r.done).length}/{rows.length}</small></h2><label>Sort by <select aria-label="Sort by" value={order} onChange={e=>sort(e.target.value)}><option>Deadline</option><option>Priority</option></select></label><button className="ctGold" onClick={()=>edit({id:crypto.randomUUID(),title:'',date:today,done:0})}><Plus/>Add task</button></div>
 {editor&&<form key={editor.id} onSubmit={async e=>{const data=fields(e);if(await save(rows.some(r=>r.id===editor.id)?'task-edit':'task-add',{...data,id:editor.id}))edit(null)}}>
 <label>Task name<input name="title" maxLength={100} required defaultValue={editor.title}/></label><label>Priority<select aria-label="Priority" name="priority" defaultValue={priority(editor)}>{priorities.map(s=><option key={s}>{s}</option>)}</select></label><label>Deadline<input type="date" required name="date" defaultValue={editor.date}/></label><label>Note (optional)<textarea name="notes" maxLength={3000} defaultValue={editor.notes}/></label>
 <div><button className="ctGold" disabled={busy}>Save task</button><button type="button" onClick={()=>edit(null)}>Cancel</button></div></form>}
 {[false,true].map(done=><section key={String(done)} className="rhPanel"><h3>{done?'Completed':'Pending'}</h3>{sorted.filter(r=>!!r.done===done).map(r=><article key={r.id} id={'record-'+r.id}><button className="rhCheck" role="checkbox" aria-label={r.title} aria-checked={done} disabled={busy} onClick={()=>save('task-complete',{id:r.id,completed:!done})}>{done&&<Check size={15}/>}</button><div><strong>{r.title}</strong>{r.notes&&<p>{r.notes}</p>}</div><span className={'rhBadge '+priority(r)}>{priority(r)}</span><small className={!done&&r.date<today?'rhLate':''}>{!done&&(r.date<today?'Overdue · ':r.date===today?'Due today · ':'Upcoming · ')}<Day value={r.date}/></small><button onClick={()=>edit(r)}>Edit</button><button disabled={busy} onClick={async()=>{if(await confirmAction('Delete this task?')&&await save('delete',r)&&editor?.id===r.id)edit(null)}}>Delete</button></article>)}{!sorted.some(r=>!!r.done===done)&&<p>No {done?'completed':'pending'} tasks.</p>}</section>)}</section>
}
function monthOf(month:string,offset:number){
 const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)
}
function dates(month:string){
 const next=new Date(monthOf(month,1)+'-01T12:00:00Z');next.setUTCDate(0)
 return Array.from({length:next.getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))
}
function HabitEditor({row,exists,save,busy,close}:{row:RoutineRow,exists:boolean,close:()=>void}&Pick<Props,'save'|'busy'>){
 const last=habitData(row).periods.at(-1)!
 const [frequency,setFrequency]=useState(last.frequency),[weekdays,setDays]=useState(last.weekdays)
 return <form onSubmit={async e=>{const data=fields(e);if(await save(exists?'habit-edit':'habit-add',{...data,id:row.id,frequency,weekdays:frequency==='Selected weekdays'?weekdays:[]}))close()}}>
 <label>Habit name<input name="title" maxLength={100} required defaultValue={row.title}/></label><label>Start date<input required type="date" name="date" defaultValue={row.date}/></label>
 <label>Frequency<select aria-label="Frequency" value={frequency} onChange={e=>setFrequency(e.target.value)}>{['Daily','Selected weekdays','Weekly'].map(s=><option key={s}>{s}</option>)}</select></label>
 {frequency==='Weekly'&&<small>Once a week on the weekday of the start date.</small>}{frequency==='Selected weekdays'&&<fieldset><legend>Scheduled weekdays</legend>{labels.map((s,i)=><button type="button" aria-pressed={weekdays.includes(i)} key={s} onClick={()=>setDays(weekdays.includes(i)?weekdays.filter(d=>d!==i):[...weekdays,i])}>{s}</button>)}</fieldset>}
 <div><button className="ctGold" disabled={busy||(frequency==='Selected weekdays'&&!weekdays.length)}>Save habit</button><button type="button" onClick={close}>Cancel</button></div></form>
}
export function Habits({rows,today,save,busy,weekStart}:Props & {weekStart:string}){
 const [editor,edit]=useState<RoutineRow|null>(null),[id,select]=useState(''),[month,turn]=useState(today.slice(0,7))
 const selected=rows.find(r=>r.id===id)||rows.find(r=>!habitData(r).archived)||rows[0]
 const data=selected&&habitData(selected),stats=data&&streaks(data,today)
 const due=rows.filter(r=>!habitData(r).archived&&scheduled(habitData(r),today))
 function check(row:RoutineRow,date:string){save('habit-check',{id:row.id,date,completed:!habitData(row).checks.includes(date)})}
 const history=data&&consistency(data,dates(month),today)
 return <section className="rh"><div className="rhBar"><h2>Today’s checklist</h2><button className="ctGold" onClick={()=>edit({id:crypto.randomUUID(),title:'',date:today,done:0})}><Plus/>Add habit</button></div>
 {editor&&<HabitEditor key={editor.id} row={editor} exists={rows.some(r=>r.id===editor.id)} save={save} busy={busy} close={()=>{select(editor.id);edit(null)}}/>}
 <section className="rhPanel">{due.map(r=><article key={r.id}><button className="rhCheck" role="checkbox" aria-label={r.title} aria-checked={habitData(r).checks.includes(today)} disabled={busy} onClick={()=>check(r,today)}>{habitData(r).checks.includes(today)&&<Check size={15}/>}</button><div><strong>{r.title}</strong></div><button onClick={()=>{select(r.id);turn(today.slice(0,7))}}>View tracker</button></article>)}{!due.length&&<p>No habits scheduled today.</p>}</section>
 {selected&&data&&stats&&history&&<section className="rhPanel"><div className="rhBar"><h2>Monthly tracker</h2><select aria-label="Tracked habit" value={selected.id} onChange={e=>select(e.target.value)}>{rows.map(r=><option value={r.id} key={r.id}>{r.title}{habitData(r).archived?' · Archived':''}</option>)}</select>{!data.archived&&<><button onClick={()=>edit(selected)}>Edit</button><button disabled={busy} onClick={async()=>await confirmAction('Archive this habit and keep its history?')&&save('habit-archive',{id:selected.id})}>Archive</button></>}</div>
 <div className="rhStats"><span>Current streak <b>{stats.current}</b></span><span>Longest streak <b>{stats.longest}</b></span><span>Monthly consistency <b>{history.completed} / {history.scheduled}</b></span></div>
 <div className="rhBar"><h3>{new Date(month+'-01T12:00').toLocaleDateString('en',{month:'long',year:'numeric'})}</h3><button aria-label="Previous month" onClick={()=>turn(monthOf(month,-1))}><ChevronLeft/></button><button aria-label="Next month" onClick={()=>turn(monthOf(month,1))}><ChevronRight/></button></div>
 <div className="rhMonth">{(weekStart==='Monday'?[...labels.slice(1),labels[0]]:labels).map(s=><small key={s}>{s}</small>)}{Array.from({length:(new Date(month+'-01T12:00:00Z').getUTCDay()+(weekStart==='Monday'?6:0))%7},(_,i)=><span key={'pad'+i}/>)}{dates(month).map(d=>{const eligible=scheduled(data,d),checked=data.checks.includes(d);return <button aria-label={d+' · '+(checked?'Completed':eligible?'Scheduled':'Unscheduled')} aria-pressed={checked} className={eligible?'scheduled':''} key={d} disabled={busy||!eligible||!!data.archived||d>today} onClick={()=>check(selected,d)}>{Number(d.slice(-2))}{checked&&<Check size={14}/>}</button>})}</div></section>}</section>
}
