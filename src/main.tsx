import {Day,Clock,FormatContext} from './DisplayFormat'
import {confirmAction} from './confirm-action'
import {subjectColors} from './subject-colors'
import {studyStarts} from './study-periods'
import {WorkspaceSettings} from './WorkspaceSettings'
import {initial,displayDate,displayTime} from './settings-format'
﻿import {Fragment,useEffect,useRef,useState, type CSSProperties,type FormEvent} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity,ArrowRight,ArrowUpRight,Atom,BookOpen,CalendarDays,ChartNoAxesColumn,Check,ChevronDown,ChevronRight,CircleCheckBig,Clock3,Database,Download,Dumbbell,FlaskConical,GraduationCap,LayoutDashboard,ListChecks,Palette,PanelLeftClose,PanelLeftOpen,Plus,RotateCcw,Settings2,Sigma,Trash2,Upload,X} from 'lucide-react'
import {Calendar,onDay,type CalendarItem} from './Calendar'
import {lazy,Suspense} from 'react'
const Analytics=lazy(()=>import('./Analytics'))
import {Tasks,Habits} from './Routines'
import {habitData,scheduled,type RoutineRow} from '../routine-model.mjs'
import {Fitness,fitnessEvents,type FitnessRow} from './Fitness'
import {ReadingLibrary,readingStatus,type Book} from './ReadingLibrary'
import {Customization} from './Customization'
import {CleanStart} from './CleanStart'
import {registry,cards,defaults,landingPage,readable,eventModule,type Preferences,type Card} from '../module-registry.mjs'
import {Alpine} from './Alpine'
import {NorthStar} from './NorthStar'
import {Inspiration} from './Inspiration'
import {StudyLog} from './StudyLog'
import {Backlogs,type Backlog} from './Backlogs'
import {Revisions,type Revision} from './Revisions'
import {Exams,stage,totals,type Exam,type Category} from './Exams'
import {Tracker,completion,type Chapter} from './Tracker'
import './style.css'

