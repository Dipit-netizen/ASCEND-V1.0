import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync,statSync,readdirSync,unlinkSync,existsSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {preferences} from './module-registry.mjs'
import {DatabaseSync} from 'node:sqlite'
import {verify,fingerprint} from './clean-start.mjs'
import {closeSync,openSync,fsyncSync} from 'node:fs'

export const archiveLimit=255*1024*1024
export function encodeArchive(archive,limit=archiveLimit){
 const text=JSON.stringify(archive)
 if(Buffer.byteLength(text)>limit)throw new RangeError('Workspace exceeds portable archive capacity. Use Create local backup for a full SQLite copy.')
 return text
}

export const defaultSettings={dateFormat:'Long',timeFormat:'24-hour',weekStart:'Monday',exams:true,results:true,revisions:true,tasks:true,calendar:true,automatic:false}
export function validateSettings(value){
 if(!value||Object.keys(value).length!==Object.keys(defaultSettings).length)throw Error('Invalid settings')
 for(const [key,options] of Object.entries({dateFormat:['Long','DD/MM/YYYY','MM/DD/YYYY','YYYY-MM-DD'],timeFormat:['12-hour','24-hour'],weekStart:['Monday','Sunday']})){
  if(!options.includes(value[key]))throw Error('Invalid format')
 }
 for(const [key,item] of Object.entries(defaultSettings))if(typeof item==='boolean'&&typeof value[key]!=='boolean')throw Error('Invalid switch')
 return value
}
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function recovery(db,dir,snapshot,limit=archiveLimit){
 const folder=process.env.ASCEND_BACKUP_DIR||join(dir,'backups')
 if(!isAbsolute(folder)||folder.startsWith('\\\\')||folder.startsWith('//'))throw Error('Use a local backup folder')
 const readPrefs=()=>Object.fromEntries(db.prepare('SELECT key,value FROM preferences ORDER BY key').all().map(r=>[r.key,r.value]))
 const settings=()=>({...defaultSettings,...JSON.parse(db.prepare("SELECT value FROM preferences WHERE key='settings.v1'").get()?.value||'{}')})
 function save(value){db.prepare("INSERT OR REPLACE INTO preferences VALUES('settings.v1',?)").run(JSON.stringify(validateSettings(value)))}
 function pack(){
  const payload={workspace:snapshot(),preferences:readPrefs()}
  return {format:'ascend-workspace',version:1,created:new Date().toISOString(),payload,checksum:digest(payload)}
 }
 function unpack(file){
  if(file.format!=='ascend-workspace'){
   if('payload' in file||'checksum' in file)throw Error('Invalid archive')
   return {workspace:file}
  }
  if(file.version!==1||file.checksum!==digest(file.payload))throw Error('Invalid archive integrity or version')
  const {workspace,preferences:p}=file.payload
  if(workspace.version!==10||!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid workspace')
  for(const [k,v] of Object.entries(p)){
   if(typeof v!=='string')throw Error('Invalid preference')
   if(k==='settings.v1')validateSettings(JSON.parse(v))
   else if(k==='customization.v1')preferences(JSON.parse(v),true)
   else if(k==='displayName'&&v.length<=60||k==='inspiration'&&['on','off'].includes(v))continue
   else throw Error('Unknown preference')
  }
  return file.payload
 }
 // Original scan bytes are stored in SQLite. Avoid allocating base64 strings
 // when those bytes alone would already exceed the portable JSON limit.
 function portable(){
  const size=db.prepare('SELECT coalesce(sum(length(file)),0) AS bytes FROM fitness').get().bytes
  if(4*Math.ceil(size/3)>limit)throw new RangeError('Use Create local backup for a full SQLite copy.')
  return encodeArchive(pack(),limit)
 }
 function nativeBackup(file){
  const staging=file+'.tmp'
  const source=new DatabaseSync(join(dir,'ascend.sqlite'),{readOnly:true})
  try{
   source.prepare('VACUUM INTO ?').run(staging)
   const fd=openSync(staging,'r+');try{fsyncSync(fd)}finally{closeSync(fd)}
   const copy=new DatabaseSync(staging,{readOnly:true})
   try{verify(copy);if(fingerprint(copy)!==fingerprint(db))throw Error('Backup differs from workspace')}finally{copy.close()}
   renameSync(staging,file)
  }finally{source.close();if(existsSync(staging))unlinkSync(staging)}
  return file
 }
 function backup(kind='manual'){
  mkdirSync(folder,{recursive:true})
  const file=join(folder,kind+'-'+new Date().toISOString().replace(/:/g,'-')+'-'+randomUUID()+'.ascend'),temporary=file+'.tmp'
  let bytes
  try{bytes=portable()}catch(e){if(e instanceof RangeError)return nativeBackup(file.replace(/\.ascend$/,'.sqlite'));throw e}
  try{
   writeFileSync(temporary,bytes,{flag:'wx',flush:true})
   const verified=JSON.parse(readFileSync(temporary,'utf8'))
   unpack(verified)
   if(JSON.stringify(verified)!==bytes)throw Error('Backup verification failed')
   renameSync(temporary,file)
  }
  finally{if(existsSync(temporary))unlinkSync(temporary)}
  return file
 }
 function latest(kind=''){
  if(!existsSync(folder))return null
  return readdirSync(folder).filter(f=>/^(manual|automatic|safety)-.*\.(ascend|sqlite)$/.test(f)&&f.startsWith(kind)).map(name=>({name,time:statSync(join(folder,name)).mtime.toISOString()})).sort((a,b)=>b.time.localeCompare(a.time))[0]||null
 }
 let autoError=''
 function auto(){
  try{if(settings().automatic&&Date.now()-Date.parse(latest('automatic')?.time||'1970-01-01')>=86400000)backup('automatic');autoError=''}
  catch{autoError='Automatic backup failed. Check the backup location and free space.'}
 }
 function info(){return {database:join(dir,'ascend.sqlite'),bytes:statSync(join(dir,'ascend.sqlite')).size,folder,last:latest(),autoError}}
 return {pack,portable,unpack,backup,settings,save,info,auto,signature:()=>fingerprint(db)}
}
