import {Day} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {subjectColors} from './subject-colors'
﻿import {TimeFields} from './TimeFields'
import {useEffect,useRef,useState} from 'react'
import {Layers,Clock3,AlarmClock,CheckCheck,Plus,Search,Pencil,Trash2} from 'lucide-react'
import type {Chapter} from './Tracker'
import './backlogs.css'

export type Backlog={startTime?:string,endTime?:string,id:string,chapterId:string,priority:string,target:string,status:string}
const priorities=['High','Medium','Low']
const statuses=['Not started','In progress','Completed']
const subjects=['Physics','Chemistry','Mathematics']
const colors=subjectColors
const days=(date:string,today:string)=>(Date.parse(date)-Date.parse(today))/86400000
type Props={focusId?:string,rows:Backlog[],chapters:Chapter[],today:string,save:(action:string,row:unknown)=>Promise<unknown>}
export function Backlogs({focusId,rows,chapters,today,save}:Props){
 const [query,search]=useState(''),[subject,filterSubject]=useState(''),[grade,filterGrade]=useState(''),[priority,filterPriority]=useState(''),[status,filterStatus]=useState(''),[sort,order]=useState('Target date')
 const [draft,edit]=useState<Backlog|null>(null),[draftSubject,choose]=useState('Physics'),[busy,lock]=useState(false),[error,fail]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(draft&&!dialog.current?.open)dialog.current?.showModal()},[draft])
 const byId=new Map(chapters.map(c=>[c.id,c]))
 const active=rows.filter(r=>r.status!=='Completed')
 const counts=[active.length,active.filter(r=>r.status==='In progress').length,active.filter(r=>r.target<today).length,rows.length-active.length]
 const visible=rows.filter(r=>{
   const c=byId.get(r.chapterId)
   return c&&(!subject||subject===c.subject)&&(!grade||grade===String(c.grade))&&(!priority||priority===r.priority)&&(!status||status===r.status)&&(c.name+' '+c.subject).toLowerCase().includes(query.trim().toLowerCase())
 }).sort((a,b)=>{
   if(sort==='Priority'){const n=priorities.indexOf(a.priority)-priorities.indexOf(b.priority);if(n)return n}
   if(sort==='Chapter')return byId.get(a.chapterId)!.name.localeCompare(byId.get(b.chapterId)!.name)
   return a.target.localeCompare(b.target)||a.id.localeCompare(b.id)
 })
 useEffect(()=>{const row=rows.find(r=>r.id===focusId);if(row)open(row)},[])
 function open(row?:Backlog){
   choose(row?byId.get(row.chapterId)!.subject:subject||subjects[0]);fail('')
   edit(row?{...row}:{id:crypto.randomUUID(),chapterId:'',priority:'Medium',target:today,status:'Not started'})
 }
 async function submit(){
   if(!draft)return
   if(draft.status!=='Completed'&&active.some(r=>r.id!==draft.id&&r.chapterId===draft.chapterId)){fail('This chapter already has an active backlog.');return}
   lock(true)
   try{if(await save(rows.some(r=>r.id===draft.id)?'backlog-edit':'backlog-create',draft))edit(null);else fail('Could not save. Check the chapter and active backlogs.')}finally{lock(false)}
 }
 function select(label:string,value:string,change:(v:string)=>void,options:string[],all?:string){
   return <label>{label}<select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{all&&<option value="">{all}</option>}{options.map(v=><option key={v}>{v}</option>)}</select></label>
 }
 function table(history:boolean){
   const list=visible.filter(r=>(r.status==='Completed')===history)
   return <section className="bkTable"><h3>{history?'Completed history':'Active backlogs'} <small>{list.length}</small></h3>
   {list.length?<div className="ctTable"><table><thead><tr>{['Chapter','Subject','Class','Priority','Target date','Status','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{list.map(r=>{
     const c=byId.get(r.chapterId)!,left=days(r.target,today)
     return <tr key={r.id}><td><strong>{c.name}</strong></td><td style={{color:colors[subjects.indexOf(c.subject)]}}>{c.subject}</td><td>{c.grade}</td>
     <td><span className={'ctBadge priority'+r.priority}>{r.priority}</span></td><td><Day value={r.target}/>{!history&&left<=0&&<small className="deadline">{left===0?'Due today':Math.abs(left)+'d overdue'}</small>}</td><td><span className={'ctBadge s'+statuses.indexOf(r.status)}>{r.status}</span></td>
     <td><button aria-label={'Edit '+c.name} onClick={()=>open(r)}><Pencil size={15}/></button><button aria-label={'Delete '+c.name} onClick={async()=>await confirmAction('Delete this backlog?')&&save('backlog-delete',r)}><Trash2 size={15}/></button></td></tr>
   })}</tbody></table></div>:<p>{history?'No completed backlogs match.':'No active backlogs match.'}</p>}</section>
 }
 return <section className="bk"><div className="ctHeading"><h2>Backlogs</h2><button className="ctGold" onClick={()=>open()}><Plus size={17}/>Add Backlog</button></div>
 <div className="bkStats">{['Active','In progress','Overdue','Completed'].map((label,i)=>{const Icon=[Layers,Clock3,AlarmClock,CheckCheck][i];return <div key={label}><Icon size={19}/><span>{label}<strong>{counts[i]}</strong></span></div>})}</div>
 <div className="bkFilters"><label>Search<span><Search size={15}/><input aria-label="Search backlogs" placeholder="Chapter or subject" value={query} onChange={e=>search(e.target.value)}/></span></label>
 {select('Subject',subject,filterSubject,subjects,'All subjects')}{select('Class',grade,filterGrade,['11','12'],'Both classes')}{select('Priority',priority,filterPriority,priorities,'All priorities')}{select('Status',status,filterStatus,statuses,'All statuses')}{select('Sort by',sort,order,['Target date','Priority','Chapter'])}</div>
 {status!=='Completed'&&table(false)}{(!status||status==='Completed')&&table(true)}
 {draft&&<dialog ref={dialog} aria-label="Backlog editor" onCancel={()=>edit(null)}><form onSubmit={e=>{e.preventDefault();submit()}}><h2>{rows.some(r=>r.id===draft.id)?'Edit backlog':'Add backlog'}</h2>
 {select('Subject',draftSubject,v=>{choose(v);edit({...draft,chapterId:''})},subjects)}
 <label>Chapter<select required value={draft.chapterId} onChange={e=>edit({...draft,chapterId:e.target.value})}><option value="">Choose chapter</option>{chapters.filter(c=>c.subject===draftSubject).map(c=><option key={c.id} value={c.id}>{c.name} · Class {c.grade}</option>)}</select></label>
 {select('Priority',draft.priority,v=>edit({...draft,priority:v}),priorities)}<TimeFields value={draft} change={(k,v)=>edit({...draft,[k]:v})}/><label>Target completion date<input required type="date" value={draft.target} onChange={e=>edit({...draft,target:e.target.value})}/></label>
 {select('Status',draft.status,v=>edit({...draft,status:v}),statuses)}{error&&<p role="alert">{error}</p>}
 <div className="exActions"><button className="ctGold" disabled={busy}>Save backlog</button><button type="button" onClick={()=>edit(null)}>Cancel</button></div></form></dialog>}</section>
}

