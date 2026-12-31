import {Day,Clock,useFormats} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {subjectColors} from './subject-colors'
import {TimeFields} from './TimeFields'
﻿import {chapterRevisions,type Revision} from './Revisions'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {Atom,FlaskConical,Pi,Search,MoreVertical,Plus,ArrowLeft} from 'lucide-react'
import './tracker.css'
const states=['Not started','In progress','Completed']
const subjects=['Physics','Chemistry','Mathematics']
const colors=subjectColors
const scopeOptions=['JEE only','Board only','JEE + Board']
const status=(value:number)=>states[value===0?0:value===100?2:1]
const score=(value:string)=>[0,50,100][states.indexOf(value)]
const time=(m:number)=>Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'
function badge(value:string){return <span className={'ctBadge s'+states.indexOf(value)}>{value}</span>}
const blank={id:'',name:'',subject:'Physics',scope:'JEE only',grade:11,theory:0,classNotes:0,ncert:0,aakash:0,pyq:0,testStatus:'Pending',testDate:'',override:null as number|null}
export type Chapter=typeof blank & {startTime?:string,endTime?:string,prep?:string|null}
const prep=(c:Chapter)=>c.prep??status((c.aakash+c.pyq)/2)
export const completion=(c:Chapter)=>c.override??Math.round((c.theory+c.classNotes+c.ncert+(c.prep?2*score(c.prep):c.aakash+c.pyq)+(c.testStatus==='Completed'?100:0))/6)
const overall=(c:Chapter)=>c.override!=null?status(c.override):status((c.theory+c.classNotes+c.ncert+(c.prep?2*score(c.prep):c.aakash+c.pyq)+(c.testStatus==='Completed'?100:0))/6)
export function Tracker({linked,focusId,chapters,minutes,save,examLinks,revisions}:{linked:(id:string)=>boolean,focusId?:string,revisions:Revision[],chapters:Chapter[],minutes:(id:string)=>number,save:(action:string,c:Chapter)=>Promise<unknown>,examLinks:(id:string)=>{id:string,name:string,date:string,open:()=>void}[]}){
 const {day}=useFormats()
 const [draft,edit]=useState<Chapter|null>(null)
 const [query,search]=useState('')
 const [grade,filter]=useState('')
 const [subject,choose]=useState('')
 const [scope,setScope]=useState('')
 const [state,setState]=useState('')
 const [selected,select]=useState(focusId||'')
 const [menu,setMenu]=useState('')
 const [error,setError]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(draft&&!dialog.current?.open)dialog.current?.showModal()},[draft])
 useEffect(()=>{
   if(!menu)return
   const dismiss=(e:PointerEvent)=>{if(!(e.target as Element).closest('.ctActions'))setMenu('')}
   document.addEventListener('pointerdown',dismiss)
   return ()=>document.removeEventListener('pointerdown',dismiss)
 },[menu])
 const detail=chapters.find(c=>c.id===selected)
 const rows=chapters.filter(c=>(!subject||subject===c.subject)&&(!grade||String(c.grade)===grade)&&(!scope||c.scope===scope)&&(!state||overall(c)===state)&&(c.name+' '+c.subject).toLowerCase().includes(query.trim().toLowerCase()))
 const [pending,lock]=useState(false)
 async function commit(action:string,c:Chapter){
   lock(true)
   try{if(await save(action,c)){edit(null);setError('')}else setError('Could not save. Check the chapter name and values.')}finally{lock(false)}
 }
 function start(c:Chapter){setError('');setMenu('');edit({...c})}
 return <section className="ct">
 {detail?<><button className="link" onClick={()=>select('')}><ArrowLeft size={16}/>Chapter tracker</button><div className="ctHeading"><h2>{detail.name}</h2><button className="ctGold" onClick={()=>start(detail)}>Edit chapter</button></div>
 <p>{detail.subject} · Class {detail.grade} · {detail.scope}</p>
 <section className="panel"><h3>Revision history</h3><p>{chapterRevisions(revisions,detail.id).history.length} completed · Last: {day(chapterRevisions(revisions,detail.id).last)||"—"} · Next scheduled: {day(chapterRevisions(revisions,detail.id).next)||"—"}</p>{chapterRevisions(revisions,detail.id).history.map(r=><div className="entry" key={r.id}><div><Day value={r.completed}/><small>Scheduled <Day value={r.date}/> <Clock value={r.time}/></small>{r.notes}</div></div>)}</section>
 {examLinks(detail.id).map(e=><button className="examJump" key={e.id} onClick={e.open}>{e.name} · <Day value={e.date}/></button>)}
 <dl className="ctFacts">{Object.entries({'Overall status':overall(detail),'NCERT':status(detail.ncert),'JEE preparation':prep(detail),'Theory':status(detail.theory),'Class notes':status(detail.classNotes),'Aakash module':status(detail.aakash),'PYQs':status(detail.pyq),'Chapter test':detail.testStatus,'Test date':day(detail.testDate)||'Unscheduled','Study time':time(minutes(detail.id)),'Manual override':detail.override==null?'Automatic':detail.override+'%'}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{states.includes(value)?badge(value):value}</dd></div>)}</dl></>:<>
 <div className="ctHeading"><h2>Chapter tracker</h2><button className="ctGold" onClick={()=>start({...blank,subject:subject||'Physics'})}><Plus size={18}/>Add chapter</button></div>
 <div className="ctSubjects">{subjects.map((s,i)=>{const Icon=[Atom,FlaskConical,Pi][i],group=chapters.filter(c=>c.subject===s);return <button key={s} style={{'--accent':colors[i]} as CSSProperties} aria-pressed={subject===s} onClick={()=>choose(subject===s?'':s)}><Icon/><span><strong>{s}</strong><small>{group.filter(c=>overall(c)==='Completed').length}/{group.length} completed</small></span></button>})}</div>
 <div className="ctFilters"><div className="segments">{['11','12',''].map(v=><button key={v} aria-pressed={v===grade} onClick={()=>filter(v)}>{v?'Class '+v:'All classes'}</button>)}</div>
 <label className="ctSearch"><Search size={17}/><input aria-label="Find chapter" placeholder="Search chapters…" value={query} onChange={e=>search(e.target.value)}/></label>
 <select aria-label="Status filter" value={state} onChange={e=>setState(e.target.value)}><option value="">Status: All</option>{states.map(v=><option key={v}>{v}</option>)}</select>
 <select aria-label="Syllabus filter" value={scope} onChange={e=>setScope(e.target.value)}><option value="">Syllabus: All</option>{scopeOptions.map(v=><option key={v}>{v}</option>)}</select></div>
 <div className="ctTable"><table><thead><tr>{['Chapter','Class','Syllabus','NCERT','JEE prep','Status','Study time','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(c=><tr key={c.id} onClick={()=>{select(c.id);setMenu('')}}><td><button className="ctName">{c.name}</button></td><td>Class {c.grade}</td><td><span className="ctBadge scope">{c.scope}</span></td><td>{badge(status(c.ncert))}</td><td>{badge(prep(c))}</td><td>{badge(overall(c))}</td><td>{time(minutes(c.id))}</td>
 <td className="ctActions" onClick={e=>e.stopPropagation()} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu('')}} onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.querySelector('button')?.focus();setMenu('')}}}>
 <button aria-label={'Actions for '+c.name} aria-expanded={menu===c.id} onClick={()=>setMenu(menu===c.id?'':c.id)}><MoreVertical size={18}/></button>
 {menu===c.id&&<div className="ctMenu"><button onClick={()=>start(c)}>Edit</button><button onClick={async()=>{setMenu('');if(await confirmAction('Delete this chapter and its linked backlogs and revisions? Logged sessions will be kept.'))commit('chapter-delete',c)}}>Delete</button></div>}</td></tr>)}</tbody></table>{!rows.length&&<p>No chapters match these filters.</p>}</div>
 <footer className="ctTotals"><b>{rows.length} chapters</b><span>NCERT completed · {rows.filter(c=>c.ncert===100).length}</span><span>JEE completed · {rows.filter(c=>prep(c)==='Completed').length}</span><span>Study time · {time(rows.reduce((n,c)=>n+minutes(c.id),0))}</span></footer></>}
 {draft&&<dialog ref={dialog} aria-label="Chapter editor" onCancel={()=>edit(null)}><form onSubmit={e=>{e.preventDefault();commit(draft.id?'chapter-edit':'chapter-add',draft)}}>
 <h2>{draft.id?'Edit chapter':'Add chapter'}</h2>
 {draft.id&&linked(draft.id)&&<p>Linked study sessions, exams, backlogs or revisions lock this chapter’s subject to preserve history.</p>}
 <label>Chapter name<input required maxLength={150} value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
 {(['subject','scope','grade','testStatus'] as const).map((key,i)=><label key={key}>{['Subject','Classification','Class','Chapter test'][i]}<select disabled={key==='subject'&&!!draft.id&&linked(draft.id)} value={draft[key]} onChange={e=>edit({...draft,[key]:key==='grade'?Number(e.target.value):e.target.value})}>
 {[['Physics','Chemistry','Mathematics'],['JEE only','Board only','JEE + Board'],['11','12'],['Pending','Scheduled','Completed']][i].map(v=><option key={v}>{v}</option>)}</select></label>)}
 <TimeFields value={draft} change={(k,v)=>edit({...draft,[k]:v})}/>
 <label>Test date<input type="date" required={draft.testStatus==='Scheduled'} value={draft.testDate} onChange={e=>edit({...draft,testDate:e.target.value})}/></label>
 {(['theory','classNotes'] as const).map((k,i)=><label key={k}><input style={{width:'auto',display:'inline'}} type="checkbox" checked={draft[k]===100} onChange={e=>edit({...draft,[k]:e.target.checked?100:0})}/> {['Theory complete','Class notes complete'][i]}</label>)}
 <label>NCERT status<select value={status(draft.ncert)} onChange={e=>edit({...draft,ncert:score(e.target.value)})}>{states.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>JEE preparation<select value={draft.prep??''} onChange={e=>edit({...draft,prep:e.target.value||null})}><option value="">From Aakash and PYQs · {prep({...draft,prep:null})}</option>{states.map(v=><option key={v}>{v}</option>)}</select></label>
 {(['aakash','pyq'] as const).map(k=><label key={k}>{k==='aakash'?'Aakash module status':'PYQ status'}<select value={status(draft[k])} onChange={e=>edit({...draft,[k]:score(e.target.value)})}>{states.map(v=><option key={v}>{v}</option>)}</select></label>)}
 <label>Manual completion % (optional)<input type="number" min={0} max={100} value={draft.override??''} onChange={e=>edit({...draft,override:e.target.value===''?null:Number(e.target.value)})}/></label> <p>Completion {completion(draft)}% · Linked study {minutes(draft.id)} min</p>
 <button disabled={pending} className="primary">Save chapter</button> <button type="button" onClick={()=>edit(null)}>Cancel</button>
 {error&&<p role="alert">{error}</p>}</form></dialog>}
 </section>
}



