import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {day,openStore} from './store.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-fitness-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser,archive
try{
 const post=(a,data)=>fetch(origin+'/api/'+a,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)})
 const state=async()=> (await fetch(origin+'/api/state')).json()
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage()
 const btn=name=>page.getByRole('button',{name,exact:true})
 const saved=async(name)=>{await Promise.all([page.waitForResponse(r=>r.url().endsWith('/fitness-save')&&r.status()===200),btn(name).click()])}
 await page.goto(origin)
 await btn('Fitness & Gym').click()
 await btn('Workout Planner').click()
 await page.getByLabel('Plan name').fill('Fixture workout')
 await page.getByLabel('Muscle groups').fill('Shoulders')
 await page.getByLabel('Exercises (one per line)').fill('Fixture exercise')
 await page.locator('.fitForm').getByLabel('Start time (optional)').fill('18:00')
 await page.locator('.fitForm').getByLabel('End time (optional)').fill('18:45')
 await saved('Save weekly plan')
 await btn('Dashboard').click()
 await page.locator('.hubCard').filter({has:page.getByRole('heading',{name:'Fitness & Gym'})}).getByText('Fixture workout',{exact:false}).waitFor()
 await btn('Calendar').click();await btn('Open planner '+day()).click()
 await page.locator('.timeBlock').filter({hasText:'Fixture workout'}).click()
 await page.getByRole('button',{name:'Track '+day(),exact:true,pressed:true}).waitFor()
 await btn('Previous month').click()
 const historical=await page.locator('.fitMonth button').first().getAttribute('aria-label')
 await btn(historical).click()
 await page.getByLabel('Gym attendance').selectOption('Attended')
 await page.getByLabel('Water (mL)').fill('500')
 await page.getByLabel('Actual bedtime').fill('23:30')
 await page.getByLabel('Wake-up time').fill('07:00')
 await page.getByText('Sleep duration · 7h 30m').waitFor()
 await page.getByLabel('Food and wellbeing summary').fill('Synthetic daily note')
 await saved('Save day')
 await page.getByLabel('Water (mL)').fill('600');await saved('Save day')
 await btn('Running').click()
 await page.getByLabel('Distance (km, optional)').fill('2.5')
 await page.getByLabel('Duration (minutes, optional)').fill('25')
 await saved('Save activity')
 await page.getByText(/Longest recorded run: 2.5 km/).waitFor()
 await btn('Calendar').click();await btn('Open planner '+day()).click()
 const untilSunday=(7-new Date(day()+'T12:00').getDay())%7
 for(let i=0;i<untilSunday;i++)await btn('Next day').click()
 await page.locator('.allDay button').filter({hasText:'Sunday activity'}).click()
 assert.equal(await page.getByLabel('Activity date').inputValue(),day(untilSunday))
 for(const status of ['Postponed','Rest']){
   await page.getByLabel('Activity status').selectOption(status)
   await saved('Save activity')
   assert.equal((await state()).fitness.find(r=>r.kind==='run'&&r.id===day(untilSunday)).status,status)
 }
 await btn('Workout Planner').click()
 await page.getByLabel('Day type').selectOption('Rest day')
 await saved('Save weekly plan')
 assert.equal((await state()).fitness.find(r=>r.kind==='split').rest,true)
 await btn('Health Records').click()
 const pdf=Buffer.from('%PDF-1.4\n/CreationDate (D:20250203103000)\n%%EOF')
 await page.getByLabel('Upload scan').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:pdf})
 await page.getByLabel('Document date').waitFor()
 assert.equal(await page.getByLabel('Document date').inputValue(),'2025-02-03')
 await page.getByLabel('Document date').fill('2025-02-04')
 await page.getByLabel('Clinician notes').fill('Synthetic note')
 await saved('Save document');await btn('Edit details').click()
 await page.getByLabel('Clinician notes').fill('Edited synthetic note')
 await saved('Save document')
 const png=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1])
 await page.getByLabel('Upload scan').setInputFiles({name:'scan-2025-03-01.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 await saved('Save document')
 archive=await state()
 const docs=archive.fitness.filter(r=>r.kind==='document')
 assert.equal(docs.length,2)
 const doc=docs.find(d=>d.mime==='application/pdf')
 assert.equal(doc.date,'2025-02-04')
 assert.equal(doc.notes,'Edited synthetic note')
 assert.deepEqual(Buffer.from(await (await fetch(origin+'/api/fitness-file/'+doc.id)).arrayBuffer()),pdf)
 assert.equal(archive.fitness.find(r=>r.kind==='day').water,600)
 assert.equal((await post('fitness-save',{...doc,data:Buffer.from('invalid').toString('base64')})).status,400)
 assert.equal((await post('fitness-delete',doc)).status,200)
 assert.equal((await post('restore',{...archive,confirm:'RESTORE'})).status,200)
 assert.deepEqual(await state(),archive)
 console.log('PASS historical editing, sleep, split, calendar, dashboard, run records, PDF and image uploads, export and recovery')
}finally{
 await browser?.close()
 await new Promise(resolve=>server.close(resolve))
 try{if(archive){const reopened=openStore(dir);try{assert.deepEqual(JSON.parse(JSON.stringify(reopened.snapshot())),archive)}finally{reopened.close()}}}finally{rmSync(dir,{recursive:true,force:true})}
}
