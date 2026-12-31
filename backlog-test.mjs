import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {day} from './store.mjs'
const dir=mkdtempSync(join(tmpdir(),'ascend-backlog-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const state=async()=>(await fetch(origin+'/api/state')).json()
const send=(action,row)=>fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(row)})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:950}})
 page.setDefaultTimeout(8000)
 const initial=await state(),chapter=initial.chapters.find(c=>c.name==='Kinematics')
 const buttons=name=>page.getByRole('button',{name,exact:true})
 const d=page.getByRole('dialog')
 await page.goto(origin)
 await buttons('JEE Command Center').click()
 await buttons('Backlogs').click()
 await buttons('Add Backlog').click()
 await d.getByLabel('Chapter').selectOption(chapter.id)
 await d.getByLabel('Priority').selectOption('High')
 await d.getByLabel('Target completion date').fill(day(-1))
 await d.getByLabel('Status').selectOption('In progress')
 await buttons('Save backlog').click()
 await page.getByText('1d overdue').waitFor()
 const row=(await state()).backlogs[0]
 assert.equal((await send('backlog-create',{...row,id:randomUUID()})).status,400)
 assert.equal((await send('backlog-edit',{...row,target:'2026-02-30'})).status,400)
 await buttons('Calendar').click()
 await buttons('Open planner '+row.target).click()
 await page.locator('.allDay button').filter({hasText:'Backlog deadline'}).click()
 await page.getByRole('dialog').getByRole('button',{name:'Cancel'}).click()
 await buttons('Overview').click()
 const displayed=new Date(day(-1)+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})
 await page.getByRole('button',{name:'Kinematics · '+displayed,exact:true}).click()
 for(const [label,filter] of [['Class','12'],['Subject','Chemistry'],['Priority','Low'],['Status','Completed']]){
   const control=page.locator('.bkFilters').getByLabel(label,{exact:true})
   await control.selectOption(filter)
   assert.equal(await page.locator('.bkTable tbody tr').count(),0)
   await control.selectOption('')
 }
 await page.getByLabel('Search backlogs').fill('kinem')
 await page.getByLabel('Sort by').selectOption('Priority')
 await page.screenshot({path:'backlog-preview.png',fullPage:true})
 await buttons('Edit Kinematics').click()
 await d.getByLabel('Target completion date').fill(day())
 await buttons('Save backlog').click()
 await page.getByText('Due today',{exact:true}).waitFor()
 await buttons('Edit Kinematics').click()
 await d.getByLabel('Status').selectOption('Completed')
 await buttons('Save backlog').click()
 await page.locator('.bkTable').filter({hasText:'Completed history'}).getByText('Kinematics').waitFor()
 assert.equal(await page.locator('.deadline').count(),0)
 const completed=await state()
 assert.deepEqual(completed.chapters,initial.chapters)
 const next={...row,id:randomUUID(),target:day(1)}
 assert.equal((await send('backlog-create',next)).status,200)
 assert.equal((await send('backlog-edit',row)).status,400)
 await page.reload()
 await buttons('JEE Command Center').click()
 await buttons('Backlogs').click()
 assert.equal(await page.locator('.deadline').count(),0)
 void page.getByRole('dialog',{name:'Confirm action'}).getByRole('button',{name:'Confirm',exact:true}).click()
 await page.locator('.bkTable').filter({hasText:'Completed history'}).getByLabel('Delete Kinematics').click()
 await page.getByText('No completed backlogs match.').waitFor()
 assert.equal((await send('restore',{...completed,confirm:'RESTORE'})).status,200)
 assert.equal((await send('import',completed)).status,200)
 assert.deepEqual(await state(),completed)
 console.log('PASS backlog lifecycle, calendar, overview, filters, overdue boundaries, active uniqueness, independent chapter progress and archive recovery')
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}
