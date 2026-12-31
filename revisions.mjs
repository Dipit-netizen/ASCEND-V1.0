import {times} from './calendar-fields.mjs'
import {randomUUID} from 'node:crypto'

function validDate(value){
 return typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&new Date(value).toISOString().slice(0,10)===value
}
export function revisionRepository(db,today){
 db.exec(`CREATE TABLE IF NOT EXISTS revisions(
 id TEXT PRIMARY KEY,chapterId TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
 date TEXT NOT NULL,time TEXT NOT NULL,notes TEXT NOT NULL,completed TEXT,
 sessionId TEXT UNIQUE REFERENCES records(id) ON DELETE SET NULL,
 UNIQUE(chapterId,date,time)) STRICT;
 CREATE TRIGGER IF NOT EXISTS revision_session_chapter AFTER UPDATE OF chapterId ON records
 WHEN NEW.chapterId IS NOT OLD.chapterId BEGIN
 UPDATE revisions SET sessionId=NULL WHERE sessionId=NEW.id AND chapterId IS NOT NEW.chapterId;
 END`)
 const get=db.prepare('SELECT * FROM revisions WHERE id=?')
 if(!db.prepare('PRAGMA table_info(revisions)').all().some(c=>c.name==='endTime'))db.exec("ALTER TABLE revisions ADD COLUMN endTime TEXT NOT NULL DEFAULT ''")
 const insert=db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?,?,?,?)')
 function values(r){
   if(typeof r.id!=='string'||!/^[a-f0-9-]{36}$/.test(r.id)||!validDate(r.date)||
     typeof r.time!=='string'||(r.time!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))||
     typeof r.notes!=='string'||r.notes.length>3000||
     (r.completed!=null&&(!validDate(r.completed)||r.completed>today())))throw Error('Invalid revision')
   if(r.sessionId&&!db.prepare("SELECT id FROM records WHERE id=? AND kind='session' AND chapterId=?").get(r.sessionId,r.chapterId))throw Error('Invalid study session')
   times(r.time,r.endTime);return [r.id,r.chapterId,r.date,r.time,r.notes,r.completed??null,r.sessionId??null,r.endTime??'']
 }
 function merge(r){
   const data=values(r),old=get.get(r.id)
   if(!old)insert.run(...data)
   else if(JSON.stringify(Object.values(old))!==JSON.stringify(data))throw Error('Revision conflict')
 }
 return {
   all:()=>db.prepare('SELECT * FROM revisions ORDER BY date,time,id').all(),
   clear:()=>db.exec('DELETE FROM revisions'),
   merge(rows){if(!Array.isArray(rows))throw Error('Invalid archive');rows.forEach(merge)},
   update(action,r){
     if(action==='revision-create')return merge({...r,completed:null})
     const old=get.get(r.id)
     if(!old)throw Error('Missing revision')
     if(action==='revision-delete')return db.prepare('DELETE FROM revisions WHERE id=?').run(r.id)
     if(action==='revision-edit'){
       const [id,...fields]=values({...r,completed:old.completed})
       return db.prepare('UPDATE revisions SET chapterId=?,date=?,time=?,notes=?,completed=?,sessionId=?,endTime=? WHERE id=?').run(...fields,id)
     }
     if(old.completed)return
     let sessionId=r.sessionId===undefined?old.sessionId:r.sessionId
     if(r.minutes!=null){
       if(sessionId||!Number.isInteger(r.minutes)||r.minutes<1||r.minutes>1440)throw Error('Invalid minutes')
       const chapter=JSON.parse(db.prepare('SELECT data FROM chapters WHERE id=?').get(old.chapterId).data)
       sessionId=randomUUID()
       db.prepare("INSERT INTO records(id,kind,title,subject,minutes,date,done,chapterId,activity,notes) VALUES(?,'session',?,?,?,?,0,?,'Revision',?)").run(sessionId,chapter.name.slice(0,100),chapter.subject,r.minutes,today(),old.chapterId,old.notes)
     }
     values({...old,completed:today(),sessionId})
     db.prepare('UPDATE revisions SET completed=?,sessionId=? WHERE id=?').run(today(),sessionId,old.id)
     if(r.nextDate){
       if(r.nextDate<today())throw Error('Follow-up date precedes completion')
       merge({id:randomUUID(),chapterId:old.chapterId,date:r.nextDate,time:r.nextTime||'',notes:'',completed:null,sessionId:null})
     }
   }
 }
}
