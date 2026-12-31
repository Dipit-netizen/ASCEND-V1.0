export function Switch({label,on,change,disabled=false}:{label:string,on:boolean,change:()=>void,disabled?:boolean}){
 return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="csSwitch" onClick={change}><i/></button>
}
