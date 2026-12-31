import {recovery} from './settings.mjs'
import {cleanStart} from './clean-start.mjs'
import {routineRepository} from './routines.mjs'
import {fitnessRepository} from './fitness.mjs'
import {preferences,defaults} from './module-registry.mjs'
import {bookRepository} from './books.mjs'
import {times} from './calendar-fields.mjs'
﻿import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import {chapterRepository} from './chapters.mjs'
import {examRepository} from './exams.mjs'
import {backlogRepository} from './backlogs.mjs'
import {revisionRepository} from './revisions.mjs'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export function day(offset=0){
  const d=new Date()
  d.setDate(d.getDate()+offset)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function validate(r){
  if(!r || !/^[0-9a-f-]{36}$/.test(r.id) || !['session','task','book','workout','habit','schedule'].includes(r.kind)
    || typeof r.title!=='string'||!r.title.trim()||r.title.length>100
    || !['Physics','Chemistry','Mathematics','General'].includes(r.subject)
    || !Number.isInteger(r.minutes)||r.minutes<0||r.minutes>1440
    || ![0,1].includes(r.done)||!/^\d{4}-\d\d-\d\d$/.test(r.date)
    || new Date(r.date).toISOString().slice(0,10)!==r.date
    || (r.kind==='session' ? !r.minutes||r.subject==='General'||r.done : r.minutes!==0)) throw Error('Invalid record')
  if(r.chapterId!=null&&r.kind!=='session')throw Error('Invalid chapter link')
  const activity=r.activity??'',notes=r.notes??''
  if(typeof activity!=='string'||activity.length>60||typeof notes!=='string'||notes.length>3000)throw Error('Invalid session details')
  const {startTime="",endTime=""}=times(r.startTime,r.endTime)
  const recurrence=r.recurrence??'Once', category=r.category??''
  if(!['Once','Daily','Weekly','Monthly','Yearly'].includes(recurrence)||typeof category!=='string'||category.length>60||(recurrence!=='Once'&&r.kind!=='schedule'))throw Error('Invalid calendar details')
  return [r.id,r.kind,r.title,r.subject,r.minutes,r.date,r.done,r.chapterId??null,activity,notes,startTime,endTime,recurrence,category]
}
export function openStore(dir,{fixtures=false,archiveByteLimit}={}){
  mkdirSync(dir,{recursive:true})
  const db=new DatabaseSync(join(dir,'ascend.sqlite'))
  db.exec('CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, kind TEXT, title TEXT, subject TEXT, minutes INTEGER, date TEXT, done INTEGER) STRICT')
  db.exec('PRAGMA foreign_keys=ON')
  const chapters=chapterRepository(db)
  if(!db.prepare('PRAGMA table_info(records)').all().some(c=>c.name==='chapterId'))db.exec('ALTER TABLE records ADD COLUMN chapterId TEXT REFERENCES chapters(id) ON DELETE SET NULL')
  transaction(()=>{for(const field of ['activity','notes']){
    if(!db.prepare('PRAGMA table_info(records)').all().some(c=>c.name===field))db.exec("ALTER TABLE records ADD COLUMN "+field+" TEXT NOT NULL DEFAULT ''")
  }})
  transaction(()=>{for(const field of ['startTime','endTime','recurrence','category']){
    if(!db.prepare('PRAGMA table_info(records)').all().some(c=>c.name===field))db.exec("ALTER TABLE records ADD COLUMN "+field+" TEXT NOT NULL DEFAULT '"+(field==='recurrence'?'Once':'')+"'")
  }})
  const insert=db.prepare('INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  const exams=examRepository(db,day)
  const backlogs=backlogRepository(db,day)
  const revisions=revisionRepository(db,day)
  const books=bookRepository(db)
  const fitness=fitnessRepository(db)
  const routines=routineRepository(db,day)
  db.exec("CREATE TABLE IF NOT EXISTS demo_records(id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE) STRICT; CREATE TABLE IF NOT EXISTS reset_state(id INTEGER PRIMARY KEY CHECK(id=1),epoch TEXT NOT NULL) STRICT; INSERT OR IGNORE INTO reset_state VALUES(1,'')")
  const tag=db.prepare('INSERT OR IGNORE INTO demo_records VALUES(?)')
  const snapshot=(archive=true)=>{
   const demos=new Set(db.prepare('SELECT id FROM demo_records').all().map(r=>r.id))
   const metadata=new Map(books.list(archive).map(({id,...fields})=>[id,fields]))
   for(const {id,routine} of routines.list())metadata.set(id,{routine})
   return {version:10,fitness:fitness.list(archive),revisions:revisions.all(),backlogs:backlogs.all(),...exams.snapshot(),chapters:chapters.all(),records:db.prepare('SELECT * FROM records ORDER BY rowid').all().map(r=>({...r,...metadata.get(r.id),...(demos.has(r.id)?{demo:true}:{})}))}}
  function transaction(run){
    db.exec('BEGIN IMMEDIATE')
    try{run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
  }
  function add(r,action='add'){
    const row={id:action==='add'?randomUUID():r.id,kind:action==='add'?r.kind:'session',title:r.title.trim(),subject:r.subject,minutes:r.minutes,date:r.date,done:0,chapterId:r.chapterId||null,activity:r.activity,notes:r.notes,startTime:r.startTime,endTime:r.endTime,recurrence:r.recurrence,category:r.category}
    if(row.chapterId){
      const linked=db.prepare("SELECT json_extract(data,'$.subject') AS subject FROM chapters WHERE id=?").get(row.chapterId)
      if(!linked||linked.subject!==row.subject){
        const prior=action==='session-edit'&&db.prepare("SELECT chapterId,subject FROM records WHERE id=? AND kind='session'").get(row.id)
        if(!prior||prior.chapterId!==row.chapterId||prior.subject!==row.subject)throw Error('Chapter and subject must match')
      }
    }
    const values=validate(row)
    if(action==='session-edit'){
      if(!db.prepare("UPDATE records SET title=?,subject=?,minutes=?,date=?,chapterId=?,activity=?,notes=?,startTime=?,endTime=? WHERE id=? AND kind='session'").run(row.title,row.subject,row.minutes,row.date,row.chapterId,row.activity??'',row.notes??'',row.startTime??'',row.endTime??'',row.id).changes)throw Error('Missing session')
      return
    }
    if(action==='session-save'){
      const old=db.prepare('SELECT * FROM records WHERE id=?').get(row.id)
      if(old){if(JSON.stringify(validate(old))!==JSON.stringify(values))throw Error('Conflicting session');return}
    }
    insert.run(...values)
    return row.id
  }
  if(fixtures&&db.prepare('PRAGMA user_version').get().user_version===0){
    transaction(()=>{
      const subjects=['Physics','Chemistry','Mathematics']
      const topics=['Rotational motion','Chemical bonding','Definite integrals']
      ;[165,235,185,285,210,320,225].forEach((total,i)=>{
        const a=[75,95,55,125,70,120,90][i], b=[50,65,80,90,85,90,60][i]
        ;[a,b,total-a-b].forEach((minutes,j)=>tag.run(add({kind:'session',title:topics[j],subject:subjects[j],minutes,date:day(i-6)})))
      })
      ;['Solve 30 problems on rotation','Revise chemical bonding','Complete calculus worksheet','Review mock test mistakes','Plan tomorrow’s study blocks'].forEach((title,i)=>{
        const id=randomUUID()
        insert.run(id,'task',title,subjects[i]||'General',0,day(),i===3?1:0,null,'','','','','Once','')
        tag.run(id)
      })
      db.exec('PRAGMA user_version=1')
    })
  }
  function update(action,r,preview=false,archivePrefs){
    if(action.startsWith('task-')||action.startsWith('habit-'))return transaction(()=>routines.update(action,r))
    if(action==='fitness-save')return fitness.save(r)
    if(action==='fitness-delete')return fitness.remove(r)
    if(action==='book-add'||action==='book-edit')return transaction(()=>books.save(r,action==='book-add',day()))
    if(action.startsWith('revision-'))return transaction(()=>revisions.update(action,r))
    if(action.startsWith('backlog-'))return backlogs.update(action,r)
    if(action.startsWith('exam-')||action.startsWith('category-'))return exams.update(action,r)
    if(action==='session-save'||action==='session-edit')return add(r,action)
    if(action==='chapter-add')return chapters.add(r)
    if(action==='chapter-edit')return transaction(()=>{
      const old=db.prepare("SELECT json_extract(data,'$.subject') AS subject FROM chapters WHERE id=?").get(r.id)
      if(old&&old.subject!==r.subject){
        const linked=db.prepare(`SELECT EXISTS(SELECT 1 FROM records WHERE chapterId=?)
          OR EXISTS(SELECT 1 FROM backlogs WHERE chapterId=?)
          OR EXISTS(SELECT 1 FROM revisions WHERE chapterId=?)
          OR EXISTS(SELECT 1 FROM exams,json_each(exams.data,'$.portion') p WHERE p.value=?) AS found`).get(r.id,r.id,r.id,r.id)
        if(linked.found)throw Error('Linked records lock the chapter subject.')
      }
      chapters.edit(r)
    })
    if(action==='chapter-delete')return transaction(()=>{exams.unlink(r.id);chapters.remove(r.id)})
    if(action==='schedule-edit'){
      const old=db.prepare("SELECT * FROM records WHERE kind='schedule' AND id=?").get(r.id)
      if(!old)throw Error('Missing event')
      const row={...old,...r,kind:'schedule'}
      validate(row)
      db.prepare('UPDATE records SET title=?,date=?,category=?,startTime=?,endTime=?,notes=?,recurrence=? WHERE id=?').run(row.title,row.date,row.category,row.startTime,row.endTime,row.notes,row.recurrence,row.id)
      return
    }
    if(action==='add') return add(r)
    if(action==='toggle'||action==='delete'){
      if(action==='toggle'){
        const task=db.prepare("SELECT done FROM records WHERE id=? AND kind='task'").get(r.id)
        if(task)return transaction(()=>routines.update('task-complete',{id:r.id,completed:!task.done}))
        const habit=db.prepare("SELECT date,done FROM records WHERE id=? AND kind='habit'").get(r.id)
        if(habit)return transaction(()=>routines.toggleLegacyHabit(r.id,habit))
      }
      const sql=action==='toggle'?"UPDATE records SET done=1-done WHERE kind!='session' AND id=?":"DELETE FROM records WHERE id=?"
      if(!db.prepare(sql).run(r.id).changes) throw Error('Missing')
      return
    }
    if(!['import','restore'].includes(action)||![1,2,3,4,5,6,7,8,9,10].includes(r.version)||!Array.isArray(r.records)) throw Error('Bad archive')
    const rows=r.records.map(validate)
    if(new Set(rows.map(row=>row[0])).size!==rows.length) throw Error('Duplicate')
    transaction(()=>{
      if(action==='restore'){
        if(r.confirm!=='RESTORE') throw Error('Confirm')
        if(!preview)manager.backup('safety')
        if(archivePrefs){db.exec('DELETE FROM preferences');for(const [key,value] of Object.entries(archivePrefs))db.prepare('INSERT INTO preferences VALUES(?,?)').run(key,value)}
        db.prepare('UPDATE reset_state SET epoch=?').run(randomUUID())
        db.exec('DELETE FROM records')
        db.exec('DELETE FROM exams')
        fitness.clear()
        backlogs.clear()
        revisions.clear()
        if(r.version>=3)exams.clear()
        if(r.version>=2)chapters.clear()
      }
      if(r.version>=2)chapters.merge(r.chapters)
      if(r.version>=3)exams.merge(r.categories,r.exams)
      if(r.version>=4)backlogs.merge(r.backlogs)
      const lookup=db.prepare('SELECT * FROM records WHERE id=?')
      for(const [index,row] of rows.entries()){
        const old=lookup.get(row[0])
        if(!old) insert.run(...row)
        else if(JSON.stringify(validate(old))!==JSON.stringify(row)) throw Error('Conflict')
        const source=r.records[index]
        if(source.demo===true&&!old)tag.run(row[0])
        routines.merge(source,old)
        if(row[1]==='book'&&(source.status!==undefined||old))books.merge(source,old)
      }
      if(r.version>=8)fitness.merge(r.fitness)
      if(r.version>=5)revisions.merge(r.revisions)
      if(db.prepare('PRAGMA foreign_key_check').get())throw Error('Broken link')
      if(preview)throw dryRun
    })
  }
  db.exec('CREATE TABLE IF NOT EXISTS preferences(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT')
  function customization(){
    const row=db.prepare("SELECT value FROM preferences WHERE key='customization.v1'").get()
    if(!row)return defaults()
    return preferences(JSON.parse(row.value))
  }
  function saveCustomization({changes,expected,displayName}){
    transaction(()=>{
      const prior=customization()
      if(!changes||typeof changes!=='object'||Array.isArray(changes))throw Error('Expected preference changes')
      for(const key of Object.keys(changes)){
        if(JSON.stringify(expected?.[key])!==JSON.stringify(prior[key]))throw Error('Preference changed')
      }
      const next=preferences({...prior,...changes},true)
      if(displayName!==undefined)saveProfile(displayName)
      db.prepare("INSERT OR REPLACE INTO preferences VALUES('customization.v1',?)").run(JSON.stringify(next))
    })
  }
  function profile(){
    return {general:manager.settings(),resetEpoch:db.prepare('SELECT epoch FROM reset_state').get().epoch,customization:customization(),displayName:db.prepare("SELECT value FROM preferences WHERE key='displayName'").get()?.value??'',inspiration:db.prepare("SELECT value FROM preferences WHERE key='inspiration'").get()?.value!=='off'}
  }
  function saveProfile(name){
    if(typeof name!=='string'||name.length>60) throw Error('Invalid name')
    db.prepare("INSERT OR REPLACE INTO preferences VALUES('displayName',?)").run(name.trim())
  }
  function saveInspiration(enabled){
    if(typeof enabled!=='boolean')throw Error('Invalid preference')
    db.prepare("INSERT OR REPLACE INTO preferences VALUES('inspiration',?)").run(enabled?'on':'off')
  }
  const manager=recovery(db,dir,snapshot,archiveByteLimit),dryRun=Symbol()
  function transfer({action,file,signature,confirmation},apply){
    if(!['import','restore'].includes(action))throw Error('Invalid operation')
    const {workspace,preferences:saved}=manager.unpack(file)
    const token=manager.signature()+':'+action+':'+createHash('sha256').update(JSON.stringify(file)).digest('hex')
    if(apply&&(signature!==token||confirmation!==(action==='restore'?'RESTORE':'IMPORT')))throw Error('Review workspace again')
    try{update(action,{...workspace,confirm:'RESTORE'},!apply,saved)}catch(e){if(e!==dryRun)throw e}
    return {signature:token,version:workspace.version,preferences:Object.keys(saved||{}).length,counts:Object.fromEntries(Object.entries(workspace).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))}
  }
  const reset=cleanStart(db,dir,{snapshot,chapters,exams,fitness,today:day})
  return {manager,transfer,reset,fitnessFile:fitness.file,cover:books.cover,snapshot,update,profile,saveProfile,saveInspiration,saveCustomization,close:()=>db.close()}
}

