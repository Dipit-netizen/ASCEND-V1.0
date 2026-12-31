import {useState} from 'react'
import {ShieldAlert} from 'lucide-react'
import './clean-start.css'

const options=[
 ['demo','Clear experimental and demonstration data','Remove tagged fixtures and other entries you explicitly identify as experimental.'],
 ['records','Reset user records, keep configuration','Clear activity, history and progress. Keep chapter definitions, exam categories, weekly workout splits, habits and workspace preferences.'],
 ['factory','Factory reset','Clear all user records and preferences, then restore the original syllabus, exam categories and workspace defaults.']
] as const
type Mode=typeof options[number][0]
type Item={id:string,label:string,group:string}
type Preview={signature:string,options:(Item&{key:string,tagged:boolean})[],effects:(Item&{action:string})[]}
async function post(endpoint:string,body:unknown){
 const response=await fetch('/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!response.ok)throw Error(await response.text()||'Request failed.')
 return response.json()
}
export function CleanStart({onReset}:{onReset:(full:boolean)=>void}){
 const [mode,choose]=useState<Mode>('demo'),[choices,setChoices]=useState<Preview['options']>([]),[selected,select]=useState<string[]>([])
 const [selecting,setSelecting]=useState(false),[preview,review]=useState<Preview|null>(null)
 const [confirmation,type]=useState(''),[busy,lock]=useState(false),[error,fail]=useState(''),[receipt,finish]=useState('')
 async function inspect(chooseRecords=false){
  lock(true);fail('');type('');finish('')
  try{const plan:Preview=await post('reset-preview',{mode,selected:chooseRecords?undefined:selected})
   if(chooseRecords&&mode==='demo')select(plan.options.filter(c=>c.tagged).map(c=>c.key))
   setChoices(plan.options);setSelecting(mode==='demo')
   review(chooseRecords&&mode==='demo'?null:plan)
  }catch(e){review(null);fail(String(e))}finally{lock(false)}
 }
 async function reset(){
  if(!preview||confirmation!=='RESET'||busy)return
  lock(true);fail('')
  try{
   const result=await post('clean-start',{mode,selected,signature:preview.signature,confirm:confirmation})
   finish('Reset complete. Verified safety backup: %LOCALAPPDATA%\\ASCEND\\reset-backups\\'+result.backup)
   setSelecting(false);setChoices([]);select([]);onReset(mode!=='demo')
  }catch(e){fail(String(e));setSelecting(false);select([])}finally{review(null);type('');lock(false)}
 }
 return <section className="cleanStart"><div className="dangerBox"><h3><ShieldAlert size={18}/> Danger Zone</h3><h4>Clean Start</h4>
 <fieldset disabled={busy}><label>Reset option<select aria-label="Reset option" value={mode} onChange={e=>{choose(e.target.value as Mode);review(null);type('');setSelecting(false);select([]);fail('');finish('')}}>{options.map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>
 <p>{options.find(o=>o[0]===mode)?.[2]}</p>
 {(!selecting||mode!=='demo')&&<button onClick={()=>inspect(true)}>{mode==='demo'?'Choose experimental records':'Preview reset'}</button>}
 {selecting&&mode==='demo'&&<><p>Tagged fixtures are preselected. Uncheck any you want to keep. Older records have no reliable demo label.</p><details><summary>Available entries ({choices.length})</summary><div className="resetList">{choices.map(c=><label key={c.key}><input type="checkbox" checked={selected.includes(c.key)} onChange={e=>{select(e.target.checked?[...selected,c.key]:selected.filter(k=>k!==c.key));review(null);type('')}}/><span>{c.group} · {c.label}{c.tagged?' · Tagged fixture':''}<small>{c.id}</small></span></label>)}</div></details><button onClick={()=>inspect()}>Review selected records</button></>}
 {preview&&<div className="resetReview"><h4>Reset preview · {preview.effects.length} changes</h4>
 {preview.effects.length>0?<><details open><summary>Records and changes</summary><ul className="resetList">{preview.effects.map((r,i)=><li key={i}><b>{r.group} · {r.label}</b><small>{r.action} · {r.id}</small></li>)}</ul></details>
 <p>A complete SQLite backup, including local documents and preferences, will be verified before changes are committed. Earlier backup files stay on this PC.</p>
 <label>Type RESET to confirm<input aria-label="Type RESET to confirm" value={confirmation} onChange={e=>type(e.target.value)} autoComplete="off" spellCheck={false}/></label>
 <button className="resetConfirm" disabled={confirmation!=='RESET'||busy} onClick={reset}>Back up and reset</button></>:<p>No records selected for removal or reset.</p>}</div>}
 </fieldset>{error&&<p role="alert">{error}</p>}{receipt&&<p role="status">{receipt}</p>}</div></section>
}
