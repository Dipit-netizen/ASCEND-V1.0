// Deterministic ridgelines and pine silhouettes, drawn at banner resolution.
const noise=(i:number)=>Math.abs(Math.sin(i*322.7)*8753.21)%1
function ridge(level:number,points:number[],color:string,trees=false){
 const paths:string[]=[]
 for(let i=0;i<=600;i++){
  const t=i*(points.length-1)/600
  const j=Math.floor(t)
  const x=i*2, y=points[j]+((points[j+1]??points[j])-points[j])*(t-j)+Math.sin(i/6)*2+noise(i+level)*5
  paths.push(x+','+y)
  if(trees && i%2===0){
   const h=4+noise(i*3+level)**3*level
   paths.push((x+2)+','+(y-h), (x+5)+','+y)
  }
 }
 return <polygon fill={color} points={'0,260 '+paths.join(' ')+' 1200,260'}/>
}
export function Alpine(){
 return <svg viewBox="0 0 1200 250" preserveAspectRatio="xMidYMid slice" className="art" aria-hidden="true">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#322c63"/><stop offset=".42" stopColor="#9a80d8"/><stop offset=".7" stopColor="#efb4be"/><stop offset="1" stopColor="#ffdbb2"/></linearGradient>
 <linearGradient id="shade"><stop stopColor="#19182f"/><stop offset=".25" stopColor="#211d40" stopOpacity=".94"/><stop offset=".7" stopColor="#29234f" stopOpacity="0"/></linearGradient>
 <radialGradient id="halo"><stop stopColor="#ffd4ae" stopOpacity=".85"/><stop offset="1" stopColor="#ffc59e" stopOpacity="0"/></radialGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H1200V250H0Z"/>
 <circle cx="895" cy="133" r="208" fill="url(#halo)"/>
 {Array.from({length:105},(_,i)=><circle key={i} cx={420+noise(i+87)*780} cy={noise(i)*100} r={noise(i+12)*1.1} fill="white" opacity=".7"/>)}
 <svg x="839" y="85" width="112" height="112"><NorthStar landscape/></svg>
 <g fill="#ffd7cd" opacity=".48"><path d="M665 120l113 -6 70 5-75 -1zM824 137l92 -5 98 6-88 -2zM973 93l122 -7 49 6z"/></g>
 {ridge(1,[100,100,140,120,140,100,123,150,131,151,119,135,104,154,164,151,179,146,102,130,90],'#a07db9')}
 {ridge(2,[40,30,45,70,99,60,120,95,122,74,116,136,163,134,158,183,151,138,95,79,98],'#715da4')}
 <path fill="#bb9fd4" d="M540 76l-30 36 25-16 5 4 14-6 46 26-32-27zM1081 98l-64 46 45-23-3 7z"/>
 {ridge(3,[0,60,30,40,103,74,136,112,153,183,202,181,158,141,88],'#4c4184')}
 {ridge(12,[50,90,110,95,121,170,132,166,186,209,222,194,154,151,112],'#302b5d',true)}
 {ridge(24,[100,111,122,150,164,142,181,202,228,245,226,195,178,139],'#1d1c41',true)}
 {ridge(47,[124,139,185,171,200,223,244,256,236,226,181],'#12152d',true)}
 <path fill="none" stroke="#342549" strokeWidth="2" d="M733 78q6 0 9 5 2-7 10-8M763 64q5 0 7 4 3-5 7-5M784 83q4 0 6 4 2-4 6-5"/>
 <path fill="url(#shade)" d="M0 0H1200V250H0Z"/>
 </svg>
}
import {NorthStar} from './NorthStar'
