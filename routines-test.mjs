import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {day,openStore} from './store.mjs'
import {habitData,streaks,consistency,taskStats} from './routine-model.mjs'

const start='2024-01-01'
const m={periods:[{start,from:start,frequency:'Selected weekdays',weekdays:[1,5]}],checks:[start,'2024-01-05','2024-01-08'],archived:null}
assert.deepEqual(streaks(m,'2024-01-12'),{current:3,longest:3})
assert.deepEqual(streaks(m,'2024-01-13'),{current:0,longest:3})
assert.deepEqual(consistency(m,['2024-01-05','2024-01-06','2024-01-08'],'2024-01-08'),{scheduled:2,completed:2})
const weekly={...m,periods:[{...m.periods[0],frequency:'Weekly',weekdays:[]}],checks:[start,'2024-01-08']}
assert.deepEqual(streaks(weekly,'2024-01-14'),{current:2,longest:2})
const dir=mkdtempSync(join(tmpdir(),'ascend-routines-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser,expected
try{
 const state=async()=> (await fetch(origin+'/api/state')).json()
 const post=(action,r)=>fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(r)})
 const legacy={id:randomUUID(),title:'Legacy deadline',kind:'task',date:day(),subject:'Physics',startTime:'10:00',endTime:'11:00',minutes:0,done:0}
 const oldHabit={...legacy,id:randomUUID(),title:'Legacy habit',kind:'habit',date:day(-1),done:1}
 assert.equal((await post('import',{version:1,records:[legacy,oldHabit]})).status,200)
 assert.deepEqual(habitData((await state()).records[1]).checks,[day(-1)])
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage(),btn=name=>page.getByRole('button',{name,exact:true})
 const save=async(action,button)=>{await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/'+action)&&r.status()===200),btn(button).click()])}
 await page.goto(origin)
 await btn('Tasks').click();await btn('Add task').click()
 await page.getByLabel('Task name').fill('Fixture task')
 await page.getByLabel('Priority',{exact:true}).selectOption('High')
 await page.getByLabel('Deadline',{exact:true}).fill(day(-1))
 await page.getByLabel('Note (optional)').fill('Original note')
 await save('task-add','Save task')
 const task=page.locator('.rhPanel article').filter({hasText:'Fixture task'})
 await task.getByText(/Overdue/).waitFor()
 await task.getByRole('button',{name:'Edit'}).click()
 await page.getByLabel('Deadline',{exact:true}).fill(day())
 await save('task-edit','Save task')
 await page.getByLabel('Sort by').selectOption('Priority')
 assert.match(await page.locator('.rhPanel article').first().innerText(),/Fixture task/)
 await task.getByRole('checkbox').click()
 await task.getByRole('checkbox',{checked:true}).waitFor()
 assert.deepEqual(taskStats((await state()).records.filter(r=>r.kind==='task'),day(),day()),{due:2,completed:1})
 await btn('Calendar').click();await btn('Open planner '+day()).click()
 await page.locator('.allDay button').filter({hasText:'Legacy deadline'}).click()
 await btn('Habits').click();await btn('Add habit').click()
 await page.getByLabel('Habit name').fill('Fixture habit')
 await page.getByLabel('Start date',{exact:true}).fill(day(-14))
 await page.getByLabel('Frequency').selectOption('Weekly')
 await save('habit-add','Save habit')
 await page.getByRole('checkbox',{name:'Fixture habit',exact:true}).click()
 await page.getByRole('checkbox',{name:'Fixture habit',checked:true}).waitFor()
 const habit=(await state()).records.find(r=>r.title==='Fixture habit')
 assert.equal((await post('habit-check',{id:habit.id,date:day(-1),completed:true})).status,400)
 assert.equal((await post('habit-check',{id:habit.id,date:day(-7),completed:true})).status,200)
 await btn('Edit').click()
 await page.getByLabel('Frequency').selectOption('Daily')
 await save('habit-edit','Save habit')
 const revised=(await state()).records.find(r=>r.id===habit.id)
 assert.deepEqual(streaks(habitData(revised),day()),{current:2,longest:2})
 await btn('Dashboard').click();await page.locator('.hubCard').filter({hasText:'Daily habits'}).getByText(/Fixture habit/).waitFor()
 assert.equal(await page.getByRole('checkbox').count(),0)
 await btn('Habits').click();await page.getByLabel('Tracked habit').selectOption(habit.id)
 void page.getByRole('dialog',{name:'Confirm action'}).getByRole('button',{name:'Confirm',exact:true}).click();await save('habit-archive','Archive')
 assert.equal(await page.getByRole('checkbox',{name:'Fixture habit'}).count(),0)
 await btn('Tasks').click();void page.getByRole('dialog',{name:'Confirm action'}).getByRole('button',{name:'Confirm',exact:true}).click()
 await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/delete')),task.getByRole('button',{name:'Delete'}).click()])
 expected=await state()
 assert.equal(expected.records.find(r=>r.id===legacy.id).startTime,'10:00')
 assert.deepEqual(habitData(expected.records.find(r=>r.id===habit.id)).checks,[day(-7),day()])
 assert.equal((await post('restore',{...expected,confirm:'RESTORE'})).status,200)
 assert.deepEqual(await state(),expected)
 console.log('PASS task CRUD, all-day deadlines, dashboard, frequency-aware streaks, archive, legacy records and backup')
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve))
 try{if(expected){const store=openStore(dir);try{assert.deepEqual(JSON.parse(JSON.stringify(store.snapshot())),expected)}finally{store.close()}}}finally{rmSync(dir,{recursive:true,force:true})}
}
