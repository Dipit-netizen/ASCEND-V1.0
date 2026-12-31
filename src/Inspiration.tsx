import {useEffect,useState} from 'react'
import quotes from './quotes.json'

function hourlyQuote(){
 const now=new Date()
 const phase=((60-now.getTimezoneOffset()%60)%60)
 const hour=Math.floor((now.getTime()+phase*60000)/3600000)
 return quotes[hour%quotes.length]
}
export function Inspiration(){
 const [quote,setQuote]=useState(hourlyQuote)
 useEffect(()=>{
   let timer:number
   function update(){
     window.clearTimeout(timer)
     setQuote(hourlyQuote())
     const now=new Date()
     timer=window.setTimeout(update,3600000-now.getMinutes()*60000-now.getSeconds()*1000-now.getMilliseconds())
   }
   update()
   document.addEventListener('visibilitychange',update)
   window.addEventListener('focus',update)
   return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('focus',update)}
 },[])
 return <p className="hourlyQuote">{quote}</p>
}
