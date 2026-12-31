import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {existsSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {desktopAction,openApp} from './desktop.mjs'
import {startProduction} from './server.mjs'

const root=mkdtempSync(join(tmpdir(),'ascend-desktop-')),dir=join(root,'workspace')
process.env.ASCEND_BACKUP_DIR=join(root,'backups')
const occupied=createServer((_req,res)=>{res.writeHead(404);res.end()})
occupied.listen(0,'127.0.0.1');await once(occupied,'listening')
const port=occupied.address().port,origin='http://127.0.0.1:'+port
let windows=0,manual
const open=async url=>{
 assert.equal(url,origin)
 const response=await fetch(origin+'/api/profile')
 assert(response.ok&&Object.hasOwn(await response.json(),'general'))
 windows++
}
const launch=(extra={})=>desktopAction({dir,port,open,...extra})
const stop=()=>launch({action:'stop'})
try{
 await assert.rejects(launch(),/occupied/)
 await assert.rejects(stop(),/occupied/)
 assert(!existsSync(dir))
 assert(occupied.listening)
 await new Promise(r=>occupied.close(r))
 await assert.rejects(launch({buildDir:join(root,'missing')}),/production website is missing/)
 assert(!existsSync(dir))
 assert.equal(windows,0)

 const owners=await Promise.all([launch(),launch(),launch()])
 assert.equal(new Set(owners.map(o=>o.instance)).size,1)
 assert.equal(new Set(owners.map(o=>o.pid)).size,1)
 assert.equal((await launch()).instance,owners[0].instance)
 assert.equal(windows,4)
 const save=async(path,body)=>{
  const response=await fetch(origin+'/api/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)})
  assert.equal(response.status,200)
 }
 await save('add',{kind:'session',title:'Desktop launcher fixture',subject:'Physics',minutes:42,date:'2026-12-01'})
 await save('profile',{displayName:'Rehearsal'})
 assert.equal(await stop(),'Stopped')
 assert.equal(await stop(),'Already stopped')
 const db=new DatabaseSync(join(dir,'ascend.sqlite'),{readOnly:true})
 try{
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.equal(db.prepare('SELECT sum(minutes) AS minutes FROM records').get().minutes,42)
 }finally{db.close()}
 const fresh=await launch()
 assert.notEqual(fresh.instance,owners[0].instance)
 const profile=await (await fetch(origin+'/api/profile')).json()
 assert.equal(profile.displayName,'Rehearsal')
 const state=await (await fetch(origin+'/api/workspace')).json()
 assert.equal(state.records.length,1);assert.equal(state.records[0].minutes,42)
 await stop()

 // Same entry point as npm start, launched independently of the desktop launcher.
 manual=startProduction(dir,port);await once(manual,'listening')
 const reused=await launch()
 assert.equal(reused.pid,process.pid)
 const closed=once(manual,'close')
 await stop();await closed
 let command
 await openApp(origin,join(root,'Edge profile'),async(exe,args)=>{command={exe,args}})
 assert(command.exe.toLowerCase().endsWith('msedge.exe'))
 assert(command.args.includes('--app='+origin))
 assert(command.args.includes('--user-data-dir='+join(root,'Edge profile')))
 console.log('PASS first and competing launches, reuse, independent running server, foreign port, missing build, verified UI handoff, graceful stop, restart, SQLite integrity, saved record and preferences')
}finally{
 if(occupied.listening)await new Promise(r=>occupied.close(r))
 if(manual?.listening)await new Promise(r=>manual.close(r))
 await stop().catch(()=>{})
 rmSync(root,{recursive:true,force:true})
}
