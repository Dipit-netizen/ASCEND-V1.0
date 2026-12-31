import {useId} from 'react'

export function NorthStar({landscape=false}:{landscape?:boolean}){
 const maskId=useId()
 return <svg viewBox={landscape?'36 25 184 194':'0 0 256 256'} aria-hidden="true" focusable="false">
  {landscape&&<defs><filter id={maskId} colorInterpolationFilters="sRGB">
   <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 5 0 0 -0.6"/>
  </filter></defs>}
  <image href="/assets/ascend-v1.png" width="256" height="256" filter={landscape?'url(#'+maskId+')':undefined}/>
 </svg>
}
