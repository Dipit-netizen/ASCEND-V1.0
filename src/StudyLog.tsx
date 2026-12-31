import {useFormats} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {studyStarts} from './study-periods'
import {subjectColors} from './subject-colors'
import {TimeFields} from './TimeFields'
import {useEffect,useState} from 'react'
import {Timer,Clock3,PenLine,Play,Pause,Flag,BookOpen,CalendarDays} from 'lucide-react'
import type {Chapter} from './Tracker'
import './study.css'

const subjects=['Physics','Chemistry','Mathematics']
const inks=subjectColors
const modes=['Manual','Stopwatch','Pomodoro'] as const
type Mode=typeof modes[number]
type Draft={startTime?:string,endTime?:string,id:string,title:string,subject:string,date:string,minutes:number,chapterId?:string|null,activity?:string,notes?:string}
type TimerState={draft:Draft,mode:Mode,elapsed:number,start:number|null,review:boolean,focus:number,rest:number,cycles:number}
const timerKey='ascend.study.active.v1'
const fresh=(date:string):Draft=>({id:crypto.randomUUID(),title:'',subject:'Physics',date,minutes:45,activity:'',notes:'',chapterId:''})
const duration=(minutes:number)=>Math.floor(minutes/60)+'h '+minutes%60+'m'
const clock=(sec:number)=>[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':')
function readTimer():TimerState|null{
 try{return JSON.parse(sessionStorage.getItem(timerKey)??'null')}catch{return null}
}
export function timerView(t:TimerState,now:number){
 const elapsed=Math.max(0,t.elapsed+(t.start===null?0:now-t.start))
 if(t.mode==='Stopwatch'){
   const studied=Math.min(elapsed,86400000)
   return {elapsed:studied,studied,display:studied,phase:studied===86400000?'Daily session limit':'Elapsed time',ended:studied===86400000}
 }
 const focus=t.focus*60000,cycle=focus+t.rest*60000,end=cycle*(t.cycles-1)+focus
 const pos=Math.min(elapsed,end),offset=pos%cycle
 return {elapsed:pos,studied:Math.floor(pos/cycle)*focus+Math.min(offset,focus),
 display:pos===end?0:offset<focus?focus-offset:cycle-offset,
 phase:pos===end?'Cycles complete':(offset<focus?'Focus':'Break')+' · '+(1+Math.floor(pos/cycle))+' / '+t.cycles,ended:pos===end}
}
export function StudyLog({weekStart,focusId,sessions,chapters,today,save}:{weekStart:string,focusId?:string,sessions:Draft[],chapters:Chapter[],today:string,save:(action:string,r:unknown)=>Promise<unknown>}){
 const {day}=useFormats()
 const [timer,setTimer]=useState(readTimer)
 const [mode,setMode]=useState<Mode>(timer?.mode??'Manual')
 const [draft,setDraft]=useState<Draft>(()=>timer?.draft??fresh(today))
 const [editing,setEditing]=useState(false)
 useEffect(()=>{const r=sessions.find(s=>s.id===focusId);if(!r)return
 if(!timer){setDraft({...r});setMode('Manual');setEditing(true)}
 else document.getElementById('record-'+r.id)?.scrollIntoView({block:'center'})
 },[])
 const [now,tick]=useState(Date.now)
 const [focus,setFocus]=useState(timer?.focus??25),[rest,setRest]=useState(timer?.rest??5),[cycles,setCycles]=useState(timer?.cycles??4)
 const [busy,lock]=useState(false),[message,say]=useState('')
 const [from,since]=useState(''),[to,until]=useState(''),[subject,filter]=useState('')
 const [period,choose]=useState('Week')
 const view=timer?timerView(timer,now):null
 function persist(next:TimerState|null){
   if(next)sessionStorage.setItem(timerKey,JSON.stringify(next));else sessionStorage.removeItem(timerKey)
   setTimer(next);tick(Date.now())
 }
 useEffect(()=>{if(!timer||timer.start===null)return
   const id=setInterval(()=>tick(Date.now()),250);return ()=>clearInterval(id)
 },[timer])
 function field<K extends keyof Draft>(key:K,value:Draft[K]){
   const next={...draft,[key]:value,...(key==='subject'?{chapterId:''}:{})}
   setDraft(next);if(timer)persist({...timer,draft:next})
 }
 function reset(){persist(null);setDraft(fresh(today));setEditing(false)}
 async function submit(){
   if(busy)return
   lock(true)
   try{
     if(mode!=='Manual'&&!timer){persist({draft,mode,focus,rest,cycles,elapsed:0,start:Date.now(),review:false});say('');return}
     const minutes=timer?Math.max(1,Math.round(timerView(timer,Date.now()).studied/60000)):draft.minutes
     if(await save(editing?'session-edit':'session-save',{...draft,title:draft.title.trim()||draft.activity||draft.subject+' study',minutes})){
       reset();say('Session saved · '+duration(minutes))
     }
   }finally{lock(false)}
 }
 const starts=studyStarts(today,weekStart)
 const inPeriod=(p:string)=>sessions.filter(r=>r.date>=starts[p]&&r.date<=today)
 const sum=(rows:Draft[])=>rows.reduce((a,r)=>a+r.minutes,0)
 const slice=inPeriod(period),total=sum(slice)
 const history=sessions.filter(r=>(!from||r.date>=from)&&(!to||r.date<=to)&&(!subject||r.subject===subject)).sort((a,b)=>b.date.localeCompare(a.date))
 return <section className="study"><div className="ctHeading"><h2>Study log</h2><span>{sessions.length} sessions</span></div>
 <div className="studyStats">{Object.keys(starts).map(p=><button key={p} aria-pressed={period===p} onClick={()=>choose(p)}><CalendarDays size={17}/><span>{p==='Today'?p:'This '+p.toLowerCase()}<strong>{duration(sum(inPeriod(p)))}</strong></span></button>)}</div>
 <div className="studyGrid"><section className="panel"><h2>{editing?'Edit session':'Record a session'}</h2>
 <div className="studyModes">{modes.map((m,i)=>{const Icon=[PenLine,Clock3,Timer][i];return <button key={m} disabled={!!timer||editing} aria-pressed={mode===m} onClick={()=>{setMode(m);say('')}}><Icon size={15}/>{m}</button>})}</div>
 <form onSubmit={e=>{e.preventDefault();submit()}}>
 {mode!=='Manual'&&<div className="timerFace"><small>{timer?.review?'Review study time':view?.phase??mode}</small><strong>{clock(Math.floor((view?(timer?.review?view.studied:view.display):mode==='Pomodoro'?focus*60000:0)/1000))}</strong></div>}
 {mode==='Pomodoro'&&<div className="timerOptions">{[['Focus minutes',focus,setFocus,180],['Break minutes',rest,setRest,60],['Cycles',cycles,setCycles,8]].map(([name,n,set,max])=><label key={String(name)}>{String(name)}<input disabled={!!timer} type="number" required min="1" max={Number(max)} value={Number(n)||''} onChange={e=>(set as (v:number)=>void)(Number(e.target.value))}/></label>)}</div>}
 <div className="studyFields"><label>Subject<select value={draft.subject} onChange={e=>field('subject',e.target.value)}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
 <TimeFields value={draft} change={(k,v)=>field(k,v)}/>
 <label>Date<input type="date" required max={today} value={draft.date} onChange={e=>field('date',e.target.value)}/></label>
 <label>Chapter (optional)<select value={draft.chapterId??''} onChange={e=>field('chapterId',e.target.value)}><option value="">Unlinked</option>{chapters.filter(c=>c.subject===draft.subject).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label>Activity<select value={draft.activity??''} onChange={e=>field('activity',e.target.value)}><option value="">Unspecified</option>{['Theory','Class notes','NCERT','Aakash module','PYQs','Chapter test','Revision','Other'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Topic (optional)<input maxLength={100} value={draft.title} onChange={e=>field('title',e.target.value)}/></label>
 {mode==='Manual'&&<label>Duration in minutes<input required type="number" min="1" max="1440" value={draft.minutes||''} onChange={e=>field('minutes',Number(e.target.value))}/></label>}</div>
 <label>Notes (optional)<textarea maxLength={3000} rows={2} value={draft.notes??''} onChange={e=>field('notes',e.target.value)}/></label>
 <div className="sessionActions">{(!timer||timer.review)&&<button disabled={busy} className="ctGold">{timer?'Confirm and save '+duration(Math.max(1,Math.round((view?.studied??0)/60000))):mode==='Manual'?'Save session':'Start '+mode.toLowerCase()}</button>}
 {timer&&!timer.review&&<>{!view?.ended&&<button type="button" onClick={()=>persist({...timer,elapsed:timerView(timer,Date.now()).elapsed,start:timer.start===null?Date.now():null})}>{timer.start===null?<Play size={16}/>:<Pause size={16}/>} {timer.start===null?'Resume':'Pause'}</button>}
 <button type="button" onClick={()=>persist({...timer,elapsed:timerView(timer,Date.now()).elapsed,start:null,review:true})}><Flag size={16}/>Finish</button></>}
 {(timer||editing)&&<button type="button" onClick={async()=>{if(!timer||await confirmAction('Discard this unsaved timer?'))reset()}}>{timer?'Discard timer':'Cancel edit'}</button>}</div>
 <small role="status">{message}</small></form></section>
 <section className="panel"><h2>Subject distribution</h2><p>{period} · {duration(total)}</p>{subjects.map((s,i)=>{const m=sum(slice.filter(r=>r.subject===s));return <div className="studyBar" key={s}><div>{s}<strong>{duration(m)}</strong></div><div className="track"><div style={{width:(total?100*m/total:0)+'%',background:inks[i]}}/></div></div>})}</section></div>
 <section className="panel sessionHistory"><h2><BookOpen size={18}/>Session history</h2><div className="studyFields"><label>From<input type="date" value={from} onChange={e=>since(e.target.value)}/></label><label>Through<input type="date" value={to} min={from} onChange={e=>until(e.target.value)}/></label><label>Filter subject<select value={subject} onChange={e=>filter(e.target.value)}><option value="">All subjects</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label></div>
 {history.map(r=><div className="sessionRow" id={'record-'+r.id} key={r.id}><span style={{color:inks[subjects.indexOf(r.subject)]}}>{r.subject}</span><div><b>{r.title}</b><small>{[day(r.date),r.activity,chapters.find(c=>c.id===r.chapterId)?.name].filter(Boolean).join(' · ')}</small>{r.notes&&<p>{r.notes}</p>}</div><strong>{duration(r.minutes)}</strong><button disabled={!!timer||busy} onClick={()=>{setDraft({...r});setMode('Manual');setEditing(true);say('');document.querySelector('.studyModes')?.scrollIntoView({block:'center'})}}>Edit</button><button disabled={busy} onClick={async()=>{if(await confirmAction('Delete this study session?')&&await save('delete',r)&&draft.id===r.id)reset()}}>Delete</button></div>)}
 {!history.length&&<p>No sessions match these dates and subject.</p>}</section></section>
}
