// IDs are persistent navigation keys. Labels can change without migrating preferences.
export const registry=[
 {id:'home',name:'Dashboard',group:'Workspace',required:true},
 {id:'jee',name:'JEE Command Center',group:'Workspace',sources:['Study Log','Exams & Mock Tests','Backlogs','Revisions','Chapter Tracker']},
 {id:'tasks',name:'Tasks',group:'Workspace',sources:['Tasks']},
 {id:'calendar',name:'Calendar',group:'Workspace',sources:['Calendar']},
 {id:'habits',name:'Habits',group:'Personal'},
 {id:'fitness',name:'Fitness & Gym',group:'Personal',sources:['Fitness & Gym']},
 {id:'reading',name:'Reading Library',group:'Personal',sources:['Reading Library']},
 {id:'analytics',name:'Analytics',group:'Insights'},
 {id:'studio',name:'Customization',group:'Insights',required:true},
 {id:'settings',name:'Settings',group:'Workspace',required:true}
]
const sourceOwners=new Map(registry.flatMap(m=>(m.sources??[]).map(source=>[source,m.id])))
export function eventModule(source){return sourceOwners.get(source)}
export const cards=[
 {id:'schedule',module:'calendar',title:'Today’s schedule',link:'View calendar'},
 {id:'tasks',module:'tasks',title:'Today’s tasks',link:'View tasks'},
 {id:'habits',module:'habits',title:'Daily habits',link:'View habits'},
 {id:'study',module:'jee',title:'JEE overview',link:'Open JEE'},
 {id:'fitness',module:'fitness',title:'Fitness & Gym',link:'Open fitness'},
 {id:'reading',module:'reading',title:'Reading Library',link:'Open library'}
]
export const appearance={primary:'#b49bff',secondary:'#e5c07b',density:'comfortable',motion:true,artwork:true}
export function defaults(){return {...appearance,order:registry.map(m=>m.id),cardOrder:cards.map(c=>c.id),hidden:[],hiddenCards:[],names:{},landing:'home',collapsed:false,greeting:''}}
const own=(o,k)=>Object.hasOwn(o,k)
function check(ok){if(!ok)throw Error('Invalid workspace preference')}
export function preferences(value={},strict=false){
 const result=defaults(),ids=result.order,cardIds=result.cardOrder
 check(value&&typeof value==='object'&&!Array.isArray(value))
 for(const [k,v] of Object.entries(value)){
  if(!own(result,k)){check(!strict);continue}
  if(['order','cardOrder','hidden','hiddenCards'].includes(k)){
   const known=k==='hiddenCards'||k==='cardOrder'?cardIds:ids
   check(Array.isArray(v))
   const valid=[...new Set(v.filter(id=>known.includes(id)&&!(k==='hidden'&&registry.find(m=>m.id===id).required)))]
   if(strict)check(valid.length===v.length)
   result[k]=k==='order'||k==='cardOrder'?[...valid,...known.filter(id=>!valid.includes(id))]:valid
  }else if(k==='names'){
   check(v&&typeof v==='object'&&!Array.isArray(v))
   for(const [id,name] of Object.entries(v)){if(!ids.includes(id)){check(!strict);continue}check(typeof name==='string'&&name.length<=48);if(name.trim())result.names[id]=name.trim()}
  }else if(k==='landing'){if(strict)check(ids.includes(v));result.landing=ids.includes(v)?v:'home'}
  else if(k==='primary'||k==='secondary'){check(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v));result[k]=v.toLowerCase()}
  else if(k==='density'){check(v==='compact'||v==='comfortable');result[k]=v}
  else if(k==='greeting'){check(typeof v==='string'&&v.length<=100);result[k]=v.trim()}
  else{check(typeof v==='boolean');result[k]=v}
 }
 return result
}
export function landingPage(p){return p.hidden.includes(p.landing)?'home':p.landing}
// Lift very dark swatches until text has a 4.5:1 contrast ratio on the shell's dark accent surfaces.
export function readable(hex){
 let rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 const linear=n=>n<=10.314?n/3294.6:((n/255+0.055)/1.055)**2.4
 while(rgb.reduce((a,n,i)=>a+linear(n)*[.2126,.7152,.0722][i],0)<.34)rgb=rgb.map(n=>Math.ceil(n+(255-n)*.08))
 return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('')
}
