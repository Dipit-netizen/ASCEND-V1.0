import {Day,useFormats} from './DisplayFormat'
import {subjectColors} from './subject-colors'
import {useMemo,useState} from 'react'
import {BarChart,Bar,LineChart,Line,PieChart,Pie,Cell,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts'
import {CalendarDays,ChartNoAxesColumn,ChevronLeft,ChevronRight} from 'lucide-react'
import {group,localDay,ranges,review,snapshots,subjects,type SeriesPoint,type Source} from './analytics-model'
import './analytics.css'

const colors=[...subjectColors,'#94accb']
const tabs=['Overview','JEE','Fitness','Productivity','Reading']
const presets=['This week','Last week','This month','Last month','Custom date range']
const fmt=(n:number)=>n.toLocaleString('en',{maximumFractionDigits:2})
const tip={background:'#201e2a',border:'1px solid #555062',borderRadius:8,color:'#f5f1fa'}
type Metric=[string,number,number,string?]
function Metrics({rows,compare}:{rows:Metric[],compare:boolean}){
 return <div className="arMetrics">{rows.map(([label,n,p,unit])=><div key={label}><small>{label}</small><strong>{fmt(n)}{unit&&<em>{unit}</em>}</strong>{compare&&<span>{n>p?'+':''}{fmt(n-p)} vs previous</span>}</div>)}</div>
}
function Chart({title,data,keys,kind='bar',unit='',empty='No dated records in this period.'}:{title:string,data:SeriesPoint[],keys:string[],kind?:'bar'|'line'|'donut',unit?:string,empty?:string}){
 const {day}=useFormats()
 const label=(value:unknown)=>String(value).replace(/^\d{4}-\d{2}-\d{2}/,d=>day(d))
 const usable=data.length>0&&(kind!=='line'||data.length>1)
 const axis=<><CartesianGrid stroke="#37333f" strokeDasharray="3 4" vertical={false}/><XAxis dataKey="label" stroke="#a69eaf" fontSize={10} minTickGap={20} tickFormatter={s=>label(String(s).split(' · ')[0])}/><YAxis stroke="#a69eaf" fontSize={10} width={44} unit={unit}/><Tooltip labelFormatter={label} contentStyle={tip} itemStyle={{color:'#ebe5f2'}} cursor={{fill:'#9a85be18'}} formatter={v=>fmt(Number(v))+unit}/></>
 return <section className="arPlot"><h3>{title}</h3>{usable?<><div className="arCanvas"><ResponsiveContainer width="100%" height="100%">
 {kind==='donut'?<PieChart><Pie data={data} dataKey={keys[0]} nameKey="label" innerRadius="48%" outerRadius="80%" stroke="#191820" isAnimationActive={false}>{data.map((p,i)=><Cell key={i} fill={colors[subjects.includes(p.label)?subjects.indexOf(p.label):i%4]}/>)}</Pie><Tooltip labelFormatter={label} contentStyle={tip} itemStyle={{color:'#eee'}} formatter={v=>fmt(Number(v))+unit}/></PieChart>:
 kind==='line'?<LineChart data={data}>{axis}{keys.map((k,i)=><Line key={k} dataKey={k} stroke={colors[i%4]} strokeWidth={2} dot={{r:3}} isAnimationActive={false}/>)}</LineChart>:
 <BarChart data={data}>{axis}{keys.map((k,i)=><Bar key={k} dataKey={k} fill={colors[i%4]} maxBarSize={36} radius={[4,4,0,0]} isAnimationActive={false}/>)}</BarChart>}
 </ResponsiveContainer></div>
 <div className="arLegend">{(kind==='donut'?data.map(p=>p.label):keys).map((k,i)=><span key={k}><i style={{background:colors[kind==='donut'&&subjects.includes(k)?subjects.indexOf(k):i%4]}}/>{k}</span>)}</div></>:<p className="arEmpty">{data.length&&kind==='line'?'Two dated observations are needed for a trend.':empty}</p>}
 {!!data.length&&<details><summary>Data table</summary><div className="arScroll"><table><thead><tr><th>Record / period</th>{keys.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{data.map((r,i)=><tr key={i}><td>{label(r.label)}</td>{keys.map(k=><td key={k}>{typeof r[k]==='number'?fmt(r[k] as number)+unit:'—'}</td>)}</tr>)}</tbody></table></div></details>}</section>
}
type Review=ReturnType<typeof review>
function Heatmap({days,habits,first}:{first:string,days:Review['days'],habits?:boolean}){
 const months=[...new Set(days.map(d=>d.label.slice(0,7)))], [choice,choose]=useState('')
 const month=months.includes(choice)?choice:months.at(-1)!,idx=months.indexOf(month),visible=days.filter(d=>d.label.startsWith(month))
 const present=habits?days.some(d=>d.scheduled):days.some(d=>d.attended||d.rest||d.planned)
 return <section className="arPlot"><h3>{habits?'General habit consistency':'Gym attendance calendar'}</h3>{!present?<p className="arEmpty">No {habits?'scheduled habits':'workout records'} in this period.</p>:<>
 <div className="arPager"><button aria-label="Earlier heatmap month" disabled={!idx} onClick={()=>choose(months[idx-1])}><ChevronLeft/></button>{month}<button aria-label="Later heatmap month" disabled={idx===months.length-1} onClick={()=>choose(months[idx+1])}><ChevronRight/></button></div>
 <div className="arHeat">{(first==='Sunday'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']).map(s=><small key={s}>{s}</small>)}{Array.from({length:(localDay(visible[0].label)+(first==='Sunday'?0:6))%7},(_,i)=><i key={'pad'+i}/>)}{visible.map(d=>{const status=habits?(d.scheduled?d.checks+' of '+d.scheduled+' completed':'Unscheduled'):d.attended?'Attended':d.rest?'Rest':d.planned?'Planned':'No record'
 const level=habits?(d.scheduled&&d.checks===d.scheduled?'full':d.checks?'partial':d.scheduled?'plan':''):d.attended?'full':d.rest?'partial':d.planned?'plan':''
 return <span tabIndex={0} key={d.label} className={level} title={d.label+' · '+status} aria-label={d.label+' · '+status}>{Number(d.label.slice(-2))}</span>})}</div><small>{habits?'Teal · complete　 Gold · partial　 Lavender · scheduled':'Teal · attended　 Gold · rest　 Lavender · planned'}</small></>}</section>
}
export default function Analytics(source:Source & {weekStart:string}){
 const {day}=useFormats()
 const period=(r:{from:string,to:string})=>day(r.from)+' – '+day(r.to)
 const {today}=source
 const [tab,select]=useState('Overview'),[preset,filter]=useState('This week'),[custom,setCustom]=useState({from:today.slice(0,8)+'01',to:today}),[compare,setCompare]=useState(true)
 const periods=ranges(preset,today,custom,source.weekStart)
 const model=useMemo(()=>periods?{now:review(source,periods.range),prior:compare?review(source,periods.previous):null}:null,[source.records,source.fitness,source.chapters,source.exams,source.categories,source.backlogs,source.revisions,today,periods?.range.from,periods?.range.to,periods?.previous.from,periods?.previous.to,compare])
 const snapshot=snapshots(source)
 const monthEnd=periods?.range.to??today
 const monthly=useMemo(()=>tab==='Overview'&&periods?review(source,{from:monthEnd.slice(0,8)+'01',to:monthEnd}):null,[tab,monthEnd,source.records,source.fitness,source.revisions,source.backlogs,source.exams,today,!!periods])
 const now=model?.now,prior=model?.prior
 const hasActivity=source.records.some(r=>r.kind!=='habit'||(r.routine&&'checks' in r.routine?r.routine.checks.length:r.done))||source.exams.length||source.revisions.length||source.backlogs.length||source.fitness.some(r=>r.kind==='day'||r.kind==='run')
 function summary(rows:Metric[]){return <Metrics rows={rows} compare={compare}/>}
 function trend(unit:'week'|'month',study:boolean){
 if(!now)return null
 const keys=study?['Study']:['Tasks','Habit check-ins']
 const buckets=group(now.days,unit,source.weekStart)
 const observed=buckets.map(b=>Boolean(study?b.study:b.completed||b.checks))
 const first=observed.indexOf(true),last=observed.lastIndexOf(true)
 const data=(first<0?[]:buckets.slice(first,last+1)).map(b=>({label:b.label,Study:b.study,Tasks:b.completed,'Habit check-ins':b.checks}))
 return <Chart title={(unit==='week'?'Weekly':'Monthly')+(study?' study hours':' completions')} data={data} keys={keys} kind="line" unit={study?'h':''}/>
 }
 return <section className="ar"><nav className="filters" aria-label="Analytics sections">{tabs.map(t=><button aria-pressed={t===tab} className={t===tab?'active':''} onClick={()=>select(t)} key={t}>{t}</button>)}</nav>
 <div className="arFilter"><CalendarDays size={18}/><label>Review period <select value={preset} onChange={e=>filter(e.target.value)}>{presets.map(p=><option key={p}>{p}</option>)}</select></label>{preset==='Custom date range'&&<>{(['from','to'] as const).map(k=><label key={k}>{k==='from'?'From':'Through'} <input type="date" value={custom[k]} max={today} onChange={e=>setCustom({...custom,[k]:e.target.value})}/></label>)}</>}<label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Compare previous period</label></div>
 {!periods||!now?<p role="alert">Choose a valid date range ending on or before today.</p>:<>
 <div className="arCaption"><strong>{period(periods.range)}</strong>{compare&&<span>Compared with {period(periods.previous)}</span>}</div>
 {tab==='Overview'&&!hasActivity&&<p className="arEmpty">No activity recorded yet. Your review will fill in as you use ASCEND.</p>}
 {tab==='Overview'&&<>{summary([['Study time',now.measures.study,prior?.measures.study??0,'h'],['Tasks completed',now.measures.tasks,prior?.measures.tasks??0],['Habit check-ins',now.measures.habits,prior?.measures.habits??0],['Gym days',now.measures.gym,prior?.measures.gym??0],['Dated book completions',now.measures.books,prior?.measures.books??0]])}
 {monthly&&<section className="arSummary"><ChartNoAxesColumn/><div><h3>Monthly summary · {monthEnd.slice(0,7)}</h3><p>Through {monthEnd}, records show {fmt(monthly.measures.study)} study hours, {monthly.measures.tasks} task completions, {monthly.measures.habits} habit check-ins, {monthly.measures.gym} gym days and {monthly.measures.books} books with dated completions.</p></div></section>}
 <div className="arGrid"><Chart title="Daily activity across modules" keys={['Tasks','Habit check-ins','Gym days']} data={now.days.filter(d=>d.completed||d.checks||d.attended).map(d=>({label:d.label,Tasks:d.completed,'Habit check-ins':d.checks,'Gym days':Number(d.attended)}))}/><Chart title="Study hours by subject" kind="donut" keys={['Hours']} unit="h" data={subjects.filter(s=>now.distribution[s]>0).map(s=>({label:s,Hours:now.distribution[s]/60}))}/></div></>}
 {tab==='JEE'&&<>{summary([['Study hours',now.measures.study,prior?.measures.study??0],['Backlogs added',now.added,prior?.added??0],['Backlogs resolved',now.resolved,prior?.resolved??0],['Revisions completed',now.revised,prior?.revised??0],['Revisions scheduled to fall due',now.due,prior?.due??0]])}
 <div className="arGrid"><Chart title="Daily study hours" keys={['Hours']} unit="h" data={now.measures.study?now.days.map(d=>({label:d.label,Hours:d.minutes/60})):[]}/><Chart title="Subject distribution" kind="donut" keys={['Hours']} unit="h" data={subjects.filter(s=>now.distribution[s]).map(s=>({label:s,Hours:now.distribution[s]/60}))}/>
 {trend('week',true)}{trend('month',true)}<Chart title="Syllabus completion · current snapshot" keys={['Progress']} unit="%" data={snapshot.syllabus.filter(s=>s.Progress!=null)}/><Chart title="Mock test score progression" kind="line" keys={['Score']} unit="%" data={now.mocks}/><Chart title="Mock performance by subject" keys={subjects} unit="%" data={now.mocks}/></div></>}
 {tab==='Fitness'&&<><p>Attendance and rest days come from dated records. Planned days are reconstructed from the current weekly split and dated workouts.</p>{summary([['Planned days',now.planned,prior?.planned??0],['Attended days',now.measures.gym,prior?.measures.gym??0],['Attended on plan',now.matched,prior?.matched??0],['Logged rest days',now.rest,prior?.rest??0]])}
 <p className="arHint">Planned days use dated workouts and the current weekly split from its saved start date. Attendance counts each date once.</p>
 <div className="arGrid"><Heatmap first={source.weekStart} days={now.days}/><Chart title="Recorded sleep duration" keys={['Sleep']} unit="h" kind="line" data={now.days.filter(d=>d.sleep!=null).map(d=>({label:d.label,Sleep:d.sleep}))}/></div>
 <section className="arPlot"><h3>Sunday run history</h3>{now.runs.length?<table><thead><tr><th>Date</th><th>Activity</th><th>Distance</th><th>Duration</th></tr></thead><tbody>{now.runs.slice().sort((a,b)=>b.id.localeCompare(a.id)).map(r=><tr key={r.id}><td><Day value={r.id}/></td><td>{r.status}</td><td>{r.distance==null?'—':r.distance+' km'}</td><td>{r.duration==null?'—':r.duration+' min'}</td></tr>)}</tbody></table>:<p className="arEmpty">No Sunday activities logged.</p>}</section></>}
 {tab==='Productivity'&&<><p>Overdue counts use the deadline and completion state at period end. Earlier records with known creation dates use the saved deadline and available completion date; undated legacy history is excluded from past periods.</p>{summary([['Tasks created',now.created,prior?.created??0],['Tasks completed',now.measures.tasks,prior?.measures.tasks??0],['Overdue at period end',now.overdue,prior?.overdue??0]])}
 <div className="arGrid"><section className="arPlot"><h3>On-time completion</h3><strong className="arBig">{now.measures.tasks?fmt(100*now.onTime/now.measures.tasks)+'%':'—'}</strong><p>{now.onTime} of {now.measures.tasks} dated completions met their deadline.</p></section><Heatmap first={source.weekStart} days={now.days} habits/>
 <Chart title="Task creation and completion" keys={['Created','Completed']} data={group(now.days,'week',source.weekStart).filter(b=>b.completed||b.created).map(b=>({label:b.label,Created:b.created,Completed:b.completed}))}/>
 <Chart title="Individual habit completion" keys={['Completed']} unit="%" data={now.habits.map(h=>({label:h.title,Completed:100*h.done/h.due}))}/>{trend('week',false)}{trend('month',false)}</div></>}
 {tab==='Reading'&&<>{summary([['Books with dated completions',now.measures.books,prior?.measures.books??0]])}
 <div className="arGrid"><Chart title="Books completed per month" keys={['Books']} data={now.monthlyBooks}/><section className="arPlot"><h3>Books completed this year · {today.slice(0,4)}</h3><strong className="arBig">{snapshot.yearBooks}</strong><p>Dated completions through {today}.</p><h3>Currently reading</h3>{snapshot.reading.map(b=><p key={b.id}>{b.title}</p>)}{!snapshot.reading.length&&<p>No books on this shelf.</p>}</section></div>
 <section className="arPlot"><h3>Reading history</h3>{now.history.length?<table><thead><tr><th>Date</th><th>Book</th><th>Shelf</th></tr></thead><tbody>{now.history.map((h,i)=><tr key={i}><td><Day value={h.date}/></td><td>{h.title}</td><td>{h.status}</td></tr>)}</tbody></table>:<p className="arEmpty">No dated shelf changes in this period.</p>}{snapshot.unknownBooks>0&&<p>{snapshot.unknownBooks} completed books have no recorded completion date.</p>}</section></>}
 <p className="arHint">Period totals use recorded event dates. Earlier records with unknown creation or completion dates are excluded from the corresponding totals.</p>
 </>}</section>
}
