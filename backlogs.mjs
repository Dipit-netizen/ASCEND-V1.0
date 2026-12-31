import {times} from './calendar-fields.mjs'
const fields=['id','chapterId','priority','target','status']
function values(row){
 if(typeof row.id!=='string'||!/^[-a-f0-9]{36}$/.test(row.id)||typeof row.chapterId!=='string'||
 !['High','Medium','Low'].includes(row.priority)||!['Not started','In progress','Completed'].includes(row.status)||
 !/^\d{4}-\d\d-\d\d$/.test(row.target)||new Date(row.target).toISOString().slice(0,10)!==row.target)throw Error('Invalid backlog')
 times(row.startTime,row.endTime)
 for(const d of [row.createdOn,row.resolvedOn])if(d!=null&&(!/^\d{4}-\d\d-\d\d$/.test(d)||new Date(d).toISOString().slice(0,10)!==d))throw Error('Invalid backlog date')
 return [...fields.map(key=>row[key]),row.startTime??'',row.endTime??'',row.createdOn??null,row.resolvedOn??null]
}
export function backlogRepository(db,today){
 db.exec(`CREATE TABLE IF NOT EXISTS backlogs(
 id TEXT PRIMARY KEY, chapterId TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
 priority TEXT NOT NULL,target TEXT NOT NULL,status TEXT NOT NULL) STRICT;
 CREATE UNIQUE INDEX IF NOT EXISTS active_backlog_chapter ON backlogs(chapterId) WHERE status!='Completed'`)
 for(const field of ['startTime','endTime']){
   if(!db.prepare('PRAGMA table_info(backlogs)').all().some(c=>c.name===field))db.exec("ALTER TABLE backlogs ADD COLUMN "+field+" TEXT NOT NULL DEFAULT ''")
 }
 for(const field of ['createdOn','resolvedOn'])if(!db.prepare('PRAGMA table_info(backlogs)').all().some(c=>c.name===field))db.exec('ALTER TABLE backlogs ADD COLUMN '+field+' TEXT')
 const find=db.prepare('SELECT * FROM backlogs WHERE id=?')
 const insert=db.prepare('INSERT INTO backlogs VALUES(?,?,?,?,?,?,?,?,?)')
 function merge(row){
   const data=values(row),old=find.get(row.id)
   if(!old)insert.run(...data)
   else if(JSON.stringify(values(old))!==JSON.stringify(data))throw Error('Conflicting backlog')
 }
 return {
   all:()=>db.prepare('SELECT * FROM backlogs ORDER BY id').all(),
   clear:()=>db.exec('DELETE FROM backlogs'),
   merge(rows){if(!Array.isArray(rows))throw Error('Invalid archive');rows.forEach(merge)},
   update(action,row){
     if(action==='backlog-create'){const old=find.get(row.id);return merge({...row,createdOn:old?old.createdOn:today(),resolvedOn:old?old.resolvedOn:row.status==='Completed'?today():null})}
     if(action==='backlog-delete'){if(!db.prepare('DELETE FROM backlogs WHERE id=?').run(row.id).changes)throw Error('Missing backlog');return}
     const old=find.get(row.id);if(!old)throw Error('Missing backlog')
     const [id,...data]=values({...row,createdOn:old.createdOn,resolvedOn:row.status==='Completed'?(old.status==='Completed'?old.resolvedOn:today()):null})
     if(!db.prepare('UPDATE backlogs SET chapterId=?,priority=?,target=?,status=?,startTime=?,endTime=?,createdOn=?,resolvedOn=? WHERE id=?').run(...data,id).changes)throw Error('Missing backlog')
   }
 }
}
