import {Day,Clock,useFormats} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {subjectColors} from './subject-colors'
import {useEffect,useRef,useState} from 'react'
import {CalendarDays,CalendarClock,ClockAlert,CheckCheck,Plus,Pencil,Trash2,Check} from 'lucide-react'
import type {Chapter} from './Tracker'
import './revisions.css'

export type Revision={endTime?:string,id:string,chapterId:string,date:string,time:string,notes:string,completed:string|null,sessionId:string|null}
type Session={id:string,chapterId?:string|null,title:string,date:string,minutes:number}
const subjects=['Physics','Chemistry','Mathematics'],inks=subjectColors
const tabs=['Upcoming Revisions','Overdue Revisions','Revision History']
const phase=(r:Revision,today:string)=>r.completed?2:r.date<today?1:0
export function chapterRevisions(rows:Revision[],id:string){
 const group=rows.filter(r=>r.chapterId===id)
 const history=group.filter(r=>r.completed).sort((a,b)=>b.completed!.localeCompare(a.completed!)||b.date.localeCompare(a.date))
 const next=group.find(r=>!r.completed)
 return {history,last:history[0]?.completed,next:next?.date}
}
type Props={focusId?:string,rows:Revision[],chapters:Chapter[],sessions:Session[],today:string,save:(action:string,data:unknown)=>Promise<unknown>}
export function Revisions({focusId,rows,chapters,sessions,today,save}:Props){
 const {day}=useFormats()
 const [tab,view]=useState(0),[subject,filter]=useState(''),[from,start]=useState(''),[to,end]=useState('')
 const [draft,edit]=useState<Revision|null>(null),[selected,choose]=useState(subjects[0]),[finish,finishing]=useState(false)
 const [next,schedule]=useState(''),[nextTime,setNextTime]=useState(''),[minutes,setMinutes]=useState(''),[error,fail]=useState(''),[busy,lock]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(draft&&!dialog.current?.open)dialog.current?.showModal()},[draft])
 const byId=new Map(chapters.map(c=>[c.id,c]))
 const counts=[rows.filter(r=>!r.completed&&r.date===today).length,rows.filter(r=>!r.completed&&r.date>today).length,rows.filter(r=>phase(r,today)===1).length,rows.filter(r=>r.completed?.startsWith(today.slice(0,7))).length]
 const list=rows.filter(r=>{const date=r.completed||r.date;return phase(r,today)===tab&&(!subject||byId.get(r.chapterId)?.subject===subject)&&(!from||date>=from)&&(!to||date<=to)}).sort((a,b)=>tab===2?b.completed!.localeCompare(a.completed!):a.date.localeCompare(b.date)||a.time.localeCompare(b.time))
 useEffect(()=>{const row=rows.find(r=>r.id===focusId);if(row)open(row)},[])
 function open(row?:Revision,complete=false){
   edit(row?{...row}:{id:crypto.randomUUID(),chapterId:'',date:'',time:'',notes:'',completed:null,sessionId:null})
   choose(row?byId.get(row.chapterId)!.subject:subject||subjects[0]);finishing(complete);schedule('');setNextTime('');setMinutes('');fail('')
 }
 async function submit(){
   if(!draft||busy)return
   lock(true)
   try{
     const action=finish?'revision-complete':rows.some(r=>r.id===draft.id)?'revision-edit':'revision-create'
     const data=finish?{id:draft.id,sessionId:draft.sessionId,minutes:minutes?Number(minutes):null,nextDate:next,nextTime}:draft
     if(await save(action,data)){view(finish?2:phase(draft,today));edit(null)}
     else fail('Could not save. Check for a duplicate chapter, date and time or an already linked session.')
   }finally{lock(false)}
 }
 return <section className="rv"><div className="ctHeading"><h2>Revisions</h2><button className="ctGold" onClick={()=>open()}><Plus size={16}/>Schedule revision</button></div>
 <div className="bkStats rvStats">{['Due today','Upcoming','Overdue','Completed this month'].map((v,i)=>{const Icon=[CalendarClock,CalendarDays,ClockAlert,CheckCheck][i];return <div key={v}><Icon size={19}/><span>{v}<strong>{counts[i]}</strong></span></div>})}</div>
 <nav className="exViews" aria-label="Revision views">{tabs.map((v,i)=><button key={v} aria-pressed={tab===i} onClick={()=>view(i)}>{v}</button>)}</nav>
 <div className="bkFilters"><label>Subject<select aria-label="Filter revisions by subject" value={subject} onChange={e=>filter(e.target.value)}><option value="">All subjects</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>From<input type="date" value={from} onChange={e=>start(e.target.value)}/></label><label>Through<input type="date" min={from} value={to} onChange={e=>end(e.target.value)}/></label></div>
 <div className="bkTable"><div className="ctTable"><table><thead><tr>{['Chapter','Scheduled','Status','Revision count','Last completed','Next scheduled','Actions'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{list.map(r=>{
 const c=byId.get(r.chapterId)!,stats=chapterRevisions(rows,c.id),status=r.completed?'Completed':r.date<today?'Overdue':r.date===today?'Due today':'Upcoming'
 return <tr key={r.id}><td><strong>{c.name}</strong><small style={{color:inks[subjects.indexOf(c.subject)]}}>{c.subject} · Class {c.grade}</small>{r.notes&&<details><summary>Revision notes</summary><p>{r.notes}</p></details>}</td>
 <td><Day value={r.date}/><small><Clock value={r.time}/></small></td><td><span className={'ctBadge rv'+status.replace(' ','')}>{status}</span>{r.completed&&<small><Day value={r.completed}/></small>}{r.sessionId&&<small>Study Log linked</small>}</td><td>{stats.history.length}</td><td>{stats.last?<Day value={stats.last}/>:'—'}</td><td>{stats.next?<Day value={stats.next}/>:'—'}</td><td>
 {!r.completed&&<button aria-label={'Complete '+c.name} onClick={()=>open(r,true)}><Check size={16}/></button>}<button aria-label={'Edit '+c.name} onClick={()=>open(r)}><Pencil size={15}/></button><button aria-label={'Delete '+c.name} onClick={async()=>await confirmAction('Delete this revision? Linked study time will be kept.')&&save('revision-delete',r)}><Trash2 size={15}/></button></td></tr>
 })}</tbody></table>{!list.length&&<p>No revisions match this view and date range.</p>}</div></div>
 {draft&&<dialog ref={dialog} aria-label="Revision editor" onCancel={()=>edit(null)}><form onSubmit={e=>{e.preventDefault();submit()}}><h2>{finish?'Complete revision':rows.some(r=>r.id===draft.id)?'Edit revision':'Schedule revision'}</h2>
 {finish?<p>{byId.get(draft.chapterId)?.name} · {today}</p>:<>
 <label>Subject<select value={selected} onChange={e=>{choose(e.target.value);edit({...draft,chapterId:'',sessionId:null})}}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Chapter<select required value={draft.chapterId} onChange={e=>edit({...draft,chapterId:e.target.value,sessionId:null})}><option value="">Choose chapter</option>{chapters.filter(c=>c.subject===selected).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
 <label>Revision date<input type="date" required value={draft.date} onChange={e=>edit({...draft,date:e.target.value})}/></label>
 <label>End time (optional)<input type="time" value={draft.endTime||''} onChange={e=>edit({...draft,endTime:e.target.value})}/></label><label>Scheduled time (optional)<input type="time" value={draft.time} onChange={e=>edit({...draft,time:e.target.value})}/></label>
 <label>Revision notes<textarea rows={2} maxLength={3000} value={draft.notes} onChange={e=>edit({...draft,notes:e.target.value})}/></label></>}
 <label>Linked Study Log entry<select disabled={!draft.chapterId||!!minutes} value={draft.sessionId||''} onChange={e=>edit({...draft,sessionId:e.target.value||null})}><option value="">Unlinked</option>{sessions.filter(s=>s.chapterId===draft.chapterId&&!rows.some(r=>r.id!==draft.id&&r.sessionId===s.id)).map(s=><option key={s.id} value={s.id}>{day(s.date)} · {s.title} · {s.minutes} min</option>)}</select></label>
 {finish&&<><label>Log new study minutes (optional)<input type="number" min={1} max={1440} disabled={!!draft.sessionId} value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><label>Next revision date (optional)<input type="date" min={today} value={next} onChange={e=>schedule(e.target.value)}/></label>
 {next&&<label>Next revision time (optional)<input type="time" value={nextTime} onChange={e=>setNextTime(e.target.value)}/></label>}</>}
 {error&&<p role="alert">{error}</p>}<div className="exActions"><button disabled={busy} className="ctGold">{finish?'Confirm completion':'Save revision'}</button><button type="button" onClick={()=>edit(null)}>Cancel</button></div></form></dialog>}</section>
}
