import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {day} from './store.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-review-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
 const state=async()=> (await fetch(origin+'/api/state')).json()
 async function post(action,data){
 const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)})
 assert.equal(r.status,200,action)
 }
 const today=day(),prior=day(-8),chapter=(await state()).chapters[0]
 const profile=await (await fetch(origin+'/api/profile')).json()
 await post('settings-save',{...profile.general,dateFormat:'YYYY-MM-DD'})
 for(const [date,minutes] of [[today,90],[prior,30]])await post('add',{kind:'session',date,minutes,title:'Sample session',subject:'Physics'})
 const task={id:randomUUID(),title:'Sample task',date:today,priority:'High',notes:''}
 await post('task-add',task);await post('task-complete',{id:task.id,completed:true})
 const habit={id:randomUUID(),title:'Sample habit',date:today,frequency:'Daily',weekdays:[]}
 await post('habit-add',habit);await post('habit-check',{id:habit.id,date:today,completed:true})
 await post('fitness-save',{kind:'day',id:today,attendance:'Attended',water:null,bed:'23:30',wake:'07:00',summary:''})
 await post('add',{kind:'workout',title:'Sample workout',minutes:0,date:today,subject:'General'})
 await post('toggle',(await state()).records.find(r=>r.kind==='workout'))
 const book={id:randomUUID(),title:'Sample book',author:'',notes:'',status:'Currently Reading'}
 await post('book-add',book);await post('book-edit',{...book,status:'Completed'});await post('book-edit',{...book,status:'Completed',notes:'Updated'})
 const b={id:randomUUID(),chapterId:chapter.id,priority:'High',target:today,status:'Not started'}
 await post('backlog-create',b);await post('backlog-edit',{...b,status:'Completed'})
 const exam={id:randomUUID(),name:'Sample mock',category:'mock',date:today,portion:[],details:''}
 await post('exam-create',exam);await post('exam-result',{id:exam.id,result:{marks:{Physics:{obtained:-2,maximum:10},Chemistry:{obtained:8,maximum:10}},reflection:''}})
 const revision={id:randomUUID(),chapterId:chapter.id,date:prior,time:'',notes:'',sessionId:null}
 await post('revision-create',revision);await post('revision-complete',{id:revision.id})
 await post('import',{version:1,records:[{id:randomUUID(),title:'Undated book',kind:'book',date:today,done:1,subject:'General',minutes:0}]})
 const snapshot=await state()
 assert.equal(snapshot.records.find(r=>r.id===book.id).shelfHistory.length,2)
 assert.equal(snapshot.records.find(r=>r.id===task.id).routine.createdOn,today)
 assert.equal(snapshot.backlogs[0].resolvedOn,today)
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage({viewport:{width:1366,height:850}})
 const errors=[],posts=[],external=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());if(!r.url().startsWith(origin))external.push(r.url())})
 const button=s=>page.getByRole('button',{name:s,exact:true}),tab=s=>page.getByRole('navigation',{name:'Analytics sections'}).getByRole('button',{name:s,exact:true})
 await page.goto(origin);await button('Analytics').click()
 const filter=page.locator('.arFilter select')
 await filter.selectOption('Custom date range')
 await page.getByLabel('From',{exact:true}).fill(today);await page.getByLabel('Through',{exact:true}).fill(today)
 const metrics=()=>page.locator('.arMetrics strong').allTextContents()
 assert.deepEqual(await metrics(),['1.5h','1','1','1','1'])
 await page.getByRole('heading',{name:/Monthly summary/}).waitFor()
 await page.locator('.recharts-bar-rectangle path').first().hover()
 await page.locator('.recharts-default-tooltip:visible').first().waitFor()
 await tab('JEE').click();assert.deepEqual(await metrics(),['1.5','1','1','1','0'])
 const mock=page.locator('.arPlot').filter({has:page.getByRole('heading',{name:'Mock performance by subject'})})
 await mock.locator('summary').click();await mock.getByText('-20%',{exact:true}).waitFor()
 await tab('Fitness').click();assert.deepEqual(await metrics(),['1','1','1','0'])
 await page.getByLabel(today+' · Attended').waitFor()
 const sleep=page.locator('.arPlot').filter({has:page.getByRole('heading',{name:'Recorded sleep duration'})})
 await sleep.locator('summary').click();await sleep.getByText('7.5h',{exact:true}).waitFor()
 await tab('Productivity').click();assert.deepEqual(await metrics(),['1','1','0']);await page.locator('.arBig').getByText('100%',{exact:true}).waitFor()
 await tab('Reading').click();await page.getByText('1 completed books have no recorded completion date.').waitFor()
 await page.getByRole('checkbox',{name:'Compare previous period'}).uncheck();assert.equal(await page.locator('.arCaption span').count(),0)
 await tab('Overview').click()
 await page.getByLabel('Through',{exact:true}).fill(prior);await page.getByRole('alert').waitFor()
 await page.getByLabel('From',{exact:true}).fill(prior);assert.deepEqual(await metrics(),['0.5h','0','0','0','0'])
 await page.clock.install({time:new Date('2024-03-01T12:00:00')});await page.reload();await button('Analytics').click()
 await filter.selectOption('Last month');await page.getByText('2024-02-01 – 2024-02-29',{exact:true}).waitFor()
 await page.getByText('Compared with 2024-01-01 – 2024-01-31').waitFor()
 await filter.selectOption('This week');await page.getByText('2024-02-26 – 2024-03-01',{exact:true}).waitFor()
 assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);assert.deepEqual(external,[])
 assert.deepEqual(await state(),snapshot)
 await post('restore',{...snapshot,confirm:'RESTORE'});assert.deepEqual(await state(),snapshot)
 console.log('PASS five review tabs, exact totals, deduplication, source dates, legacy gaps, leap month, Monday boundaries, tooltip, offline read-only access and archive round-trip')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}
