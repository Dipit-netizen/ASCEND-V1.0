import {times} from './calendar-fields.mjs'
function text(value,max=3000){if(typeof value!=='string'||value.length>max)throw Error('Invalid text');return value}
function one(value,options){if(!options.includes(value))throw Error('Invalid choice');return value}
function date(value){if(!/^\d{4}-\d\d-\d\d$/.test(value)||new Date(value).toISOString().slice(0,10)!==value)throw Error('Invalid date');return value}
function amount(value){if(value===null)return null;if(!Number.isFinite(value)||value<0)throw Error('Invalid amount');return value}
function time(value){times(value,'');return value||''}
function normalize(r){
 const {kind,id}=r
 if(kind==='day')return {kind,id:date(id),attendance:one(r.attendance,['Unlogged','Attended','Rest']),water:amount(r.water),bed:time(r.bed),wake:time(r.wake),summary:text(r.summary)}
 if(kind==='run')return {kind,id:date(id),status:one(r.status,['Completed','Postponed','Rest']),distance:amount(r.distance),duration:amount(r.duration),notes:text(r.notes)}
 if(kind==='split'){
  if(!/^[0-6]$/.test(id)||typeof id!=='string')throw Error('Invalid weekday')
  times(r.startTime,r.endTime)
  return {kind,id,title:text(r.title,100),groups:text(r.groups,300),exercises:text(r.exercises),rest:one(r.rest,[true,false]),startTime:r.startTime||'',endTime:r.endTime||'',since:date(r.since)}
 }
 if(kind!=='document'||!/^[-a-f0-9]{36}$/.test(id))throw Error('Invalid document')
 return {kind,id,date:date(r.date),name:text(r.name,200),mime:one(r.mime,['application/pdf','image/jpeg','image/png','image/webp']),notes:text(r.notes)}
}
function bytes(data,mime){
 if(typeof data!=='string'||data.length>12*1024*1024)throw Error('Invalid file')
 const b=Buffer.from(data,'base64'),header=b.subarray(0,12)
 const valid={'application/pdf':header.toString().startsWith('%PDF-'),'image/png':header.subarray(0,8).toString('hex')==='89504e470d0a1a0a','image/jpeg':header.subarray(0,3).toString('hex')==='ffd8ff','image/webp':header.toString('ascii',0,4)==='RIFF'&&header.toString('ascii',8)==='WEBP'}
 if(!valid[mime]||b.length>8*1024*1024||b.toString('base64')!==data)throw Error('Invalid file')
 return b
}
export function fitnessRepository(db){
 db.exec('CREATE TABLE IF NOT EXISTS fitness(kind TEXT,id TEXT,meta TEXT NOT NULL,file BLOB,PRIMARY KEY(kind,id)) STRICT')
 const lookup=db.prepare('SELECT meta,file FROM fitness WHERE kind=? AND id=?')
 function save(r,merge=false){
  const row=normalize(r),meta=JSON.stringify(row),old=lookup.get(row.kind,row.id)
  const file=row.kind==='document'?(r.data===undefined&&!merge?old?.file:bytes(r.data,row.mime)):null
  if(row.kind==='document'&&!file)throw Error('Missing scan')
  if(merge&&old){if(old.meta!==meta||(file&&!Buffer.from(old.file).equals(file)))throw Error('Fitness conflict');return}
  db.prepare('INSERT INTO fitness VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET meta=excluded.meta,file=excluded.file').run(row.kind,row.id,meta,file)
 }
 return {save,clear:()=>db.exec('DELETE FROM fitness'),remove:r=>db.prepare('DELETE FROM fitness WHERE kind=? AND id=?').run(r.kind,r.id),
 file:id=>lookup.get('document',id),list(archive){
 return db.prepare('SELECT meta'+(archive?',file':'')+' FROM fitness ORDER BY kind,id').all().map(r=>({...JSON.parse(r.meta),...(r.file?{data:Buffer.from(r.file).toString('base64')}:{})}))
 },merge(rows){if(!Array.isArray(rows))throw Error('Invalid fitness archive');rows.forEach(r=>save(r,true))}}
}
