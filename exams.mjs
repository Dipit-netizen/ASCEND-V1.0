import {times} from './calendar-fields.mjs'
const subjects=['Physics','Chemistry','Mathematics']
function text(value,max,required=false){
 if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw Error('Invalid exam text')
 return value.trim()
}
function id(value){
 if(typeof value!=='string'||!/^[-a-zA-Z0-9]{1,64}$/.test(value))throw Error('Invalid identifier')
 return value
}
export const defaultCategories=[{id:'mock',name:'Mock test'},{id:'school',name:'School exam'},{id:'practice',name:'Practice test'}]
export function examRepository(db,today){
 db.exec("CREATE TABLE IF NOT EXISTS exam_categories(id TEXT PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE UNIQUE) STRICT; CREATE TABLE IF NOT EXISTS exams(id TEXT PRIMARY KEY, category TEXT NOT NULL REFERENCES exam_categories(id), data TEXT NOT NULL) STRICT")
 if(!db.prepare('SELECT 1 FROM exam_categories LIMIT 1').get()){
   for(const {id:key,name} of defaultCategories)db.prepare('INSERT INTO exam_categories VALUES(?,?)').run(key,name)
 }
 const lookup=db.prepare('SELECT data FROM exams WHERE id=?')
 const category=(c)=>({id:id(c.id),name:text(c.name,60,true)})
 function validate(e){
   if(!/^\d{4}-\d\d-\d\d$/.test(e.date)||new Date(e.date).toISOString().slice(0,10)!==e.date)throw Error('Invalid exam date')
   if(!Array.isArray(e.portion)||new Set(e.portion).size!==e.portion.length||e.portion.some(k=>!db.prepare('SELECT id FROM chapters WHERE id=?').get(k)))throw Error('Invalid portion')
   let result=null
   if(e.result!=null){
     if(e.date>today())throw Error('Exam is in the future')
     const marks={}
     for(const s of subjects){
       const m=e.result.marks[s]
       if(!m)continue
       if(!Number.isFinite(m.obtained)||!Number.isFinite(m.maximum)||m.maximum<=0||m.obtained>m.maximum)throw Error('Invalid marks')
       marks[s]={obtained:m.obtained,maximum:m.maximum}
     }
     if(!Object.keys(marks).length)throw Error('Missing scores')
     result={marks,reflection:text(e.result.reflection,3000)}
   }
   return {...times(e.startTime,e.endTime),id:id(e.id),name:text(e.name,120,true),date:e.date,category:id(e.category),portion:e.portion,details:text(e.details,3000),result}
 }
 function write(e){
   const data=JSON.stringify(validate(e))
   db.prepare('INSERT INTO exams VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET category=excluded.category,data=excluded.data').run(e.id,e.category,data)
 }
 return {
 snapshot:()=>({categories:db.prepare('SELECT * FROM exam_categories ORDER BY id').all(),exams:db.prepare('SELECT data FROM exams ORDER BY id').all().map(r=>JSON.parse(r.data))}),
 update(action,r){
   if(action==='category-save'){const c=category(r);db.prepare('INSERT INTO exam_categories VALUES(?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name').run(c.id,c.name);return}
   if(action==='category-delete'){if(!db.prepare('DELETE FROM exam_categories WHERE id=?').run(id(r.id)).changes)throw Error('Missing category');return}
   const old=lookup.get(id(r.id))
   if(action==='exam-create'){
     if(old){if(old.data!==JSON.stringify(validate({...r,result:null})))throw Error('ID conflict');return}
     write({...r,result:null});return
   }
   if(!old)throw Error('Missing exam')
   const current=JSON.parse(old.data)
   if(action==='exam-result'){if(!r.result)throw Error('Missing result');write({...current,result:r.result})}
   else write({...r,result:current.result})
 },
 clear:()=>db.exec('DELETE FROM exams; DELETE FROM exam_categories'),
 merge(categories,exams){
   if(!Array.isArray(categories)||!Array.isArray(exams))throw Error('Invalid archive')
   for(const item of categories){
     const c=category(item),old=db.prepare('SELECT name FROM exam_categories WHERE id=?').get(c.id)
     if(old&&old.name!==c.name)throw Error('Category conflict')
     if(!old)db.prepare('INSERT INTO exam_categories VALUES(?,?)').run(c.id,c.name)
   }
   for(const e of exams){
     const old=lookup.get(id(e.id))
     if(old&&old.data!==JSON.stringify(validate(e)))throw Error('Exam conflict')
     if(!old)write(e)
   }
 },
 unlink(chapterId){
   for(const {data} of db.prepare('SELECT data FROM exams WHERE EXISTS (SELECT 1 FROM json_each(data,\'$.portion\') WHERE value=?)').all(chapterId)){
     const e=JSON.parse(data);write({...e,portion:e.portion.filter(k=>k!==chapterId)})
   }
 }}
}