type Row=Book & RoutineRow & {startTime?:string,endTime?:string,recurrence?:string,category?:string,notes?:string,chapterId?:string|null,id:string,kind:string,subject:string,title:string,date:string,minutes:number,done:number}
const subjects=['Physics','Chemistry','Mathematics']
const colors=subjectColors
const icons=[Atom,FlaskConical,Sigma]
const moduleIcons:Record<string,typeof Activity>={home:LayoutDashboard,jee:GraduationCap,tasks:ListChecks,calendar:CalendarDays,habits:CircleCheckBig,fitness:Dumbbell,reading:BookOpen,analytics:ChartNoAxesColumn,studio:Palette,settings:Settings2}
const cardKinds:Record<string,string>={tasks:'task',calendar:'schedule',habits:'habit',fitness:'workout',reading:'book'}
function date(n=0){
 const d=new Date()
 d.setDate(d.getDate()+n)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function duration(m:number){return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'}
const total=(rows:Row[])=>rows.reduce((a,r)=>a+r.minutes,0)
function App(){
 const [general,setGeneral]=useState(initial)
 const [prefs,setPrefs]=useState<Preferences>(defaults)
 const [profileReady,setProfileReady]=useState(false)
 const [workspaceEpoch,setWorkspaceEpoch]=useState('')
 const [route,navigate]=useState('home')
 const initialized=useRef(false)
 const page=prefs.hidden.includes(route)?'home':route
 const label=(id:string)=>prefs.names[id]||registry.find(m=>m.id===id)?.name||id
 function go(id:string){initialized.current=true;navigate(prefs.hidden.includes(id)?'home':id)}
 function applyPrefs(p:Preferences){
   setPrefs(p)
   setProfileReady(true)
   if(!initialized.current){initialized.current=true;navigate(landingPage(p))}
   else navigate(id=>p.hidden.includes(id)?'home':id)
 }
 const [records,set]=useState<Row[]>([])
 const [error,fail]=useState('')
 const [range,period]=useState(7)
 const [mode,change]=useState('session')
 const [subject,choose]=useState('Physics')
 const [filter,select]=useState('All')
 const modal=useRef<HTMLDialogElement>(null)
 const [formId,nextForm]=useState(0)
 const channel=useRef<BroadcastChannel|null>(null)
 const revision=useRef(0)
 const [busy,lock]=useState(false)
 const [notice,tell]=useState('')
 const [today,day]=useState(date())
 const [displayName,setName]=useState('')
 const [inspired,setInspired]=useState(true)
 const [chapters,setChapters]=useState<Chapter[]>([])
 const [exams,setExams]=useState<Exam[]>([])
 const [backlogs,setBacklogs]=useState<Backlog[]>([])
 const [revisions,setRevisions]=useState<Revision[]>([])
 function openRevisions(){go('jee');setTab('Revisions')}
 const [focusId,focus]=useState('')
 const [fitness,setFitness]=useState<FitnessRow[]>([]),[fitnessDate,setFitnessDate]=useState('')
 const sources:Record<string,string>={schedule:'Calendar',session:'Study Log',task:'Tasks',workout:'Fitness & Gym',book:'Reading Library'}
 const allItems:CalendarItem[]=[...fitnessEvents(fitness),
 ...records.filter(r=>sources[r.kind]&&(r.kind!=='book'||r.scheduled!==0)).map(r=>({...r,source:sources[r.kind],...(r.kind==='task'?{category:'Task deadline',startTime:'',endTime:'',recurrence:'Once'}:{category:r.category||(r.kind==='session'?r.subject:sources[r.kind])})})),
 ...exams.map(e=>({...e,title:e.name,source:'Exams & Mock Tests',category:'Exam'})),
 ...backlogs.map(b=>({...b,title:chapterName(b.chapterId)||'Backlog',date:b.target,source:'Backlogs',category:'Backlog deadline'})),
 ...revisions.map(r=>({...r,title:chapterName(r.chapterId)||'Revision',source:'Revisions',category:'Revision',startTime:r.time})),
 ...chapters.filter(c=>c.testDate).map(c=>({...c,title:c.name,date:c.testDate,source:'Chapter Tracker',category:'Chapter test'}))]
 const items=allItems.filter(e=>{const id=eventModule(e.source);return id&&!prefs.hidden.includes(id)})
 const reminders=Array.from({length:7},(_,i)=>date(i)).flatMap(d=>onDay(items,d).filter(e=>{
  if(e.source==='Exams & Mock Tests')return general.exams&&d>today&&!exams.find(x=>x.id===e.id)?.result
  if(e.source==='Revisions')return general.revisions&&!revisions.find(x=>x.id===e.id)?.completed
  if(e.source==='Tasks')return general.tasks&&!records.find(x=>x.id===e.id)?.done
  return general.calendar&&e.source==='Calendar'
 }).map(e=>({id:e.id+d,text:e.title+' · '+displayDate(d,general.dateFormat)})))
 if(general.results&&!prefs.hidden.includes('jee'))for(const e of exams.filter(e=>stage(e,today)===1))reminders.push({id:e.id,text:'Result pending · '+e.name})
 useEffect(()=>{if(focusId){const el=document.getElementById('record-'+focusId);if(el){el.tabIndex=-1;el.focus();el.scrollIntoView({block:'center'})}focus('')}},[focusId,page])
 function openItem(e:CalendarItem){
   const owner=eventModule(e.source)
   if(!owner)return
   if(owner==='fitness')setFitnessDate(e.date)
   focus(e.id)
   if(owner!=='jee'){go(owner);return}
   go('jee');setTab(e.source)
   if(e.source==='Exams & Mock Tests')examPhase(stage(exams.find(x=>x.id===e.id)!,today))
 }
 const backlogDeadlines=backlogs.slice().sort((a,b)=>a.target.localeCompare(b.target))
 function chapterName(id:string){return chapters.find(c=>c.id===id)?.name}
 function openBacklogs(){go('jee');setTab('Backlogs')}
 const [categories,setCategories]=useState<Category[]>([])
 const [examView,examPhase]=useState(0)
 function openExams(v:number,id=''){focus(id);examPhase(v);go('jee');setTab('Exams & Mock Tests')}
 const [tab,setTab]=useState('Overview')
 async function refresh(){
   const current=++revision.current
   day(date())
   try{
    const response=await fetch('/api/workspace',{cache:'no-store'})
    if(!response.ok) throw Error()
    const {records,chapters,exams,categories,backlogs,revisions,fitness}=await response.json()
    const profile=await fetch('/api/profile')
    if(!profile.ok) throw Error()
    const settings=await profile.json()
    if(current!==revision.current)return
    setGeneral(settings.general??initial)
    setWorkspaceEpoch(settings.resetEpoch||'')
    if(settings.resetEpoch&&settings.resetEpoch!==sessionStorage.getItem('ascend.resetEpoch')){
      sessionStorage.removeItem('ascend.study.active.v1');sessionStorage.setItem('ascend.resetEpoch',settings.resetEpoch)
    }
    if(current===revision.current){setFitness(fitness);set(records);setChapters(chapters);setExams(exams);setCategories(categories);setBacklogs(backlogs);setRevisions(revisions);setName(settings.displayName);setInspired(settings.inspiration);applyPrefs(settings.customization??defaults())}
   }catch{if(current===revision.current) fail('Could not refresh totals. Check the local server.')}
 }
 async function request(action:string,payload:unknown){
   revision.current++
   fail('');lock(true);tell('')
   try{
    const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
    if(!res.ok) throw Error()
    const result=await res.json()
    if(action==='settings-save'||action==='profile'||action==='inspiration'||action==='customization'){
      setGeneral(result.general??initial);applyPrefs(result.customization??defaults());setName(result.displayName);setInspired(result.inspiration);channel.current?.postMessage('changed');tell('Settings saved.');return true
    }
    const rows:Row[]=result.records
    revision.current++
    setFitness(result.fitness);set(rows)
    setChapters(result.chapters)
    setExams(result.exams);setCategories(result.categories)
    setBacklogs(result.backlogs)
    setRevisions(result.revisions)
    day(date())
    channel.current?.postMessage('changed')
    modal.current?.close()
    const saved=rows.at(-1)
    if(action==='add'&&saved?.kind==='session'){
      const daily=total(rows.filter(r=>r.kind==='session'&&r.date===saved.date))
      tell('Saved '+saved.minutes+' min of '+saved.subject+' · '+(saved.date===date()?'Today':saved.date)+' total '+duration(daily))
      if(filter!=='All') select(saved.subject)
    }
    if(['import','restore'].includes(action)) tell('Records updated successfully.')
    return true
   }catch{if(action==='customization'){fail('Could not save preferences. Check the local server or retry after another tab’s changes.');await refresh()}else fail('Unable to load or save. Check the local server, file format and record conflicts.')}
   finally{lock(false)}
 }
 useEffect(()=>{
   const updates=new BroadcastChannel('ascend-workspace')
   channel.current=updates
   updates.onmessage=e=>{if(e.data==='clean-start'){location.reload();return}tell('');refresh()}
   window.addEventListener('focus',refresh)
   refresh()
   const id=setInterval(()=>day(date()),30000)
   return ()=>{clearInterval(id);updates.close();window.removeEventListener('focus',refresh)}
 },[])
 useEffect(()=>{
   if(!notice)return
   const timer=setTimeout(()=>tell(''),6500)
   return ()=>clearTimeout(timer)
 },[notice])
 function open(kind:string,sub='Physics'){
   day(date());nextForm(n=>n+1);change(kind); choose(sub);fail('');tell('')
   modal.current?.showModal()
 }
 function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault()
   const data=Object.fromEntries(new FormData(e.currentTarget))
   request('add',{...data,kind:mode,minutes:Number(data.minutes||0)})
 }
 const sessions=records.filter(r=>r.kind==='session')
 const tasks=records.filter(r=>r.kind==='task')
 const days=Array.from({length:range},(_,i)=>date(i-range+1))
 const week=sessions.filter(r=>days.includes(r.date))
 const sum=total(week)
 const minutes=total(sessions.filter(r=>r.date===today))
 const habits=records.filter(r=>r.kind==='habit')
 const home=page==='home'
 const command=page==='jee'
 const jee=command&&tab==='Overview'
 const hour=new Date().getHours()
 const greeting=hour<12?'morning':hour<17?'afternoon':'evening'
 const scale=Math.max(360,Math.ceil(Math.max(...days.map(d=>total(week.filter(r=>r.date===d))))/180)*180)
 function remove(r:Row){return <button className="plain" aria-label={'Delete '+r.title} onClick={async()=>await confirmAction('Delete this entry?')&&request('delete',r)}><Trash2 size={15}/></button>}
 const subjectsPanel=<div className="subjects">{subjects.map((s,i)=>{
   const Icon=icons[i], m=total(week.filter(r=>r.subject===s))
   return <button className="panel" key={s} onClick={()=>{select(s);go('jee')}}>
    <div className="row"><b style={{color:colors[i]}}><Icon size={20}/></b>{s}<ArrowUpRight size={16}/></div>
    <strong>{duration(m)}</strong><span> in {range} days</span>
    <div className="track"><div style={{width:(sum?100*m/sum:0)+'%',background:colors[i]}}/></div>
   </button>
 })}</div>
 function widget({title,module:dest,link}:Card){
   const kind=cardKinds[dest]
   const rows=kind==='habit'?habits.filter(r=>!habitData(r).archived&&scheduled(habitData(r),today)).map(r=>({...r,done:Number(habitData(r).checks.includes(today))})):kind==='workout'?onDay(items.filter(e=>e.source==='Fitness & Gym'),today).map(e=>({id:e.id,title:e.title,done:e.id==='sunday-run'?Number(fitness.some(r=>r.kind==='run'&&r.id===today&&r.status==='Completed')):e.id.startsWith('split-')?Number(fitness.some(r=>r.kind==='day'&&r.id===today&&r.attendance==='Attended')):records.find(r=>r.id===e.id)?.done||0})):kind==='schedule'?onDay(items,today).sort((a,b)=>Number(!a.startTime)-Number(!b.startTime)).map(e=>({id:e.source+e.id,title:[displayTime(e.startTime,general.timeFormat),e.title].filter(Boolean).join(' · '),done:0})):records.filter(r=>r.kind===kind&&(kind==='book'?readingStatus(r)==='Currently Reading':r.date===today))
   const count=rows.filter(r=>r.done).length
   const Icon=kind==='book'?BookOpen:kind==='workout'?Dumbbell:kind==='habit'?CircleCheckBig:kind==='schedule'?CalendarDays:ListChecks
   return <section className="panel hubCard"><h2><Icon size={19}/>{title}</h2>
   {(kind==='habit'||kind==='task')&&<small>{count} completed · {rows.length-count} pending</small>}
   {rows.length?<ul>{rows.slice(0,5).map(r=><li key={r.id}>{kind!=='schedule'&&kind!=='book'&&<span aria-label={r.done?'Completed':'Pending'}>{r.done?'✓':'○'}</span>}{r.title}</li>)}</ul>:
   <p>{{schedule:'No events scheduled today.',habit:'No habits planned today.',book:'No books currently being read.',workout:'No workout planned today.',task:'No tasks due today.'}[kind]}</p>}
   <button className="hubLink" onClick={()=>go(dest)}>{link}<ArrowRight size={15}/></button></section>
 }
 const studyChart=<section className="panel chart">
 <div className="row"><h2>{home?'JEE overview':'Study activity'}</h2><div className="select"><select aria-label="Study period" value={range} onChange={e=>period(+e.target.value)}>{[7,14,30].map(n=><option key={n} value={n}>Last {n} days</option>)}</select><ChevronDown size={14}/></div></div>
 {home&&<div className="dailyTime">Today <strong>{duration(minutes)}</strong></div>}
 {!week.length&&<p>No study sessions recorded in this period.</p>}
 <div className="summary"><strong>{duration(sum)}</strong> <span> <Clock3 size={13}/>{duration(Math.round(sum/range))} daily avg</span></div>
 <div className="plot">
 {[0,1,2,3].map(i=><div key={i} className="line" style={{bottom:i*100/3+'%'}}><small>{i*scale/180}h</small></div>)}
 {days.map((d,i)=><div className="column" key={d} title={d+' · '+duration(total(week.filter(r=>r.date===d)))}>
 {subjects.map((s,k)=><div key={s} style={{background:colors[k],height:100*total(week.filter(r=>r.date===d&&r.subject===s))/scale+'%'}}/>)}
 <small>{range===7?new Date(d+'T12:00').toLocaleDateString('en',{weekday:'short'}):i%Math.ceil(range/10)===0?d.slice(-2):''}</small>
 </div>)}</div>
 <div className="legend">{subjects.map((s,i)=><span key={s}><i style={{background:colors[i]}}/>{s}</span>)}</div>{home&&<button className="hubLink" onClick={()=>go('jee')}>Open JEE <ArrowRight size={15}/></button>}</section>
 function savePrefs(changes:Partial<Preferences>,name?:string){
   const expected=Object.fromEntries(Object.keys(changes).map(k=>[k,prefs[k as keyof Preferences]]))
   return request('customization',{changes,expected,displayName:name})
 }
 const visible=prefs.order.filter(id=>!prefs.hidden.includes(id))
 const pinSettings=visible.at(-1)==='settings'
 const customOrder=String(prefs.order)!==String(defaults().order)
 function navButton(id:string){
  const Icon=moduleIcons[id]||Activity
  return <button key={id} aria-label={label(id)} aria-current={page===id?'page':undefined} title={label(id)} className={page===id?'active':''} onClick={()=>{focus('');go(id);select('All')}}><Icon/><span>{label(id)}</span></button>
 }
 const layout=prefs.cardOrder.map(id=>cards.find(c=>c.id===id)!).filter(c=>!prefs.hiddenCards.includes(c.id)&&!prefs.hidden.includes(c.module))
 if(!profileReady)return <div className="csLoading">{error?<><p role="alert">{error}</p><button onClick={refresh}>Retry</button></>:<p role="status">Opening local workspace…</p>}</div>
 return <FormatContext.Provider value={general}><div className="workspace" data-collapsed={prefs.collapsed} data-density={prefs.density} data-motion={prefs.motion} data-primary={prefs.primary!==defaults().primary} data-secondary={prefs.secondary!==defaults().secondary} style={{'--user-primary':readable(prefs.primary),'--user-secondary':readable(prefs.secondary)} as CSSProperties}>
 <aside>
  <div className="brand"><NorthStar/><span>ASCEND</span></div>
  {visible.filter(id=>id!=='settings'||!pinSettings).map((id,i)=>{
    const group=registry.find(m=>m.id===id)!.group,previous=registry.find(m=>m.id===visible[i-1])?.group
    return <Fragment key={id}>{(!i||!customOrder&&group!==previous)&&<label>{customOrder?'Workspace':group}</label>}{navButton(id)}</Fragment>
  })}
  <div className="bottom">{pinSettings&&navButton('settings')}
  <button disabled={busy} aria-label={prefs.collapsed?'Expand sidebar':'Collapse sidebar'} title={prefs.collapsed?'Expand sidebar':'Collapse sidebar'} onClick={()=>savePrefs({collapsed:!prefs.collapsed})}>{prefs.collapsed?<PanelLeftOpen/>:<PanelLeftClose/>}<span>Collapse sidebar</span></button>
  <div className="status"><Database size={15}/><span>Local workspace</span><i/></div></div>
 </aside>
 <main className={command?'jee':undefined}><header><h1>{label(page)}</h1><details className="reminders"><summary>Reminders · {reminders.length}</summary><section>{reminders.length?<ul>{reminders.map(r=><li key={r.id}>{r.text}</li>)}</ul>:<p>No reminders due.</p>}</section></details><div className="date"><CalendarDays size={17}/>{displayDate(today,general.dateFormat)}</div></header>
 {error&&<p role="alert">{error}</p>}
 {notice&&page!=='settings'&&<div className="saved" role="status"><Check size={17}/>{notice}<button aria-label="Dismiss" onClick={()=>tell('')}><X size={15}/></button></div>}
 {home&&<section className="hero">{prefs.artwork&&<Alpine/>}<div className="copy">
 <h2>{prefs.greeting||'Good '+greeting}{displayName&&<>, <span>{displayName}</span></>}.</h2>
 {inspired?<Inspiration/>:<p>Here’s your day at a glance.</p>}
 {!prefs.hidden.includes('calendar')&&<button className="hubLink" onClick={()=>go('calendar')}>Open calendar <ArrowRight size={15}/></button>}</div></section>}
 {command&&<nav className="filters" aria-label="JEE sections">{['Overview','Chapter Tracker','Study Log','Exams & Mock Tests','Backlogs','Revisions'].map(t=><button className={tab===t?'active':''} key={t} onClick={()=>{focus('');setTab(t)}}>{t}</button>)}</nav>}
 {command&&tab==='Chapter Tracker'&&<Tracker linked={id=>records.some(r=>r.chapterId===id)||backlogs.some(r=>r.chapterId===id)||revisions.some(r=>r.chapterId===id)||exams.some(e=>e.portion.includes(id))} focusId={focusId} revisions={revisions} chapters={chapters} minutes={id=>total(records.filter(r=>r.kind==='session'&&r.chapterId===id))} save={request} examLinks={id=>exams.filter(e=>e.portion.includes(id)).map(e=>({...e,open:()=>openExams(stage(e,today),e.id)}))}/>}
 {command&&tab==='Study Log'&&<StudyLog weekStart={general.weekStart} key={workspaceEpoch} focusId={focusId} sessions={sessions} chapters={chapters} today={today} save={request}/>}
 {command&&tab==='Exams & Mock Tests'&&<Exams focusId={focusId} initial={examView} today={today} exams={exams} chapters={chapters} categories={categories} save={request}/>}
 {command&&tab==='Backlogs'&&<Backlogs focusId={focusId} rows={backlogs} chapters={chapters} today={today} save={request}/>}
 {command&&tab==='Revisions'&&<Revisions focusId={focusId} rows={revisions} chapters={chapters} sessions={sessions} today={today} save={request}/>}
 {jee&&<div className="row title"><h2>Study by subject</h2><button className="primary" onClick={()=>open('session',filter==='All'?'Physics':filter)}><Plus/>Log study session</button></div>}
 {jee&&<section className="panel"><h2>Study totals</h2><div className="ctTotals">{Object.entries(studyStarts(today,general.weekStart)).map(([label,from])=><span key={label}>{label==='Today'?label:'This '+label.toLowerCase()} <strong>{duration(total(sessions.filter(s=>s.date>=from&&s.date<=today)))}</strong></span>)}</div></section>}
 {jee&&subjectsPanel}
 {jee&&<section className="panel"><h2>Upcoming revisions</h2>{revisions.filter(r=>!r.completed&&r.date>=today).slice(0,5).map(r=><button key={r.id} className="examJump" onClick={openRevisions}>{chapterName(r.chapterId)} · {r.date===today?'Due today':displayDate(r.date,general.dateFormat)} <Clock value={r.time}/></button>)}{!revisions.some(r=>!r.completed&&r.date>=today)&&<p>No upcoming revisions scheduled.</p>}</section>}
 {jee&&<section className="panel"><h2>High-priority backlogs</h2>{backlogDeadlines.filter(r=>r.priority==='High'&&r.status!=='Completed').map(r=><button className="examJump" key={r.id} onClick={openBacklogs}>{chapterName(r.chapterId)} · <Day value={r.target}/></button>)}{!backlogs.some(r=>r.priority==='High'&&r.status!=='Completed')&&<p>No active high-priority backlogs.</p>}</section>}
 {general.results&&(jee||home&&!prefs.hidden.includes('jee')&&!prefs.hiddenCards.includes('study'))&&exams.some(e=>stage(e,today)===1)&&<button className="examJump" onClick={()=>openExams(1)}>Enter results · {exams.filter(e=>stage(e,today)===1).length} pending</button>}
 {jee&&<section className="panel"><h2>Exams &amp; Mock Tests</h2>{exams.filter(e=>stage(e,today)===0).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3).map(e=><button className="examJump" key={e.id} onClick={()=>openExams(0,e.id)}>{e.name} · <Day value={e.date}/></button>)}
 {exams.filter(e=>e.result).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,1).map(e=>{const t=totals(e.result!.marks);return <button className="examJump" key={e.id} onClick={()=>openExams(2,e.id)}>Latest result · {e.name} · {t.obtained}/{t.maximum}</button>})}<button className="link" onClick={()=>openExams(0)}>View exams <ArrowRight size={15}/></button></section>}
 {command&&tab==='Overview'&&<section className="panel"><h2>Syllabus completion</h2><div className="ctTotals">{['All chapters',11,12].map(g=>{const group=chapters.filter(c=>typeof g==='string'||c.grade===g);return <span key={g}>{typeof g==='string'?g:'Class '+g} · {group.length?Math.round(group.reduce((n,c)=>n+completion(c),0)/group.length)+'%':'—'}</span>})}</div></section>}
 {(home||jee)&&<div className={home?'hub':'grid'}>
 {home?layout.map(c=><Fragment key={c.id}>{c.id==='study'?studyChart:widget(c)}</Fragment>):<>{studyChart}<section className="panel"><h2>Study log</h2><div className="filters">{['All',...subjects].map(s=><button className={filter===s?'active':''} key={s} onClick={()=>select(s)}>{s==='Mathematics'?'Maths':s}</button>)}</div>
 <div className="history">{sessions.filter(r=>filter==='All'||r.subject===filter).sort((a,b)=>b.date.localeCompare(a.date)).map(r=><div key={r.id} className="entry"><div>{r.title}<small>{r.subject} · <Day value={r.date}/></small></div>{duration(r.minutes)}{remove(r)}</div>)}{!sessions.some(r=>filter==='All'||r.subject===filter)&&<p>No sessions yet.</p>}</div></section></>}
 </div>}
 {page==='calendar'&&<Calendar general={general} items={items} today={today} open={openItem} save={request}/>}
 {page==='fitness'&&<Fitness addWorkout={()=>open('workout','General')} rows={fitness} legacy={records.filter(r=>r.kind==='workout')} focusId={focusId} focusDate={fitnessDate} today={today} save={request}/>}
 {page==='reading'&&<ReadingLibrary books={records.filter(r=>r.kind==='book')} focusId={focusId} version={revision.current} save={request}/>}
 {page==='habits'&&<Habits weekStart={general.weekStart} rows={habits} today={today} save={request} busy={busy}/>}
 {page==='analytics'&&<Suspense fallback={<p>Loading review…</p>}><Analytics weekStart={general.weekStart} records={records} chapters={chapters} exams={exams} categories={categories} backlogs={backlogs} revisions={revisions} fitness={fitness} today={today}/></Suspense>}
 {page==='studio'&&<Customization p={prefs} name={displayName} quotes={inspired} busy={busy} save={savePrefs} setQuotes={enabled=>request('inspiration',{enabled})}/>}
 {page==='tasks'&&<Tasks rows={tasks} today={today} save={request} busy={busy}/>}
 {page==='settings'&&<WorkspaceSettings general={general} rows={records} save={value=>request('settings-save',value)} onTransfer={()=>{channel.current?.postMessage('clean-start');refresh()}}><CleanStart onReset={full=>{if(full)sessionStorage.removeItem('ascend.study.active.v1');channel.current?.postMessage('clean-start');refresh()}}/></WorkspaceSettings>}
 </main>
 <dialog ref={modal} onClose={()=>fail('')}><form key={formId} onSubmit={submit}>
 <div className="row"><h2>{mode==='session'?'Log study session':'Add '+mode}</h2><button type="button" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button></div>
 <label>{mode==='session'?'Chapter or topic':'Title'}<input name="title" required pattern=".*\S.*" maxLength={100}/></label>
 {mode==='session'?<label>Subject<select name="subject" value={subject} onChange={e=>choose(e.target.value)}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>:<input type="hidden" name="subject" value="General"/>}
 <label>Start time (optional)<input name="startTime" type="time"/></label><label>End time (optional)<input name="endTime" type="time"/></label>
 <label>Date<input name="date"  type="date" defaultValue={today} required max={mode==='session'?today:undefined}/></label>
 {mode==='session'&&<><label>Chapter (optional)<select key={subject} name="chapterId" defaultValue=""><option value="">Unlinked</option>{chapters.filter(c=>c.subject===subject).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Minutes<input name="minutes" type="number" min="1" max="1440" defaultValue="45" required/></label></>}
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="primary">Save {mode}</button></form></dialog>
 </div></FormatContext.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)





