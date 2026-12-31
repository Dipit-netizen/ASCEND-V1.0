import {spawn} from 'node:child_process'
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {connect} from 'node:net'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {verifyProduction} from './verify-production.mjs'

const script=fileURLToPath(import.meta.url)
const build=fileURLToPath(new URL('./dist/current/',import.meta.url))
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const samePath=(a,b)=>typeof a==='string'&&resolve(a).toLowerCase()===resolve(b).toLowerCase()
const originFor=port=>'http://127.0.0.1:'+port

function checkBuild(dir){
 try{
  const html=readFileSync(join(dir,'index.html'),'utf8')
  const assets=new Set(readdirSync(join(dir,'assets')))
  const refs=[...html.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)].map(m=>m[1])
  if(!refs.some(f=>f.endsWith('.js'))||refs.some(f=>!assets.has(f)))throw Error()
 }catch{throw Error('The production website is missing or incomplete. In the ASCEND project folder run npm.cmd run build once, then open the shortcut again.')}
}

async function listening(port){
 return new Promise((accept,reject)=>{
  const socket=connect({host:'127.0.0.1',port})
  socket.setTimeout(2000,()=>socket.destroy(Error('The local port did not respond.')))
  socket.once('connect',()=>{socket.destroy();accept(true)})
  socket.once('error',e=>e.code==='ECONNREFUSED'?accept(false):reject(e))
 })
}
async function json(origin,path){
 const r=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(3000)})
 return r.ok?r.json():null
}
async function identify(dir,port){
 const origin=originFor(port)
 const occupied='Port '+port+' is occupied by another service or an older ASCEND server. Close the identified ASCEND server using its original terminal, or consult the startup instructions in README.'
 try{
  const info=await json(origin,'/api/desktop')
  if(info?.app==='ASCEND'&&uuid.test(info.instance)&&samePath(info.workspace,dir))return info
  // A verified pre-launcher server can still serve the site. It must be stopped by its owner.
  if(!info&&samePath((await json(origin,'/api/settings-info'))?.database,join(dir,'ascend.sqlite')))return {legacy:true}
 }catch{}
 throw Error(occupied)
}
function startWorker(dir,port){
 return new Promise((accept,reject)=>{
  const child=spawn(process.execPath,[script,'--worker',String(port),dir],{detached:true,windowsHide:true,stdio:['ignore','ignore','ignore','ipc']})
  const timer=setTimeout(()=>finish(Error('ASCEND took too long to start. Check local disk space and reopen the shortcut.')),45000)
  function finish(error){
   clearTimeout(timer)
   child.removeListener('exit',exited)
   if(child.connected)child.disconnect()
   child.unref()
   if(error)reject(error);else accept()
  }
  function exited(){finish(Error('ASCEND stopped during startup. Check the Node 24 installation and local workspace permissions.'))}
  child.once('exit',exited)
  child.once('error',finish)
  child.once('message',m=>finish(m.ready||m.code==='EADDRINUSE'?null:Error('ASCEND could not open the workspace. '+m.message)))
 })
}
function startDetached(command,args){
 return new Promise((accept,reject)=>{
  const child=spawn(command,args,{detached:true,stdio:'ignore',windowsHide:false})
  child.once('error',reject)
  child.once('spawn',()=>{child.unref();accept()})
 })
}
export async function openApp(origin,profile,run=startDetached){
 const edge=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA]
  .filter(Boolean).map(base=>join(base,'Microsoft','Edge','Application','msedge.exe')).find(existsSync)
 if(edge){
  const args=['--app='+origin,'--no-first-run','--no-default-browser-check']
  if(profile)args.push('--user-data-dir='+profile)
  await run(edge,args)
 }else{
  await run(join(process.env.SystemRoot,'explorer.exe'),[origin])
 }
}
export async function desktopAction({dir,port,action='start',open=openApp,profile,buildDir=build}){
 const origin=originFor(port)
 if(action==='stop'){
  if(!await listening(port))return 'Already stopped'
  const owner=await identify(dir,port)
  if(owner.legacy)throw Error('This ASCEND server predates the desktop launcher. Stop it using its original terminal or the verified process instructions in README.')
  const file=join(dir,'.stop-'+owner.instance)
  try{writeFileSync(file,'',{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  for(let n=0;n<100;n++){
   // The listener can close before a pending write finishes. The server removes
   // this marker only after draining its HTTP requests and closing SQLite.
   if(!existsSync(file))return 'Stopped'
   await delay(150)
  }
  throw Error('ASCEND is still finishing a request. Close its windows and try Stop again.')
 }
 if(action!=='start')throw Error('Unknown launcher action.')
 if(Number(process.versions.node.split('.')[0])<24)throw Error('ASCEND needs Node.js 24 or later. Install Node 24, then reopen the shortcut.')
 checkBuild(buildDir)
 if(!await listening(port))await startWorker(dir,port)
 const owner=await identify(dir,port)
 try{await verifyProduction(origin)}catch{
  throw Error('The running ASCEND server does not match the installed production build or its APIs are unavailable. Stop ASCEND, run npm.cmd run build, then open the shortcut.')
 }
 await open(origin,profile)
 return owner
}

if(process.argv[1]===script){
 const args=process.argv.slice(2)
 if(args[0]==='--worker'&&process.send){
  const {startProduction}=await import('./server.mjs')
  try{
   const server=startProduction(args[2],Number(args[1]))
   server.once('error',e=>{if(process.connected)process.send({code:e.code,message:e.message});process.exitCode=1})
   server.once('listening',()=>{if(server.listening&&process.connected)process.send({ready:true})})
  }catch(e){process.send({message:e.message});process.exitCode=1}
 }else{
  const errorFile=process.env.ASCEND_LAUNCH_ERROR
  try{
   if(!['start','stop'].includes(args[0])||args.length>2||(args[1]&&args[1]!=='--rehearsal'))throw Error('Use start or stop, optionally followed by --rehearsal.')
   const rehearsal=args[1]==='--rehearsal'
   const dir=join(process.env.LOCALAPPDATA,rehearsal?'ASCEND-Rehearsal':'ASCEND')
   if(rehearsal)process.env.ASCEND_BACKUP_DIR=join(dir,'backups')
   await desktopAction({action:args[0],dir,port:rehearsal?14310:4310,profile:rehearsal?join(dir,'EdgeProfile'):undefined})
  }catch(e){
   if(errorFile)writeFileSync(errorFile,e.message,'utf8')
   console.error(e.message);process.exitCode=1
  }
 }
}
