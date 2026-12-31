import {DatabaseSync} from 'node:sqlite'
import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,openSync,closeSync,fsyncSync,renameSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {habitData} from './routine-model.mjs'
import {defaultChapters} from './chapters.mjs'
import {defaultCategories} from './exams.mjs'

const modes=['demo','records','factory']
const zero={theory:0,classNotes:0,ncert:0,aakash:0,pyq:0,testStatus:'Pending',testDate:'',override:null,prep:null}
export function verify(db){
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Database verification failed')
}
// Compare logical contents, including document bytes, without relying on SQLite page order.
export function fingerprint(db){
 const hash=createHash('sha256')
 function field(v){const b=v instanceof Uint8Array?v:Buffer.from(JSON.stringify(v));hash.update(typeof v+':'+b.length+':');hash.update(b)}
 field(db.prepare('PRAGMA user_version').get().user_version)
 const schema=db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
 for(const entry of schema){
  field(entry)
  if(entry.type!=='table')continue
  const table='"'+entry.name.replaceAll('"','""')+'"'
  const keys=db.prepare('PRAGMA table_info('+table+')').all().filter(c=>c.pk).sort((a,b)=>a.pk-b.pk)
  const order=keys.map(c=>'"'+c.name.replaceAll('"','""')+'"').join(',')||'rowid'
  for(const row of db.prepare('SELECT * FROM '+table+' ORDER BY '+order).iterate())for(const value of Object.values(row))field(value)
 }
 return hash.digest('hex')
}
export function cleanStart(db,dir,{snapshot,chapters,exams,fitness,today}){
 const allDefaults=defaultChapters(),builtins=new Set(allDefaults.map(c=>c.id)),baseCats=new Set(defaultCategories.map(c=>c.id))
 function plan(mode,selected){
  if(!modes.includes(mode)||(selected!==undefined&&(!Array.isArray(selected)||selected.some(k=>typeof k!=='string'))))throw Error('Invalid selection')
  const s=snapshot(false),chosen=new Set(selected),options=[],effects=[],actions=[],day=today()
  const names=new Map(s.chapters.map(c=>[c.id,c.name]))
  const demo=mode==='demo',factory=mode==='factory'
  function pick(group,id,label,tagged=false){
   const key=group+'/'+id
   options.push({key,group,id,label,tagged})
   if(demo&&selected===undefined&&tagged)chosen.add(key)
   return !demo||chosen.has(key)
  }
  function effect(group,id,label,action,run){
   effects.push({group,id,label,action})
   if(run)actions.push(run)
  }
  const dropChapters=new Set(),dropCats=new Set(),dropSessions=new Set()
  for(const c of s.chapters){
   const progress=Object.entries(zero).some(([k,v])=>(c[k]??null)!==v)||c.startTime||c.endTime
   const del=factory||demo&&!builtins.has(c.id)
   if(!del&&!progress)continue
   if(!pick('Chapter',c.id,c.name+' · '+c.subject+' · Class '+c.grade))continue
   if(del){dropChapters.add(c.id);effect('Chapter',c.id,c.name,factory&&builtins.has(c.id)?'Replace with default definition':'Delete definition')}
   else effect('Chapter',c.id,c.name,'Clear study progress, manual override and chapter test schedule',()=>chapters.edit({...c,...zero,startTime:'',endTime:''}))
  }
  for(const c of s.categories){
   if(!factory&&(!demo||baseCats.has(c.id)))continue
   if(pick('Exam category',c.id,c.name)){dropCats.add(c.id);effect('Exam category',c.id,c.name,factory&&baseCats.has(c.id)?'Restore default category':'Delete category')}
  }
  for(const e of s.exams){
   if(pick('Exam',e.id,e.name+' · '+e.date)||dropCats.has(e.category))effect('Exam',e.id,e.name+' · '+e.date,'Delete exam, portion and any result',()=>db.prepare('DELETE FROM exams WHERE id=?').run(e.id))
   else if(e.portion.some(id=>dropChapters.has(id)))effect('Exam',e.id,e.name,'Unlink deleted chapters from portion')
  }
  for(const r of s.records){
   const label=r.title+' · '+r.date
   if(r.kind==='habit'&&mode==='records'){
    const h=habitData(r),period=h.periods.at(-1)
    effect('habit',r.id,label,'Keep definition; clear '+h.checks.length+' check-ins, prior schedule history, legacy notes and completion flag',()=>{
     const data={...h,checks:[],periods:[{...period,from:period.start>day?period.start:day}]}
     db.prepare("UPDATE records SET done=0,notes='',activity='' WHERE id=?").run(r.id)
     db.prepare('INSERT OR REPLACE INTO routine_details VALUES(?,?)').run(r.id,JSON.stringify(data))
    })
   }else if(pick(r.kind,r.id,label,r.demo===true)){
    if(r.kind==='session')dropSessions.add(r.id)
    const detail=r.kind==='book'?'Delete book, cover, shelf history and notes':r.kind==='habit'?'Delete definition and check-ins':'Delete record and associated details'
    effect(r.kind,r.id,label,detail,()=>db.prepare('DELETE FROM records WHERE id=?').run(r.id))
   }else if(dropChapters.has(r.chapterId))effect(r.kind,r.id,label,'Unlink deleted chapter')
  }
  for(const [table,rows] of [['backlogs',s.backlogs],['revisions',s.revisions]]){
   for(const r of rows){const label=names.get(r.chapterId)+' · '+(r.date||r.target)
    if(pick(table,r.id,label)||dropChapters.has(r.chapterId))effect(table,r.id,label,'Delete record',()=>db.prepare('DELETE FROM '+table+' WHERE id=?').run(r.id))
    else if(dropSessions.has(r.sessionId))effect(table,r.id,label,'Unlink deleted study session')
   }
  }
  for(const r of s.fitness){
   const group='Fitness '+r.kind,label=r.name||r.title||r.date||r.id
   if(mode==='records'&&r.kind==='split'){
    if(r.since<day)effect(group,r.id,label,'Keep weekly split; start planned attendance history today',()=>fitness.save({...r,since:day}))
   }else if(pick(group,r.id,label))effect(group,r.id,label,r.kind==='document'?'Delete original file and clinician notes':'Delete record',()=>fitness.remove(r))
  }
  for(const id of dropChapters)actions.push(()=>{exams.unlink(id);chapters.remove(id)})
  for(const id of dropCats)actions.push(()=>db.prepare('DELETE FROM exam_categories WHERE id=?').run(id))
  if(factory){
   for(const c of allDefaults)if(!names.has(c.id))effect('Chapter',c.id,c.name,'Reinstate default definition')
   for(const c of defaultCategories)if(!s.categories.some(old=>old.id===c.id))effect('Exam category',c.id,c.name,'Reinstate default category')
   for(const {key} of db.prepare('SELECT key FROM preferences ORDER BY key').all())effect('Preference',key,key,'Restore default')
   actions.push(()=>{chapters.merge(allDefaults);exams.merge(defaultCategories,[]);db.exec('DELETE FROM preferences')})
  }
  if(!demo)effect('Workspace','study-timer','Unconfirmed study timers','Invalidate browser timer drafts across local tabs')
  if(demo&&[...chosen].some(k=>!options.some(o=>o.key===k)))throw Error('Selection changed')
  const signature=createHash('sha256').update(JSON.stringify([mode,day,[...chosen].sort(),fingerprint(db)])).digest('hex')
  return {options:demo?options:[],effects,signature,actions}
 }
 function preview(mode,selected){
  db.exec('BEGIN')
  try{const {actions,...result}=plan(mode,selected);return result}finally{db.exec('ROLLBACK')}
 }
 function execute({mode,selected,signature,confirm}){
  if(confirm!=='RESET'||!modes.includes(mode)||typeof signature!=='string')throw Error('Preview and confirmation required')
  const initial=preview(mode,selected)
  if(initial.signature!==signature||!initial.effects.length)throw Error('Preview changed or empty')
  const folder=join(dir,'reset-backups');mkdirSync(folder,{recursive:true})
  const backup='before-'+mode+'-'+randomUUID()+'.sqlite',path=join(folder,backup)
  const staging=path+'.partial'
  closeSync(openSync(staging,'wx'))
  try{
   db.prepare('VACUUM INTO ?').run(staging)
   const fd=openSync(staging,'r+');try{fsyncSync(fd)}finally{closeSync(fd)}
   const copy=new DatabaseSync(staging,{readOnly:true})
   let digest
   try{verify(copy);digest=fingerprint(copy)}finally{copy.close()}
   db.exec('BEGIN IMMEDIATE')
   try{
    const p=plan(mode,selected)
    if(p.signature!==signature||fingerprint(db)!==digest)throw Error('Workspace changed during backup')
    renameSync(staging,path)
    for(const run of p.actions)run()
    if(db.prepare('PRAGMA user_version').get().user_version===0)db.exec('PRAGMA user_version=1')
    if(mode!=='demo')db.prepare('UPDATE reset_state SET epoch=?').run(randomUUID())
    verify(db)
    db.exec('COMMIT')
   }catch(e){db.exec('ROLLBACK');throw e}
  }finally{rmSync(staging,{force:true})}
  return {backup,affected:initial.effects.length}
 }
 return {preview,execute}
}
