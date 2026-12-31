import {Day} from './DisplayFormat'
import {subjectColors} from './subject-colors'
import {TimeFields} from './TimeFields'
import {useState} from 'react'
import {CalendarDays,Flag,Plus,Trophy,Clock3,Settings2} from 'lucide-react'
import {completion,type Chapter} from './Tracker'
import './exams.css'

const subjects=['Physics','Chemistry','Mathematics']
const colors=subjectColors
const views=['Upcoming Exams','Awaiting Results','Completed Exams']
type Marks=Record<string,{obtained:number,maximum:number}>
export type Exam={startTime?:string,endTime?:string,id:string,name:string,date:string,category:string,portion:string[],details:string,result:null|{marks:Marks,reflection:string}}
export type Category={id:string,name:string}
export const stage=(e:Exam,today:string)=>e.result?2:e.date<=today?1:0
export function totals(marks:Marks){return Object.values(marks).reduce((a,m)=>({obtained:a.obtained+m.obtained,maximum:a.maximum+m.maximum}),{obtained:0,maximum:0})}
const pct=(m:{obtained:number,maximum:number})=>Math.round(1000*m.obtained/m.maximum)/10
type Props={focusId?:string,exams:Exam[],categories:Category[],chapters:Chapter[],today:string,initial:number,save:(action:string,payload:unknown)=>Promise<unknown>}
export function Exams({focusId,exams,categories,chapters,today,initial,save}:Props){
 const [view,setView]=useState(initial),[draft,edit]=useState<Exam|null>(()=>exams.find(e=>e.id===focusId)??null),[resultId,score]=useState('')
 const [manage,settings]=useState(false),[categoryId,choose]=useState(''),[categoryName,rename]=useState('')
 const [query,search]=useState(''),[filter,categoryFilter]=useState(''),[from,start]=useState(''),[to,end]=useState('')
 const [busy,lock]=useState(false)
 const catName=(id:string)=>categories.find(c=>c.id===id)?.name
 const resultExam=exams.find(e=>e.id===resultId)
 async function commit(action:string,data:unknown){
   lock(true)
   try{return await save(action,data)}finally{lock(false)}
 }
 function open(e:Exam){search('');score('');settings(false);edit({...e,portion:[...e.portion]})}
 const cards=exams.filter(e=>stage(e,today)===view&&(view!==2||(!filter||e.category===filter)&&(!from||e.date>=from)&&(!to||e.date<=to))).sort((a,b)=>view===0?a.date.localeCompare(b.date):b.date.localeCompare(a.date))
 return <section className="ex"><div className="ctHeading"><h2>Exams &amp; Mock Tests</h2><div className="exActions"><button onClick={()=>{settings(!manage);edit(null);score('')}}><Settings2 size={16}/>Categories</button>
 <button className="ctGold" onClick={()=>open({id:crypto.randomUUID(),name:'',date:today,category:categories[0]?.id??'',portion:[],details:'',result:null})}><Plus size={16}/>Schedule exam</button></div></div>
 {manage&&<form className="panel exForm" onSubmit={async e=>{e.preventDefault();if(await commit('category-save',{id:categoryId||crypto.randomUUID(),name:categoryName})){rename('');choose('')}}}>
 <h3>Exam categories</h3><label>Category to edit<select value={categoryId} onChange={e=>{choose(e.target.value);rename(catName(e.target.value)??'')}}><option value="">New category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label>Category name<input required maxLength={60} value={categoryName} onChange={e=>rename(e.target.value)}/></label><div className="exActions"><button disabled={busy} className="ctGold">Save category</button>
 {categoryId&&<button type="button" disabled={busy||exams.some(e=>e.category===categoryId)||categories.length===1} onClick={async()=>{if(await commit('category-delete',{id:categoryId})){choose('');rename('')}}}>Delete unused category</button>}</div></form>}
 {draft&&<form className="panel exForm" onSubmit={async e=>{e.preventDefault();if(await commit(exams.some(x=>x.id===draft.id)?'exam-edit':'exam-create',draft)){setView(stage(draft,today));edit(null)}}}>
 <h3>Exam details</h3><label>Exam name<input required maxLength={120} value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
 <TimeFields value={draft} change={(k,v)=>edit({...draft,[k]:v})}/>
 <label>Exam date<input required type="date" max={draft.result?today:undefined} value={draft.date} onChange={e=>edit({...draft,date:e.target.value})}/></label>
 <label>Category<select required value={draft.category} onChange={e=>edit({...draft,category:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <fieldset><legend>Chapter portion · {draft.portion.length} selected</legend><input aria-label="Find portion chapters" placeholder="Search chapters or subjects" value={query} onChange={e=>search(e.target.value)}/>
 <div className="portionPicker">{chapters.filter(c=>(c.subject+' '+c.name).toLowerCase().includes(query.toLowerCase())).map(c=><label key={c.id}><input type="checkbox" checked={draft.portion.includes(c.id)} onChange={e=>edit({...draft,portion:e.target.checked?[...draft.portion,c.id]:draft.portion.filter(id=>id!==c.id)})}/>{c.name}<small>{c.subject} · {c.grade}</small></label>)}</div></fieldset>
 <label className="wide">Additional portion details<textarea rows={2} maxLength={3000} value={draft.details} onChange={e=>edit({...draft,details:e.target.value})}/></label>
 <div className="exActions"><button className="ctGold" disabled={busy}>Save exam</button><button type="button" onClick={()=>edit(null)}>Cancel</button></div></form>}
 {resultExam&&<ResultForm key={resultExam.id} exam={resultExam} close={()=>score('')} save={async result=>{if(await commit('exam-result',{id:resultExam.id,result})){score('');setView(2)}}} busy={busy}/>}
 <nav className="exViews" aria-label="Exam lifecycle">{views.map((v,i)=>{const Icon=[CalendarDays,Clock3,Trophy][i];return <button key={v} aria-pressed={view===i} onClick={()=>{setView(i);score('');edit(null)}}><Icon size={17}/>{v}<small>{exams.filter(e=>stage(e,today)===i).length}</small></button>})}</nav>
 {view===2&&<><div className="exFilters"><label>From<input type="date" value={from} onChange={e=>start(e.target.value)}/></label><label>Through<input type="date" min={from} value={to} onChange={e=>end(e.target.value)}/></label><label>Filter category<select value={filter} onChange={e=>categoryFilter(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>{cards.length>0&&<Trends exams={[...cards].reverse()}/>}</>}
 <div className="examCards">{cards.map(e=>{
 const portion=chapters.filter(c=>e.portion.includes(c.id)),days=(Date.parse(e.date)-Date.parse(today))/86400000
 const total=e.result&&totals(e.result.marks)
 return <article key={e.id} className={'panel examCard stage'+view}><div className="row"><small>{catName(e.category)} · <Day value={e.date}/></small><b>{total?pct(total)+'%':view===0?days+'d to go':'Result due'}</b></div><h3>{e.name}</h3>
 {total&&<strong>{total.obtained} / {total.maximum} marks</strong>}
 <div className="exBars">{subjects.map((s,i)=>{const group=portion.filter(c=>c.subject===s),mark=e.result?.marks[s]
 if(e.result?!mark:!group.length)return null
 const n=mark?pct(mark):Math.round(group.reduce((a,c)=>a+completion(c),0)/group.length)
 return <div key={s}><span>{s}<b>{mark?mark.obtained+' / '+mark.maximum+' · ':''}{n}%</b></span><div className="track"><div style={{width:Math.max(0,n)+'%',background:colors[i]}}/></div></div>})}</div>
 <details><summary>Exam portion · {portion.length} chapters</summary>{portion.map(c=><p key={c.id}>{c.name} · {completion(c)===100?'Completed':completion(c)>0?'In progress':'Not started'} ({completion(c)}%)</p>)}{e.details&&<p>{e.details}</p>}</details>
 {e.result?.reflection&&<p className="reflection">{e.result.reflection}</p>}
 <div className="exActions"><button onClick={()=>open(e)}>Edit exam</button>{view!==0&&<button onClick={()=>{score(e.id);edit(null);settings(false);window.scrollTo(0,0)}}>{e.result?'Edit result':'Enter result'}</button>}</div></article>})}</div>
 {!cards.length&&<div className="panel"><Flag size={18}/><p>{['No upcoming exams scheduled.','All due results have been entered.','No completed exams match these filters.'][view]}</p></div>}</section>
}
function ResultForm({exam,close,save,busy}:{exam:Exam,close:()=>void,save:(r:Exam['result'])=>Promise<void>,busy:boolean}){
 const [numbers,set]=useState<Record<string,string>>(()=>Object.fromEntries(subjects.flatMap(s=>['obtained','maximum'].map(k=>[s+k,String(exam.result?.marks[s]?.[k as 'obtained'|'maximum']??'')]))))
 const [reflection,note]=useState(exam.result?.reflection??'')
 const marks:Marks={}
 for(const s of subjects)if(numbers[s+'obtained']!==''&&numbers[s+'maximum']!=='')marks[s]={obtained:Number(numbers[s+'obtained']),maximum:Number(numbers[s+'maximum'])}
 const total=totals(marks)
 return <form className="panel exForm" onSubmit={e=>{e.preventDefault();save({marks,reflection})}}><h3>Result · {exam.name}</h3>
 {subjects.map((s,i)=><fieldset key={s}><legend style={{color:colors[i]}}>{s}</legend>{['obtained','maximum'].map(k=><label key={k}>{s} {k}<input type="number" step="any" required={numbers[s+(k==='maximum'?'obtained':'maximum')]!==''} min={k==='maximum'?0.000001:undefined} max={k==='obtained'&&numbers[s+'maximum']?Number(numbers[s+'maximum']):undefined} value={numbers[s+k]} onChange={e=>set({...numbers,[s+k]:e.target.value})}/></label>)}</fieldset>)}
 <label className="wide">Exam reflection<textarea maxLength={3000} rows={3} value={reflection} onChange={e=>note(e.target.value)}/></label>
 <p>Total · {total.obtained} / {total.maximum}{total.maximum>0?' · '+pct(total)+'%':''}</p><div className="exActions"><button disabled={busy||!total.maximum} className="ctGold">Save result</button><button type="button" onClick={close}>Cancel</button></div></form>
}
function Trends({exams}:{exams:Exam[]}){
 const lines=['Total',...subjects]
 const series=lines.map(s=>exams.map((e,i)=>{const mark=s==='Total'?totals(e.result!.marks):e.result!.marks[s];return mark?{i,v:pct(mark)}:null}).filter(p=>p!==null))
 const floor=Math.min(0,...series.flat().map(p=>p.v))
 const x=(i:number)=>12+456*i/Math.max(1,exams.length-1),y=(v:number)=>106-96*(v-floor)/(100-floor)
 return <section className="panel trend"><h3>Score trends</h3><small><Day value={exams[0].date}/> — <Day value={exams.at(-1)!.date}/> · {floor}% to 100%</small><svg viewBox="0 0 480 116" role="img" aria-label="Overall and subject score percentages by exam in chronological order"><path d={'M12 '+y(0)+' H468'} stroke="#53515e"/>
 {series.map((points,j)=><g key={j} stroke={['#f1edf8',...colors][j]}><polyline fill="none" strokeWidth="2" points={points.map(p=>x(p.i)+','+y(p.v)).join(' ')}/>{points.map(p=><circle key={p.i} cx={x(p.i)} cy={y(p.v)} r="3" fill={['#f1edf8',...colors][j]}><title>{exams[p.i].name} · {lines[j]} {p.v}%</title></circle>)}</g>)}</svg>
 <div className="exActions">{lines.map((s,i)=><small key={s} style={{color:['#f1edf8',...colors][i]}}>{s}</small>)}</div></section>
}
