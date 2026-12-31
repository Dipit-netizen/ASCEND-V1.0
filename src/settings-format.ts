export const initial={dateFormat:'Long',timeFormat:'24-hour',weekStart:'Monday',exams:true,results:true,revisions:true,tasks:true,calendar:true,automatic:false}
export type General=typeof initial
export function displayDate(day:string,format:string){
 const [y,m,d]=day.split('-')
 if(format==='DD/MM/YYYY')return [d,m,y].join('/')
 if(format==='MM/DD/YYYY')return [m,d,y].join('/')
 if(format==='YYYY-MM-DD')return day
 return new Date(day+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})
}
export function displayTime(time:string|undefined,format:string){
 if(!time||format==='24-hour')return time
 const [h,m]=time.split(':');return (Number(h)%12||12)+':'+m+(Number(h)<12?' AM':' PM')
}
