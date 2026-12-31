import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {day} from './store.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-calendar-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
 const state=async()=> (await fetch(origin+'/api/state')).json()
 const post=(action,row)=>fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(row)})
 const chapter=(await state()).chapters[0]
 for(const kind of ['session','task','book','workout']){
   assert.equal((await post('add',{title:'Fixture '+kind,kind,date:day(),subject:'Physics',minutes:kind==='session'?25:0})).status,200)
 }
 assert.equal((await post('chapter-edit',{...chapter,testDate:day(),testStatus:'Scheduled',startTime:'10:15',endTime:'11:00'})).status,200)
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage()
 const btn=name=>page.getByRole('button',{name,exact:true})
 await page.goto(origin)
 await btn('Calendar').click()
 await btn('Next month').click()
 await btn('Previous month').click()
 await btn('Today').click()
 await btn('Open planner '+day()).click()
 assert.equal(await page.locator('.hourLine').count(),24)
 await page.locator('.nowLine').waitFor()
 await btn('Add event').click()
 const form=page.getByRole('dialog')
 await form.getByLabel('Title').fill('Practice block')
 await form.getByLabel('Start time').fill('10:00')
 await form.getByLabel('End time').fill('11:30')
 await form.getByLabel('Description').fill('Synthetic fixture')
 await form.getByLabel('Recurrence').selectOption('Daily')
 await btn('Save event').click()
 const block=page.locator('.timeBlock').filter({hasText:'Practice block'})
 await block.waitFor()
 const first=await block.boundingBox()
 const other=await page.locator('.timeBlock').filter({hasText:chapter.name}).boundingBox()
 assert.equal(first.height,90)
 assert.ok(first.x+first.width<=other.x)
 await btn('Next day').click()
 await block.waitFor()
 await btn('Previous day').click()
 await block.click()
 await form.getByLabel('Title').fill('Edited block')
 await btn('Save event').click()
 await btn('Month').click()
 await page.locator('.calCell.selected').waitFor()
 await btn('Dashboard').click()
 await page.locator('.hubCard').first().getByText(/Edited block/).waitFor()
 for(const [kind,destination] of [['task','Tasks'],['book','Reading Library'],['workout','Fitness & Gym'],['session','JEE Command Center']]){
   await btn('Calendar').click();await btn('Open planner '+day()).click()
   await page.locator('.allDay button').filter({hasText:'Fixture '+kind}).click()
   await page.getByRole('heading',{name:destination,exact:true}).first().waitFor()
   if(kind==='session')assert.equal(await page.getByLabel('Topic (optional)').inputValue(),'Fixture session')
   else assert.equal(await page.evaluate(()=>document.activeElement.textContent.includes('Fixture')),true)
 }
 await btn('Calendar').click();await btn('Open planner '+day()).click()
 await page.locator('.timeBlock').filter({hasText:chapter.name}).click()
 await page.getByRole('heading',{name:chapter.name,exact:true}).waitFor()
 const archive=await state()
 assert.equal(archive.records.filter(r=>r.kind==='schedule').length,1)
 const manual=archive.records.find(r=>r.kind==='schedule')
 assert.equal((await post('schedule-edit',{...manual,endTime:'09:00'})).status,400)
 assert.equal((await post('restore',{...archive,confirm:'RESTORE'})).status,200)
 assert.deepEqual(await state(),archive)
 console.log('PASS month/day navigation, linked modules, timed overlap, recurrence, edit, dashboard and archive recovery')
}finally{
 await browser?.close()
 await new Promise(resolve=>server.close(resolve))
 rmSync(dir,{recursive:true,force:true})
}
