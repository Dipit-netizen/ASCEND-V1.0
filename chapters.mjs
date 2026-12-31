import {times} from './calendar-fields.mjs'
import {createHash,randomUUID} from 'node:crypto'

// Paper 1 unit index, NTA 2027. Grade is an editable planning assignment.
const catalog={
 Mathematics:['Sets, relations and functions','Complex numbers and quadratics','Matrices and determinants','Permutations and combinations','Binomial theorem','Sequences and series','Limits, continuity and derivatives','Integral calculus','Differential equations','Coordinate geometry','Three-dimensional geometry','Vector algebra','Statistics and probability','Trigonometry'],
 Physics:['Measurement and units','Kinematics','Laws of motion','Work, energy and power','Rotation','Gravitation','Solids, fluids and thermal properties','Thermodynamics','Kinetic theory','Oscillations and waves','Electrostatics','Electric current','Magnetic fields and materials','Induction and AC','Electromagnetic waves','Optics','Light and matter waves','Atoms and nuclei','Electronic devices','Experimental physics'],
 Chemistry:['Mole concept and stoichiometry','Atomic structure','Bonding and molecular structure','Chemical thermodynamics','Solutions','Equilibrium','Redox and electrochemistry','Chemical kinetics','Periodicity','p-block elements','d- and f-block elements','Coordination chemistry','Organic purification and analysis','Organic chemistry fundamentals','Hydrocarbons','Organic halogen compounds','Organic oxygen compounds','Organic nitrogen compounds','Biomolecules','Practical chemistry']
}
const grade11={Mathematics:[1,2,4,5,6,10,14],Physics:[1,2,3,4,5,6,7,8,9,10],Chemistry:[1,2,3,4,6,9,13,14,15]}
const pct=n=>Number.isInteger(n)&&n>=0&&n<=100
function normalize(c){
 const {id,name,subject,grade,scope,theory,classNotes,ncert,aakash,pyq,testStatus,testDate,override}=c
 if(!/^[\da-f-]{36}$/.test(id)||typeof name!=='string'||!name.trim()||name.length>150||
 !Object.hasOwn(catalog,subject)||![11,12].includes(grade)||!['JEE only','Board only','JEE + Board'].includes(scope)||
 ![0,100].includes(theory)||![0,100].includes(classNotes)||![ncert,aakash,pyq].every(pct)||
 !(override===null||pct(override))||!['Pending','Scheduled','Completed'].includes(testStatus)||
 (testStatus==='Scheduled'&&!testDate)||(testDate!==''&&(!/^\d{4}-\d\d-\d\d$/.test(testDate)||new Date(testDate).toISOString().slice(0,10)!==testDate))) throw Error('Invalid chapter')
 const prep=c.prep??null
 if(prep!==null&&!['Not started','In progress','Completed'].includes(prep))throw Error('Invalid preparation status')
 return {...times(c.startTime,c.endTime),id,name:name.trim(),subject,grade,scope,theory,classNotes,ncert,aakash,pyq,testStatus,testDate,override,prep}
}
export function defaultChapters(){
 const rows=[]
 for(const [subject,names] of Object.entries(catalog))names.forEach((name,i)=>{
   const id=createHash('sha256').update('jee-main-2027/'+subject+'/'+i).digest('hex').slice(0,36)
   const c=normalize({id,name,subject,grade:grade11[subject].includes(i+1)?11:12,scope:'JEE only',theory:0,classNotes:0,ncert:0,aakash:0,pyq:0,testStatus:'Pending',testDate:'',override:null})
   rows.push(c)
 })
 return rows
}
export function chapterRepository(db){
 const fresh=!db.prepare("SELECT 1 FROM sqlite_master WHERE name='chapters'").get()
 db.exec('BEGIN')
 try{
 db.exec("CREATE TABLE IF NOT EXISTS chapters(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))) STRICT; CREATE UNIQUE INDEX IF NOT EXISTS chapter_name ON chapters(json_extract(data,'$.subject'),json_extract(data,'$.grade'),json_extract(data,'$.name') COLLATE NOCASE)")
 if(fresh)for(const c of defaultChapters())db.prepare('INSERT INTO chapters VALUES(?,?)').run(c.id,JSON.stringify(c))
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return {
 all:()=>db.prepare('SELECT data FROM chapters ORDER BY rowid').all().map(r=>JSON.parse(r.data)),
 clear:()=>db.exec('DELETE FROM chapters'),
 add(c){const row=normalize({...c,id:randomUUID()});db.prepare('INSERT INTO chapters VALUES(?,?)').run(row.id,JSON.stringify(row))},
 edit(c){const row=normalize(c);if(!db.prepare('UPDATE chapters SET data=? WHERE id=?').run(JSON.stringify(row),row.id).changes)throw Error('Missing chapter')},
 remove(id){if(!db.prepare('DELETE FROM chapters WHERE id=?').run(id).changes)throw Error('Missing chapter')},
 merge(list){
 if(!Array.isArray(list)||new Set(list.map(c=>c.id)).size!==list.length)throw Error('Invalid syllabus')
 for(const c of list){const data=JSON.stringify(normalize(c)),old=db.prepare('SELECT data FROM chapters WHERE id=?').get(c.id)
 if(!old)db.prepare('INSERT INTO chapters VALUES(?,?)').run(c.id,data)
 else if(JSON.stringify(normalize(JSON.parse(old.data)))!==data)throw Error('Chapter conflict')}
 }}
}
