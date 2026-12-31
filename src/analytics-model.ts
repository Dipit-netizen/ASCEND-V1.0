import {habitData,scheduled,shift,overdueAtEnd,type RoutineRow,type TaskData} from '../routine-model.mjs'
import {readingStatus,type Book} from './ReadingLibrary'
import {completion,type Chapter} from './Tracker'
import {totals,type Exam,type Category} from './Exams'
import type {FitnessRow} from './Fitness'
import type {Revision} from './Revisions'
import type {Backlog} from './Backlogs'

export type Range={from:string,to:string}
type RecordRow=Book&RoutineRow&{kind:string,subject:string,minutes:number,shelfHistory?:{date:string,status:string}[]}
export type Source={today:string,records:RecordRow[],chapters:Chapter[],exams:Exam[],categories:Category[],backlogs:(Backlog&{createdOn?:string,resolvedOn?:string})[],revisions:Revision[],fitness:FitnessRow[]}
export const subjects=['Physics','Chemistry','Mathematics']
export const localDay=(d:string)=>new Date(d+'T12:00:00Z').getUTCDay()
export const weekBeginning=(d:string,first:string)=>shift(d,-((localDay(d)+(first==='Sunday'?0:6))%7))
const monthStart=(d:string)=>d.slice(0,7)+'-01'
export const inside=(d:string|undefined|null,r:Range)=>!!d&&d>=r.from&&d<=r.to
export function ranges(preset:string,today:string,custom:Range,first='Monday'){
 const week=weekBeginning(today,first),month=monthStart(today),last=shift(month,-1)
 let range:Range
 switch(preset){
 case 'This week':range={from:week,to:today};break
 case 'Last week':range={from:shift(week,-7),to:shift(week,-1)};break
 case 'This month':range={from:month,to:today};break
 case 'Last month':range={from:monthStart(last),to:last};break
 default:range=custom
 }
 const days=Math.round((Date.parse(range.to)-Date.parse(range.from))/86400000)+1
 if(!Number.isFinite(days)||days<1||range.to>today)return null
 let previous={from:shift(range.from,-days),to:shift(range.from,-1)}
 if(preset==='This week')previous={from:shift(week,-7),to:shift(today,-7)}
 if(preset==='This month')previous={from:monthStart(last),to:shift(monthStart(last),Math.min(Number(today.slice(-2)),Number(last.slice(-2)))-1)}
 if(preset==='Last month')previous={from:monthStart(previous.to),to:previous.to}
 return {range,previous}
}
export type SeriesPoint={label:string,[series:string]:string|number|null}
type Day={label:string,minutes:number,created:number,completed:number,checks:number,scheduled:number,planned:boolean,attended:boolean,rest:boolean,sleep:number|null}
export function group(days:Day[],unit:'week'|'month',first='Monday'){
 const bins=new Map<string,{label:string,study:number,created:number,completed:number,checks:number}>()
 for(const d of days){const key=unit==='week'?weekBeginning(d.label,first):d.label.slice(0,7),b=bins.get(key)??{label:key,study:0,created:0,completed:0,checks:0}
 b.study+=d.minutes;b.created+=d.created;b.completed+=d.completed;b.checks+=d.checks;bins.set(key,b)}
 return [...bins.values()].map(b=>({...b,study:Number((b.study/60).toFixed(2))}))
}
const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3))
export function review(s:Source,r:Range){
 const days:Day[]=[],map=new Map<string,Day>()
 const plans=s.fitness.filter(p=>p.kind==='split')
 // For a long custom range, skip empty years before the first recorded activity.
 let first=r.from
 if(Date.parse(r.to)-Date.parse(r.from)>366*86400000){
  const candidates=s.records.flatMap(row=>row.kind==='habit'?habitData(row).periods.map(p=>p.from):[row.date,(row.routine as TaskData&{createdOn?:string})?.createdOn,(row.routine as TaskData)?.completedOn])
  for(const f of s.fitness)if(f.kind!=='document')candidates.push(f.kind==='split'?f.since:f.id)
  const earliest=candidates.reduce<string>((n,d)=>d&&d<n?d:n,r.to)
  if(earliest>first)first=earliest
 }
 for(let date=first;date<=r.to;date=shift(date,1)){
 const p=plans.find(x=>+x.id===localDay(date)&&x.since<=date)
 const d={label:date,minutes:0,created:0,completed:0,checks:0,scheduled:0,planned:!!p&&!p.rest,attended:false,rest:false,sleep:null}
 days.push(d);map.set(date,d)
 }
 const distribution=Object.fromEntries(subjects.map(k=>[k,0]))
 const habits:{title:string,done:number,due:number}[]=[],history:{id:string,date:string,title:string,status:string}[]=[]
 let onTime=0,overdue=0
 for(const row of s.records){
 const d=map.get(row.date)
 switch(row.kind){
 case 'session':if(d){d.minutes+=row.minutes;distribution[row.subject]+=row.minutes}break
 case 'workout':if(d){d.planned=true;if(row.done)d.attended=true}break
 case 'task':{
 const m=row.routine as (TaskData&{createdOn?:string})|undefined
 const created=map.get(m?.createdOn??''),completed=map.get(m?.completedOn??'')
 if(created)created.created++
 if(completed&&row.done){completed.completed++;if(m!.completedOn!<=row.date)onTime++}
 if(overdueAtEnd(row,r.to,s.today))overdue++
 break}
 case 'habit':{
 const m=habitData(row),checked=new Set(m.checks);let due=0,done=0
 for(const day of days){if(!scheduled(m,day.label))continue;due++;day.scheduled++
 if(checked.has(day.label)){done++;day.checks++}}
 if(due)habits.push({title:row.title,done,due});break}
 case 'book':for(const h of row.shelfHistory??[])if(inside(h.date,r))history.push({...h,title:row.title,id:row.id});break
 }}
 for(const f of s.fitness){if(f.kind!=='day')continue;const d=map.get(f.id);if(!d)continue
 d.attended||=f.attendance==='Attended';d.rest=f.attendance==='Rest'
 if(f.bed&&f.wake)d.sleep=((minutes(f.wake)-minutes(f.bed)+1440)%1440)/60
 }
 const finished=history.filter(h=>h.status==='Completed')
 const monthlyBooks=new Map<string,Set<string>>()
 for(const h of finished){const month=h.date.slice(0,7),set=monthlyBooks.get(month)??new Set();set.add(h.id);monthlyBooks.set(month,set)}
 const mocks=s.exams.filter(e=>e.result&&inside(e.date,r)&&(e.category==='mock'||/mock/i.test(s.categories.find(c=>c.id===e.category)?.name??''))).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>{
 const marks=e.result!.marks,t=totals(marks),point:SeriesPoint={label:e.date+' · '+e.name,Score:100*t.obtained/t.maximum}
 for(const subject of subjects){const m=marks[subject];point[subject]=m?100*m.obtained/m.maximum:null}
 return point})
 const runs=s.fitness.filter(f=>f.kind==='run').filter(f=>inside(f.id,r)&&localDay(f.id)===0)
 const completed=days.reduce((n,d)=>n+d.completed,0)
 const measures={study:days.reduce((n,d)=>n+d.minutes,0)/60,tasks:completed,habits:days.reduce((n,d)=>n+d.checks,0),gym:days.filter(d=>d.attended).length,books:new Set(finished.map(h=>h.id)).size}
 return {days,measures,distribution,habits,history:history.sort((a,b)=>b.date.localeCompare(a.date)),monthlyBooks:[...monthlyBooks].sort().map(([label,set])=>({label,Books:set.size})),mocks,runs,overdue,onTime,created:days.reduce((n,d)=>n+d.created,0),planned:days.filter(d=>d.planned).length,matched:days.filter(d=>d.planned&&d.attended).length,rest:days.filter(d=>d.rest).length,
 added:s.backlogs.filter(b=>inside(b.createdOn,r)).length,resolved:s.backlogs.filter(b=>inside(b.resolvedOn,r)).length,revised:s.revisions.filter(v=>inside(v.completed,r)).length,due:s.revisions.filter(v=>inside(v.date,r)).length}
}
export function snapshots(s:Source){
 const books=s.records.filter(r=>r.kind==='book')
 return {reading:books.filter(b=>readingStatus(b)==='Currently Reading'),unknownBooks:books.filter(b=>readingStatus(b)==='Completed'&&!b.shelfHistory?.some(h=>h.status==='Completed')).length,
 yearBooks:books.filter(b=>b.shelfHistory?.some(h=>h.status==='Completed'&&h.date.slice(0,4)===s.today.slice(0,4)&&h.date<=s.today)).length,
 syllabus:['Overall','Class 11','Class 12'].map((label,i)=>{const c=s.chapters.filter(c=>!i||c.grade===10+i);return {label,Progress:c.length?Math.round(c.reduce((n,c)=>n+completion(c),0)/c.length):null}})}
}
