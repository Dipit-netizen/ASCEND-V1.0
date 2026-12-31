export function studyStarts(today:string,weekStart:string):Record<string,string>{
 const first=new Date(today+'T12:00:00Z')
 first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+(weekStart==='Sunday'?0:6))%7)
 return {Today:today,Week:first.toISOString().slice(0,10),Month:today.slice(0,7)+'-01'}
}
