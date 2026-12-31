import {displayDate,displayTime} from './settings-format'
import {Switch} from './Switch'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {NorthStar} from './NorthStar'
import type {General} from './settings-format'
import './settings.css'

type Info={database:string,bytes:number,folder:string,last:{name:string,time:string}|null,autoError:string,changelog:string,repository:string|null}
type Review={signature:string,version:number,preferences:number,counts:Record<string,number>}
type Entry={kind:string,title:string,date:string,subject:string,minutes:number,done:number,notes?:string,chapterId?:string|null,activity?:string,routine?:object}
const switches={exams:'Upcoming examinations',results:'Pending examination results',revisions:'Scheduled revisions',tasks:'Task deadlines',calendar:'Calendar events'} as const
const sections=['General','Notifications','Data management','Backup and restore','Privacy','About']
async function api(path:string,body?:unknown){
 const response=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!response.ok)throw Error('Operation stopped. Check the archive version, file contents, record conflicts and backup location.')
 return response.json()
}
function csv(rows:Entry[],kind:string){
 const keys=kind==='session'?['title','date','subject','minutes','activity','chapterId','notes']:['title','date','priority','done','completedOn','notes']
 const selected=rows.filter(r=>r.kind===kind).map(r=>({...r,...r.routine,priority:r.routine&&'priority' in r.routine?r.routine.priority:'Medium'} as Record<string,unknown>))
 function cell(value:unknown){let s=String(value??'');if(/^\s*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 const data=[keys,...selected.map(r=>keys.map(k=>r[k]))].map(row=>row.map(cell).join(',')).join('\r\n')
 const url=URL.createObjectURL(new Blob(['\uFEFF',data],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='ASCEND-'+kind+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function WorkspaceSettings({general,save,rows,onTransfer,children}:{general:General,save:(value:General)=>Promise<unknown>,rows:Entry[],onTransfer:()=>void,children:ReactNode}){
 const [info,setInfo]=useState<Info|null>(null),[message,report]=useState(''),[busy,lock]=useState(false),[kind,module]=useState('session')
 const [pending,review]=useState<{action:string,file:unknown,plan:Review}|null>(null),[confirmation,type]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 function timestamp(iso:string){
  const t=new Date(iso)
  return displayDate(t.toLocaleDateString('sv-SE'),general.dateFormat)+' '+displayTime(t.toTimeString().slice(0,5),general.timeFormat)
 }
 async function inspect(){setInfo(await api('settings-info'))}
 useEffect(()=>{
  const refresh=()=>inspect().catch(()=>report('Workspace information unavailable.'))
  refresh()
  const timer=setInterval(refresh,60000)
  return ()=>clearInterval(timer)
 },[])
 useEffect(()=>{if(pending)dialog.current?.showModal()},[pending])
 async function run(work:()=>Promise<void>){lock(true);report('');try{await work()}catch(e){report(e instanceof Error?e.message:'Operation failed.')}finally{lock(false)}}
 async function change(value:General){if(await save(value))report('Settings saved.')}
 function toggle(key:keyof typeof switches|'automatic',label:string){return <div className="settingSwitch" key={key}><span>{label}</span><Switch label={label} on={general[key]} change={()=>run(()=>change({...general,[key]:!general[key]}))}/></div>}
 function picker(action:string){return <label className="filePick">{action==='import'?'Review import':'Review restore'}<input aria-label={action+' file'} type="file" accept=".ascend,.json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)run(async()=>{
  if(f.size>255*1024*1024)throw Error('Choose an archive under 255 MB.')
  const file=JSON.parse(await f.text());const plan=await api('transfer-preview',{action,file});type('');review({action,file,plan})
 })}}/></label>}
 return <div className="workspaceSettings"><nav aria-label="Settings sections">{sections.map((s,i)=><a key={s} href={'#setting-'+i}>{s}</a>)}</nav>
 {message&&<p role="status">{message}</p>}
 <section id="setting-0" className="panel"><h2>General</h2><fieldset disabled={busy} className="formatChoices">{([['dateFormat','Date format',['Long','DD/MM/YYYY','MM/DD/YYYY','YYYY-MM-DD']],['timeFormat','Time format',['12-hour','24-hour']],['weekStart','First calendar weekday',['Monday','Sunday']]] as const).map(([k,label,options])=><label key={k}>{label}<select value={general[k]} onChange={e=>run(()=>change({...general,[k]:e.target.value}))}>{options.map(v=><option key={v}>{v}</option>)}</select></label>)}</fieldset></section>
 <section id="setting-1" className="panel"><h2>Notifications</h2><p>Open Reminders in the header for the coming week and outstanding exam results. Reminders appear while ASCEND is open.</p><fieldset disabled={busy}>{(Object.keys(switches) as (keyof typeof switches)[]).map(k=>toggle(k,switches[k]))}</fieldset></section>
 <section id="setting-2" className="panel"><h2>Data management</h2><p>SQLite database · {info?(info.bytes/1048576).toFixed(2)+' MiB':'Loading…'}<br/><code>{info?.database}</code></p><div className="settingActions"><button className="primary" disabled={busy} onClick={()=>run(async()=>{
 const response=await fetch('/api/export-workspace')
 if(!response.ok)throw Error(response.status===413?'This workspace exceeds the portable file limit. Use Create local backup for a verified SQLite copy.':'Workspace export failed.')
 const url=URL.createObjectURL(await response.blob()),link=document.createElement('a')
 link.href=url;link.download='ASCEND-workspace.ascend';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })}>Export workspace</button>{picker('import')}</div><p>Imports merge compatible records and keep current preferences. Conflicting records cancel the merge.</p><div className="settingActions"><label>CSV module <select value={kind} onChange={e=>module(e.target.value)}><option value="session">Study Log</option><option value="task">Tasks</option></select></label><button onClick={()=>csv(rows,kind)}>Download CSV</button></div>{children}</section>
 <section id="setting-3" className="panel"><h2>Backup and restore</h2><p>Full workspace archives include records, documents and preferences. Files are unencrypted. Large workspaces use a verified SQLite backup. To recover a .sqlite copy, follow the offline recovery steps in README.</p><code>{info?.folder}</code><p>Last local backup · {info?.last?timestamp(info.last.time)+' · '+info.last.name:'None recorded'}</p><fieldset disabled={busy}>{toggle('automatic','Back up every 24 hours while the local server runs')}</fieldset>{info?.autoError&&<p role="alert">{info.autoError}</p>}<div className="settingActions"><button disabled={busy} onClick={()=>run(async()=>{await api('backup-now',{});await inspect();report('Local backup verified and saved.')})}>Create local backup</button>{picker('restore')}</div><p>Restoring replaces current records after review and saves a safety copy first. Set ASCEND_BACKUP_DIR before launching ASCEND to choose a private local folder.</p></section>
 <section id="setting-4" className="panel"><h2>Privacy</h2><p>Your data lives in the local SQLite file shown above. ASCEND runs without telemetry or external service requests. Disabling a module preserves its records. Keep backups and exports private.</p></section>
 <section id="setting-5" className="panel"><h2><NorthStar/> ASCEND V1.0</h2><p>{info?'Local workspace connected':'Checking local workspace…'}</p>{info?.repository&&<a href={info.repository} target="_blank" rel="noreferrer">GitHub repository</a>}<details><summary>Changelog</summary><pre>{info?.changelog}</pre></details></section>
 {pending&&<dialog ref={dialog} aria-label="Archive review" onCancel={()=>review(null)}><h2>{pending.action==='restore'?'Restore workspace':'Import records'}</h2><p>Validated record archive v{pending.plan.version} · {pending.plan.preferences} preference entries</p><ul>{Object.entries(pending.plan.counts).map(([k,n])=><li key={k}>{k} · {n}</li>)}</ul><p>{pending.action==='restore'?'Replace current records. Full workspace archives also replace preferences.':'Merge the reviewed records.'}</p><label>Type {pending.action.toUpperCase()} to confirm<input value={confirmation} onChange={e=>type(e.target.value)}/></label><div className="settingActions"><button disabled={busy} onClick={()=>review(null)}>Cancel</button><button className="primary" disabled={busy||confirmation!==pending.action.toUpperCase()} onClick={()=>run(async()=>{const {file,action,plan}=pending;review(null);await api('transfer-apply',{file,action,signature:plan.signature,confirmation});onTransfer();await inspect();report('Workspace updated.')})}>Confirm {pending.action}</button></div></dialog>}
 </div>
}
