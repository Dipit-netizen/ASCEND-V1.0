import {Day,useFormats} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {useState,type FormEvent} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight,Dumbbell,FileText,Footprints,Moon,Upload} from 'lucide-react'
import type {CalendarItem} from './Calendar'
import './fitness.css'

type Day={kind:'day',id:string,attendance:string,water:number|null,bed:string,wake:string,summary:string}
type Split={kind:'split',id:string,title:string,groups:string,exercises:string,rest:boolean,startTime:string,endTime:string,since:string}
type Run={kind:'run',id:string,status:string,distance:number|null,duration:number|null,notes:string}
type Scan={kind:'document',id:string,date:string,name:string,mime:string,notes:string}
export type FitnessRow=Day|Split|Run|Scan
type Props={addWorkout:()=>void,rows:FitnessRow[],legacy:Old[],today:string,focusId:string,focusDate:string,save:Save}
export function Fitness({addWorkout,rows,legacy,today,focusId,focusDate,save}:Props){
 const {clock,weekStart}=useFormats()
 const weekOrder=weekStart==='Monday'?[1,2,3,4,5,6,0]:[0,1,2,3,4,5,6]
 const [tab,select]=useState(focusId==='sunday-run'?'Running':focusId.startsWith('split-')?'Daily Tracker':'Overview')
 const [date,choose]=useState(focusId?focusDate||today:today),[index,selectDay]=useState(local(today).getDay())
 const [notice,tell]=useState(''),[saving,lock]=useState(false)
 async function commit(action:string,r:unknown){lock(true);tell('');try{const ok=await save(action,r);tell(ok?'Saved locally.':'Could not save. Check the values and try again.');return ok}finally{lock(false)}}
 const days=rows.filter((r):r is Day=>r.kind==='day'),plans=rows.filter((r):r is Split=>r.kind==='split'),runs=rows.filter((r):r is Run=>r.kind==='run')
 const daily=days.find(r=>r.id===date),todayPlan=plans.find(r=>Number(r.id)===local(today).getDay())
 const selectedPlan=plans.find(p=>+p.id===local(date).getDay()&&p.since<=date)
 const month=local(date);month.setDate(1)
 const monthDays=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
 function move(n:number){const d=new Date(month);d.setMonth(d.getMonth()+n);choose(iso(d))}
 return <section className="fit"><nav className="filters" aria-label="Fitness sections">{tabs.map(t=><button aria-pressed={t===tab} className={t===tab?'active':''} key={t} onClick={()=>{select(t);tell('')}}>{t}</button>)}</nav>
 <fieldset disabled={saving}><legend className="fitHidden">{tab}</legend>
 {tab==='Overview'&&<><div className="fitLead"><Dumbbell/><div><small>TODAY’S WORKOUT</small><h2>{todayPlan?.title||'No weekly plan for today'}</h2><p>{[todayPlan?.groups,clock(todayPlan?.startTime),days.find(r=>r.id===today)?.attendance].filter(Boolean).join(' · ')}</p></div><button onClick={()=>{choose(today);select('Daily Tracker')}}>Open daily tracker</button></div>
 <div className="fitCards">{plans.map(p=><button key={p.id} onClick={()=>{selectDay(+p.id);select('Workout Planner')}}><small>{weekday[+p.id]}</small><strong>{p.title}</strong>{p.rest?'Planned rest':p.groups}</button>)}</div></>}
 {tab==='Daily Tracker'&&<><div className="fitLead"><CalendarDays/><h2>{month.toLocaleDateString('en',{month:'long',year:'numeric'})}</h2><button aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft/></button><button onClick={()=>choose(today)}>Today</button><button aria-label="Next month" onClick={()=>move(1)}><ChevronRight/></button></div>
 <div className="fitMonth">{weekOrder.map(i=><b key={i}>{weekday[i].slice(0,3)}</b>)}{Array.from({length:(month.getDay()-weekOrder[0]+7)%7},(_,i)=><span key={'pad'+i}/>)}{Array.from({length:monthDays},(_,i)=>{const d=date.slice(0,8)+String(i+1).padStart(2,'0'),r=days.find(x=>x.id===d),w=local(d).getDay(),p=plans.find(x=>+x.id===w&&x.since<=d)
 return <button key={d} aria-label={'Track '+d} aria-pressed={d===date} onClick={()=>choose(d)}><strong>{i+1}</strong><small>{r?.attendance&&r.attendance!=='Unlogged'?r.attendance:p?.rest?'Planned rest':p?.title}</small>{r?.water!=null&&<small>{r.water} mL</small>}{r?.bed&&r.wake&&<small>{sleep(r.bed,r.wake)} sleep</small>}{w===0&&<em>{runs.find(x=>x.id===d)?.status||'Sunday activity'}</em>}</button>})}</div>
 {selectedPlan&&<article className="fitDoc"><Dumbbell/><div><small>{selectedPlan.rest?'Planned rest':'Scheduled workout'} · {[clock(selectedPlan.startTime),clock(selectedPlan.endTime)].filter(Boolean).join('–')||'All day'}</small><h3>{selectedPlan.title}</h3><p>{[selectedPlan.groups,selectedPlan.exercises].filter(Boolean).join('\n')}</p></div><button onClick={()=>{selectDay(+selectedPlan.id);select('Workout Planner')}}>Edit weekly plan</button></article>}
 <Daily key={date} date={date} row={daily} save={commit}/></>}
 {tab==='Workout Planner'&&<><div className="fitCards">{weekOrder.map(i=>{const w=weekday[i],p=plans.find(r=>+r.id===i);return <button key={w} aria-pressed={index===i} onClick={()=>selectDay(i)}><small>{w}</small><strong>{p?.title||'Unplanned'}</strong>{p?.groups}</button>})}</div>
 <Plan key={index+'-'+plans.some(p=>+p.id===index)} index={index} row={plans.find(p=>+p.id===index)} today={today} save={commit}/><button onClick={()=>{choose(today);select('Daily Tracker')}}>Record workout attendance</button> <button onClick={addWorkout}>Add dated workout</button></>}
 {(tab==='Overview'||tab==='Workout Planner')&&legacy.length>0&&<section className="fitLegacy"><h3>Dated workouts</h3>{legacy.map(r=><article className="fitDoc" id={'record-'+r.id} key={r.id}><div><small><Day value={r.date}/></small><strong>{r.title}</strong></div><button onClick={()=>commit('toggle',r)}>{r.done?'Completed':'Mark complete'}</button><button onClick={async()=>await confirmAction('Delete workout?')&&commit('delete',r)}>Delete</button></article>)}</section>}
 {tab==='Running'&&<Running runs={runs} date={date} choose={choose} save={commit}/>}
 {tab==='Health Records'&&<Documents rows={rows.filter((r):r is Scan=>r.kind==='document')} save={commit}/>}
 </fieldset><p role="status">{notice}</p></section>
}
type Save=(action:string,payload:unknown)=>Promise<unknown>
type Old={id:string,title:string,date:string,done:number}
const weekday=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const tabs=['Overview','Daily Tracker','Workout Planner','Running','Health Records']
const local=(date:string)=>new Date(date+'T12:00')
function iso(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function sleep(bed:string,wake:string){if(!bed||!wake)return '—';const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));const n=(minutes(wake)-minutes(bed)+1440)%1440;return Math.floor(n/60)+'h '+n%60+'m'}
export function fitnessEvents(rows:FitnessRow[]):CalendarItem[]{
 const base={source:'Fitness & Gym',recurrence:'Weekly'}
 const events:CalendarItem[]=[{...base,id:'sunday-run',date:'2000-01-02',category:'Running',title:'Sunday activity'}]
 for(const r of rows)if(r.kind==='split'){
 const start=local(r.since);start.setDate(start.getDate()+(Number(r.id)-start.getDay()+7)%7)
 events.push({...base,id:'split-'+r.id,date:iso(start),category:r.rest?'Planned rest':'Workout',title:r.title||(r.rest?'Rest day':'Workout'),startTime:r.startTime,endTime:r.endTime})
 }
 return events
}
function formData(e:FormEvent<HTMLFormElement>){e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>}
const num=(s:string)=>s===''?null:Number(s)
function Daily({date,row,save}:{date:string,row?:Day,save:Save}){
 const [bed,setBed]=useState(row?.bed||''),[wake,setWake]=useState(row?.wake||'')
 return <form className="fitForm" onSubmit={e=>{const f=formData(e);save('fitness-save',{kind:'day',id:date,...f,water:num(f.water),bed,wake})}}>
 <h3><Day value={date}/></h3>
 <label>Gym attendance<select name="attendance" defaultValue={row?.attendance||'Unlogged'}>{['Unlogged','Attended','Rest'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Water (mL)<input name="water" type="number" min="0" defaultValue={row?.water??''}/></label>
 <label>Actual bedtime<input type="time" value={bed} onChange={e=>setBed(e.target.value)}/></label><label>Wake-up time<input type="time" value={wake} onChange={e=>setWake(e.target.value)}/></label>
 <p><Moon size={15}/> Sleep duration · {sleep(bed,wake)}</p><label>Food and wellbeing summary<textarea name="summary" maxLength={3000} defaultValue={row?.summary}/></label><button className="ctGold">Save day</button></form>
}
function Plan({index,row,today,save}:{index:number,row?:Split,today:string,save:Save}){
 return <form className="fitForm" onSubmit={e=>{const f=formData(e);save('fitness-save',{kind:'split',id:String(index),since:row?.since||today,...f,rest:f.type==='Rest day'})}}><h3>{weekday[index]} plan</h3>
 <label>Plan name<input required name="title" maxLength={100} defaultValue={row?.title}/></label><label>Day type<select name="type" defaultValue={row?.rest?'Rest day':'Workout'}><option>Workout</option><option>Rest day</option></select></label>
 <label>Muscle groups<input name="groups" maxLength={300} defaultValue={row?.groups}/></label><label>Exercises (one per line)<textarea name="exercises" maxLength={3000} defaultValue={row?.exercises}/></label>
 <label>Start time (optional)<input type="time" name="startTime" defaultValue={row?.startTime}/></label><label>End time (optional)<input type="time" name="endTime" defaultValue={row?.endTime}/></label>
 <button className="ctGold">Save weekly plan</button>{row&&<button type="button" onClick={async()=>await confirmAction('Remove this weekly plan?')&&save('fitness-delete',row)}>Remove plan</button>}</form>
}
function Running({runs,date,choose,save}:{runs:Run[],date:string,choose:(d:string)=>void,save:Save}){
 const row=runs.find(r=>r.id===date)
 const {day}=useFormats()
 const best=runs.filter(r=>r.status==='Completed'&&r.distance!=null).sort((a,b)=>b.distance!-a.distance!)[0]
 const longest=runs.filter(r=>r.status==='Completed'&&r.duration!=null).sort((a,b)=>b.duration!-a.duration!)[0]
 return <><section className="fitLead"><Footprints/><div><h2>Sunday activity</h2><p>Every Sunday in Calendar · {best?'Longest recorded run: '+best.distance+' km on '+day(best.id):'No personal distance record yet.'}</p></div></section>
 {longest&&<p>Longest recorded duration · {longest.duration} minutes on <Day value={longest.id}/></p>}
 <form className="fitForm" key={date} onSubmit={e=>{const f=formData(e);save('fitness-save',{kind:'run',id:date,...f,distance:num(f.distance),duration:num(f.duration)})}}>
 <label>Activity date<input type="date" required value={date} onChange={e=>e.target.value&&choose(e.target.value)}/></label>
 <label>Activity status<select name="status" defaultValue={row?.status}>{['Completed','Postponed','Rest'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Distance (km, optional)<input name="distance" type="number" step="any" min="0" defaultValue={row?.distance??''}/></label><label>Duration (minutes, optional)<input name="duration" type="number" step="any" min="0" defaultValue={row?.duration??''}/></label>
 <label>Activity notes<textarea name="notes" maxLength={3000} defaultValue={row?.notes}/></label><button className="ctGold">Save activity</button></form>
 <div className="fitCards">{runs.slice().sort((a,b)=>b.id.localeCompare(a.id)).map(r=><button key={r.id} onClick={()=>choose(r.id)}><strong><Day value={r.id}/></strong>{r.status}{r.distance!=null?' · '+r.distance+' km':''}</button>)}</div></>
}
async function encode(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})}
function candidate(value:string){const m=value.match(/(?:^|\D)((?:19|20)\d\d)[-_:. ]?(\d\d)[-_:. ]?(\d\d)(?![a-z])/i);if(!m)return '';const d=m.slice(1).join('-');return Number.isFinite(local(d).getTime())&&iso(local(d))===d?d:''}
function Documents({rows,save}:{rows:Scan[],save:Save}){
 const [edit,setEdit]=useState<Scan|null>(null),[data,setData]=useState(''),[error,fail]=useState(''),[busy,lock]=useState(false)
 async function load(file:File){
 fail('');lock(true)
 try{if(!['application/pdf','image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Choose a PDF, PNG, JPEG or WebP up to 8 MB.')
 let date=candidate(file.name)
 if(!date&&file.type==='application/pdf'){const meta=(await file.text()).match(/\/CreationDate\s*\(D:(\d{8})/);if(meta)date=candidate(meta[1])}
 setData(await encode(file));setEdit({kind:'document',id:crypto.randomUUID(),date,name:file.name,mime:file.type,notes:''})
 }catch(e){fail(e instanceof Error?e.message:'Could not read file.')}finally{lock(false)}
 }
 return <><div className="fitLead"><FileText/><div><h2>Document archive</h2><p>InBody scans and clinician notes · stored on this PC</p></div><label className="fitUpload"><Upload size={16}/>Upload scan<input aria-label="Upload scan" type="file" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e=>{const f=e.target.files?.[0];if(f)load(f);e.target.value=''}}/></label></div>
 {error&&<p role="alert">{error}</p>}{edit&&<form className="fitForm" onSubmit={async e=>{e.preventDefault();lock(true);try{if(await save('fitness-save',{...edit,...(data?{data}:{})})){setEdit(null);setData('')}}finally{lock(false)}}}><label>Document name<input required maxLength={200} value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label><label>Document date<input required type="date" value={edit.date} onChange={e=>setEdit({...edit,date:e.target.value})}/></label><label>Clinician notes<textarea maxLength={3000} value={edit.notes} onChange={e=>setEdit({...edit,notes:e.target.value})}/></label><button disabled={busy} className="ctGold">Save document</button><button type="button" disabled={busy} onClick={()=>{setEdit(null);setData('')}}>Cancel</button></form>}
 {rows.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(r=><article className="fitDoc" key={r.id}><FileText/><div><small><Day value={r.date}/></small><h3>{r.name}</h3><p>{r.notes}</p></div><button disabled={busy} onClick={()=>{setEdit(r);setData('')}}>Edit details</button><a download={r.name} href={'/api/fitness-file/'+r.id}>Export file</a><button disabled={busy} onClick={async()=>await confirmAction('Delete this document and its notes?')&&save('fitness-delete',r)}>Delete</button></article>)}{!rows.length&&<p>No documents archived.</p>}</>
}
