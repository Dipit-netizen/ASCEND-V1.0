export function shift(date,days){
 const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)
}
export function habitData(row){
 return row.routine??{periods:[{from:row.date,start:row.date,frequency:'Daily',weekdays:[]}],checks:row.done?[row.date]:[],archived:null}
}
export function scheduled(data,date){
 if(data.archived&&date>data.archived)return false
 const period=data.periods.findLast(p=>p.from<=date)
 if(!period||date<period.start)return false
 const weekday=new Date(date+'T12:00:00Z').getUTCDay()
 return period.frequency==='Daily'||(period.frequency==='Weekly'?weekday===new Date(period.start+'T12:00:00Z').getUTCDay():period.weekdays.includes(weekday))
}
// Find the previous scheduled occurrence without scanning gaps between schedule versions.
function previous(data,date){
 for(let i=data.periods.length-1;i>=0;i--){
  const p=data.periods[i],next=data.periods[i+1]?.from
  let end=next&&next<date?next:date
  if(data.archived&&data.archived<end)end=shift(data.archived,1)
  if(end<=p.from||end<=p.start)continue
  for(let n=1;n<=7;n++){
   const d=shift(end,-n)
   if(d<p.from||d<p.start)break
   if(scheduled(data,d))return d
  }
 }
 return ''
}
export function streaks(data,today){
 let current=0,longest=0,last=''
 for(const date of data.checks){
  if(date>today||!scheduled(data,date))continue
  current=last&&previous(data,date)===last?current+1:1
  longest=Math.max(current,longest);last=date
 }
 if(last!==today&&last!==previous(data,today))current=0
 return {current,longest}
}
export function consistency(data,dates,today){
 const due=dates.filter(d=>d<=today&&scheduled(data,d)),checked=new Set(data.checks)
 return {scheduled:due.length,completed:due.filter(d=>checked.has(d)).length}
}
export function taskStats(rows,from,to){
 return {due:rows.filter(r=>r.date>=from&&r.date<=to).length,completed:rows.filter(r=>r.routine?.completedOn>=from&&r.routine.completedOn<=to).length}
}

export function overdueAtEnd(row,end,today){
 const meta=row.routine
 const state=meta?.history?.findLast(h=>h.date<=end)
 if(state)return !state.done&&state.deadline<end
 if(end===today)return !row.done&&row.date<end
 if(!meta?.createdOn||meta.createdOn>end||row.date>=end)return false
 return row.done?!!meta.completedOn&&meta.completedOn>end:!meta.history?.length
}
