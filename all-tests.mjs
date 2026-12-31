import {mkdtempSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

const root=fileURLToPath(new URL('.',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'ascend-suites-'))
const failures=[]
try{
 for(const suite of readdirSync(root).filter(f=>f==='test.mjs'||f.endsWith('-test.mjs')).sort()){
  console.log('\n'+suite)
  const result=spawnSync(process.execPath,[join(root,suite)],{cwd:temp,stdio:'inherit',env:{...process.env,ASCEND_BACKUP_DIR:''}})
  if(result.status!==0)failures.push(suite)
 }
}finally{rmSync(temp,{recursive:true,force:true})}
if(failures.length){console.error('Failed suites',failures);process.exitCode=1}
