import {Switch} from './Switch'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowDown,ArrowUp,GripVertical,RotateCcw} from 'lucide-react'
import {appearance,registry,cards,defaults,readable,landingPage,type Appearance,type Preferences} from '../module-registry.mjs'
import {Alpine} from './Alpine'
import './customization.css'

type Save=(changes:Partial<Preferences>,name?:string)=>Promise<unknown>
type Props={p:Preferences,name:string,quotes:boolean,busy:boolean,save:Save,setQuotes:(value:boolean)=>void}
const sections=['Modules','Dashboard','Navigation','Appearance']

function List({ids,label,render,move}:{ids:string[],label:(id:string)=>string,render:(id:string)=>ReactNode,move:(order:string[])=>void}){
 const [over,hover]=useState('')
 function reorder(id:string,target:string){
  if(id===target||!ids.includes(id)||!ids.includes(target))return
  const next=ids.filter(i=>i!==id);next.splice(ids.indexOf(target),0,id);move(next)
 }
 return <ol className="csList">{ids.map((id,i)=><li key={id} data-item={id} className={over===id?'drop':''} draggable onDragStart={e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id)}} onDragOver={e=>{e.preventDefault();hover(id)}} onDrop={e=>{e.preventDefault();hover('');reorder(e.dataTransfer.getData('text/plain'),id)}} onDragEnd={()=>hover('')}>
 <GripVertical className="grip" size={16}/>{render(id)}
 <button type="button" className="csArrow" disabled={!i} aria-label={'Move '+label(id)+' up'} onClick={()=>reorder(id,ids[i-1])}><ArrowUp/></button><button type="button" className="csArrow" disabled={i===ids.length-1} aria-label={'Move '+label(id)+' down'} onClick={()=>reorder(id,ids[i+1])}><ArrowDown/></button></li>)}</ol>
}
const toggle=(items:string[],id:string)=>items.includes(id)?items.filter(v=>v!==id):[...items,id]
function AppearanceEditor({p,save}:{p:Preferences,save:Save}){
 const [a,set]=useState<Appearance>({primary:p.primary,secondary:p.secondary,density:p.density,motion:p.motion,artwork:p.artwork})
 const style={'--csPrimary':readable(a.primary),'--csSecondary':readable(a.secondary)} as CSSProperties
 return <><div className="csPreview" data-density={a.density} data-motion={a.motion} style={style}>{a.artwork&&<Alpine/>}<div><small>Appearance preview</small><h2>Good evening.</h2><span>Open calendar →</span></div></div>
 <div className="csPanel"><h2>Workspace appearance</h2>{(['primary','secondary'] as const).map(k=><label className="csRow" key={k}><span>{k==='primary'?'Primary accent':'Secondary accent'}</span><code>{a[k]}</code><input type="color" value={a[k]} onChange={e=>set({...a,[k]:e.target.value})}/></label>)}
 <label className="csRow"><span>Layout density</span><select value={a.density} onChange={e=>set({...a,density:e.target.value as Appearance['density']})}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
 {(['motion','artwork'] as const).map(k=><div key={k} className="csRow"><span>{k==='motion'?'Decorative animations':'Mountain banner artwork'}</span><Switch label={k==='motion'?'Decorative animations':'Mountain banner artwork'} on={a[k]} change={()=>set({...a,[k]:!a[k]})}/></div>)}
 <div className="csActions"><button className="primary" onClick={()=>save(a)}>Apply appearance</button><button onClick={async()=>{if(await save(appearance))set({...appearance})}}><RotateCcw/>Restore original appearance</button></div></div></>
}
export function Customization({p,name,quotes,busy,save,setQuotes}:Props){
 const [section,select]=useState('Modules')
 const byId=(id:string)=>registry.find(m=>m.id===id)!
 const moduleName=(id:string)=>p.names[id]||byId(id).name
 const card=(id:string)=>cards.find(c=>c.id===id)!
 return <section className="cs"><nav className="filters" aria-label="Customization sections">{sections.map(s=><button key={s} className={section===s?'active':''} aria-pressed={section===s} onClick={()=>select(s)}>{s}</button>)}</nav>
 <fieldset disabled={busy}><legend className="csSr">{section} preferences</legend>
 {section==='Modules'&&<div className="csPanel"><h2>Sidebar modules</h2>{registry.map(m=><div key={m.id} className="csRow"><span>{moduleName(m.id)}</span>{m.required?<small>Always available</small>:<Switch label={'Enable '+m.name} on={!p.hidden.includes(m.id)} change={()=>save({hidden:toggle(p.hidden,m.id)})}/>}</div>)}</div>}
 {section==='Dashboard'&&<><div className="csPanel"><div className="csHeading"><h2>Overview cards</h2><button onClick={()=>save({cardOrder:defaults().cardOrder,hiddenCards:[]})}><RotateCcw/>Restore default layout</button></div>
 <List ids={p.cardOrder} label={id=>card(id).title} move={cardOrder=>save({cardOrder})} render={id=><><span>{card(id).title}</span>{p.hidden.includes(card(id).module)&&<small>Module disabled</small>}<Switch label={'Show '+card(id).title} on={!p.hiddenCards.includes(id)&&!p.hidden.includes(card(id).module)} disabled={p.hidden.includes(card(id).module)} change={()=>save({hiddenCards:toggle(p.hiddenCards,id)})}/></>}/></div>
 <div className="csPanel"><h2>Dashboard banner</h2><form key={p.greeting+'|'+name} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save({greeting:String(f.get('greeting'))},String(f.get('name')))}}><label>Greeting<input maxLength={100} name="greeting" defaultValue={p.greeting} placeholder="Automatic by time of day"/></label><label>Display name<input maxLength={60} name="name" defaultValue={name} placeholder="Optional"/></label><button className="primary">Save greeting</button></form>
 <div className="csRow"><span>Hourly motivational quotes</span><Switch label="Hourly motivational quotes" on={quotes} change={()=>setQuotes(!quotes)}/></div></div></>}
 {section==='Navigation'&&<><div className="csPanel"><label className="csRow"><span>Default landing page</span><select value={landingPage(p)} onChange={e=>save({landing:e.target.value})}>{p.order.filter(id=>!p.hidden.includes(id)).map(id=><option key={id} value={id}>{moduleName(id)}</option>)}</select></label>{p.hidden.includes(p.landing)&&<small>Dashboard opens while {moduleName(p.landing)} is disabled.</small>}
 <div className="csRow"><span>Collapsed sidebar</span><Switch label="Collapsed sidebar" on={p.collapsed} change={()=>save({collapsed:!p.collapsed})}/></div></div>
 <div className="csPanel"><h2>Sidebar order and names</h2><List ids={p.order} label={moduleName} move={order=>save({order})} render={id=><><span>{byId(id).name}</span><form key={p.names[id]||''} onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('name')).trim();const names={...p.names};if(value&&value!==byId(id).name)names[id]=value;else delete names[id];save({names})}}><input aria-label={'Display name for '+byId(id).name} name="name" maxLength={48} placeholder={byId(id).name} defaultValue={p.names[id]||''}/><button>Save name</button></form></>}/></div></>}
 {section==='Appearance'&&<AppearanceEditor key={JSON.stringify([p.primary,p.secondary,p.motion,p.artwork,p.density])} p={p} save={save}/>}
 </fieldset></section>
}
