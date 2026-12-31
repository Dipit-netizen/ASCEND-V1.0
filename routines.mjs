import {habitData,scheduled} from './routine-model.mjs'
function validDate(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
function check(ok){if(!ok)throw Error('Invalid task or habit')}
function schedule(p){
 check(validDate(p.start)&&validDate(p.from)&&['Daily','Selected weekdays','Weekly'].includes(p.frequency))
 const days=p.weekdays
 check(Array.isArray(days)&&days.every(n=>Number.isInteger(n)&&n>=0&&n<=6)&&days.length===new Set(days).size&&(p.frequency==='Selected weekdays'?days.length>0:days.length===0))
 return {from:p.from,start:p.start,frequency:p.frequency,weekdays:days.slice().sort()}
}
function normalize(kind,m){
 if(kind==='task'){
  check(['High','Medium','Low'].includes(m.priority)&&(m.completedOn===null||validDate(m.completedOn)))
  check(!('createdOn' in m)||validDate(m.createdOn))
  if(m.history!==undefined)check(Array.isArray(m.history)&&m.history.every((h,i)=>validDate(h.date)&&validDate(h.deadline)&&typeof h.done==='boolean'&&(!i||h.date>m.history[i-1].date)))
  return {priority:m.priority,completedOn:m.completedOn,...(m.createdOn?{createdOn:m.createdOn}:{}),...(m.history?{history:m.history}:{})}
 }
 check(Array.isArray(m.periods)&&m.periods.length&&Array.isArray(m.checks)&&(m.archived===null||validDate(m.archived)))
 const periods=m.periods.map(schedule)
 check(periods.every((p,i)=>!i||p.from>periods[i-1].from)&&m.checks.every(validDate)&&new Set(m.checks).size===m.checks.length)
 return {periods,checks:m.checks.slice().sort(),archived:m.archived}
}
export function routineRepository(db,today){
 db.exec('CREATE TABLE IF NOT EXISTS routine_details(id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,data TEXT NOT NULL) STRICT')
 const get=db.prepare('SELECT data FROM routine_details WHERE id=?')
 const write=db.prepare('INSERT INTO routine_details VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data')
 function defaults(r){return r.kind==='habit'?habitData(r):{priority:'Medium',completedOn:null}}
 function update(action,r){
  const kind=action.split('-')[0],old=db.prepare('SELECT * FROM records WHERE id=? AND kind=?').get(r.id,kind)
  const existing=get.get(r.id)
  const m=existing?JSON.parse(existing.data):old?defaults(old):null
  const save=data=>write.run(r.id,JSON.stringify(normalize(kind,data)))
  function history(deadline,done){
   const date=today(),past=(m?.history??[]).filter(h=>h.date!==date)
   return [...past,{date,deadline,done}].sort((a,b)=>a.date.localeCompare(b.date))
  }
  if(action.endsWith('-add')||action.endsWith('-edit')){
   check(action.endsWith('-add')?!old:old&&!m?.archived)
   check(/^[a-f0-9-]{36}$/.test(r.id)&&typeof r.title==='string'&&r.title.trim()&&r.title.length<=100&&validDate(r.date))
   if(kind==='task')check(typeof r.notes==='string'&&r.notes.length<=3000)
   if(old){
    db.prepare('UPDATE records SET title=?,date=?,notes=? WHERE id=?').run(r.title.trim(),r.date,kind==='task'?r.notes:old.notes,r.id)
   }else db.prepare("INSERT INTO records(id,kind,title,subject,minutes,date,done,notes) VALUES(?,?,?,'General',0,?,0,?)").run(r.id,kind,r.title.trim(),r.date,r.notes??'')
   if(kind==='task')save({...m,priority:r.priority,completedOn:m?.completedOn??null,history:history(r.date,!!old?.done),...(!old?{createdOn:today()}:{})})
   else{
    const p=schedule({from:r.date,start:r.date,frequency:r.frequency,weekdays:r.weekdays})
    const prior=m?.periods.at(-1)
    if(prior&&prior.start===p.start&&prior.frequency===p.frequency&&String(prior.weekdays)===String(p.weekdays)){save(m);return}
    const past=m?.periods.filter(s=>s.from<today())??[]
    if(past.length)p.from=today()
    // Keep today's recorded completion under the schedule on which it was earned.
    if(m?.checks.includes(today())){p.from=new Date(Date.parse(today())+86400000).toISOString().slice(0,10);past.splice(0,past.length,...m.periods.filter(s=>s.from<p.from))}
    save({periods:[...past,p],checks:m?.checks??[],archived:m?.archived??null})
   }
   return
  }
  check(old)
  if(action==='task-complete'){
   check(typeof r.completed==='boolean')
   if(Boolean(old.done)===r.completed)return
   db.prepare('UPDATE records SET done=? WHERE id=?').run(Number(r.completed),r.id)
   save({...m,completedOn:r.completed?today():null,history:history(old.date,r.completed)})
  }else if(action==='habit-archive'){save({...m,archived:m.archived??today()})}
  else if(action==='habit-check'){
   check(!m.archived&&validDate(r.date)&&r.date<=today()&&scheduled(m,r.date)&&typeof r.completed==='boolean')
   const checks=new Set(m.checks);if(r.completed)checks.add(r.date);else checks.delete(r.date)
   save({...m,checks:[...checks]})
  }else throw Error('Unknown action')
 }
 return {update,toggleLegacyHabit(id,row){
  const existing=get.get(id),m=existing?JSON.parse(existing.data):habitData(row)
  const completed=!m.checks.includes(row.date)
  update('habit-check',{id,date:row.date,completed})
  db.prepare('UPDATE records SET done=? WHERE id=?').run(Number(completed),id)
 },list:()=>db.prepare('SELECT * FROM routine_details').all().map(r=>({id:r.id,routine:JSON.parse(r.data)})),
 merge(r,old){
  if(!['task','habit'].includes(r.kind)){check(r.routine===undefined);return}
  const m=normalize(r.kind,r.routine??defaults(r))
  if(old){const saved=get.get(r.id);check(JSON.stringify(saved?JSON.parse(saved.data):defaults(old))===JSON.stringify(m))}
  if(r.routine)write.run(r.id,JSON.stringify(m))
 }}
}
