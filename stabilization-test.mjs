import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {openStore} from './store.mjs'
import {encodeArchive,archiveLimit} from './settings.mjs'
import {overdueAtEnd} from './routine-model.mjs'
import {serve} from './server.mjs'
import {registry} from './module-registry.mjs'
import {verifyProduction} from './verify-production.mjs'
import {once} from 'node:events'
import {chromium} from 'playwright-core'

const dir=mkdtempSync(join(tmpdir(),'ascend-stabilization-'))
process.env.ASCEND_BACKUP_DIR=join(dir,'backups')
const folder=join(dir,'workspace')
let s=openStore(folder),server,browser
try{
 const tiny=s.manager.pack()
 const c=s.snapshot().chapters.find(c=>c.subject==='Physics')
 const id=randomUUID(),target={...c,subject:'Chemistry'}
 const session={id,kind:'session',title:'Synthetic',chapterId:c.id,subject:c.subject,date:'2026-12-01',minutes:51}
 s.update('session-save',session)
 assert.throws(()=>s.update('chapter-edit',target),/lock the chapter subject/)
 s.update('session-edit',{...session,notes:'Still editable'})
 assert.equal(s.snapshot().records[0].minutes,51)
 s.update('delete',{id})
 for(const [create,remove,record] of [
  ['revision-create','revision-delete',{id:randomUUID(),chapterId:c.id,date:'2026-12-01',time:'',notes:''}],
  ['backlog-create','backlog-delete',{id:randomUUID(),chapterId:c.id,target:'2026-12-01',priority:'High',status:'Not started'}]
 ]){
  s.update(create,record);assert.throws(()=>s.update('chapter-edit',target),/lock the chapter subject/)
  s.update(remove,record)
 }
 s.update('chapter-edit',target)
 s.update('chapter-edit',c)
 s.update('exam-create',{id:randomUUID(),name:'Synthetic portion',category:'mock',date:'2027-01-01',portion:[c.id],details:''})
 assert.throws(()=>s.update('chapter-edit',target),/lock the chapter subject/)
 s.update('session-save',session)
 const documentId=randomUUID(),scan=Buffer.from('%PDF-1.4\nSynthetic recovery fixture\n%%EOF')
 s.update('fitness-save',{kind:'document',id:documentId,date:'2026-12-01',name:'fixture.pdf',mime:'application/pdf',notes:'Synthetic',data:scan.toString('base64')})
 const payload=s.manager.portable(),bytes=Buffer.byteLength(payload)
 assert.equal(Buffer.byteLength(encodeArchive(JSON.parse(payload),bytes)),bytes)
 assert.throws(()=>encodeArchive(JSON.parse(payload),bytes-1),RangeError)
 assert.equal(archiveLimit,255*1024*1024)
 s.close();s=openStore(folder,{archiveByteLimit:bytes-1})
 assert.throws(()=>s.manager.portable(),RangeError)
 const native=s.manager.backup(),copy=new DatabaseSync(native,{readOnly:true})
 assert.equal(copy.prepare('SELECT sum(minutes) AS n FROM records').get().n,51)
 assert.deepEqual(Buffer.from(copy.prepare('SELECT file FROM fitness WHERE id=?').get(documentId).file),scan)
 copy.close()
 const request={action:'restore',file:tiny}
 const preview=s.transfer(request,false)
 s.transfer({...request,...preview,confirmation:'RESTORE'},true)
 assert.equal(s.snapshot().records.length,0)
 assert(readdirSync(process.env.ASCEND_BACKUP_DIR).some(f=>/^safety-.*\.sqlite$/.test(f)))
 const day='2026-12-10'
 const row={date:'2026-12-01',done:1,routine:{createdOn:'2026-11-10',completedOn:'2026-12-12'}}
 assert(overdueAtEnd(row,day,'2026-12-20'))
 assert(!overdueAtEnd(row,'2026-12-12','2026-12-20'))
 row.routine.history=[{date:'2026-11-10',deadline:'2026-12-20',done:false},{date:'2026-12-12',deadline:'2026-12-01',done:true}]
 assert(!overdueAtEnd(row,day,'2026-12-20'))
 for(const [date,minutes] of [['2027-03-01',51],['2027-02-28',10],['2027-03-02',90]])s.update('session-save',{...session,id:randomUUID(),date,minutes})
 s.manager.save({...s.manager.settings(),weekStart:'Sunday'})
 for(const name of ['First exam','Second exam'])s.update('exam-create',{id:randomUUID(),name,category:'mock',date:'2027-03-10',portion:[c.id],details:''})
 s.close();s=null
 server=serve(folder,0);await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port
 await verifyProduction(origin)
 const html=await (await fetch(origin)).text()
 for(const [,url] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g))assert.equal((await fetch(origin+url)).status,200)
 for(const path of ['workspace','profile','settings-info'])assert.equal((await fetch(origin+'/api/'+path)).status,200)
 browser=await chromium.launchPersistentContext(join(dir,'edge-test-profile'),{channel:'msedge',headless:true,viewport:null,args:['--window-size=1440,900']})
 const settingsPage=await browser.newPage()
 await settingsPage.goto('edge://settings/appearance')
 await settingsPage.evaluate(()=>new Promise(resolve=>chrome.settingsPrivate.setDefaultZoom(2,resolve)))
 const page=await browser.newPage()
 await page.clock.setFixedTime(new Date('2027-03-01T12:00:00'))
 await page.goto(origin);await page.locator('aside button').first().waitFor();await page.keyboard.press('Tab')
 const focused=()=>page.evaluate(()=>document.activeElement?.tagName)
 assert.equal(await focused(),'BUTTON')
 assert(await page.evaluate(()=>devicePixelRatio>=2&&innerWidth<=750))
 await page.locator('aside').getByRole('button',{name:'Settings',exact:true}).focus()
 await page.keyboard.press('Enter');await page.getByRole('heading',{name:'General',exact:true}).waitFor()
 await page.getByRole('switch',{name:'Scheduled revisions'}).focus();await page.keyboard.press('Space')
 await page.getByText('Settings saved.').waitFor()
 for(const module of registry){
  await page.locator('aside').getByRole('button',{name:module.name,exact:true}).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading',{name:module.name,level:1,exact:true}).waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),module.name+' at 200%')
 }
 await page.locator('aside').getByRole('button',{name:'JEE Command Center'}).click()
 const figures=page.locator('section.panel').filter({has:page.getByRole('heading',{name:'Study totals'})})
 assert.deepEqual(await figures.locator('strong').allTextContents(),['0h 51m','1h 01m','0h 51m'])
 await page.getByRole('button',{name:'Chapter Tracker',exact:true}).click()
 await page.getByRole('button',{name:c.name,exact:true}).click()
 await page.getByRole('button',{name:/Second exam/}).click()
 assert.equal(await page.getByLabel('Exam name').inputValue(),'Second exam')
 console.log('PASS chapter dependencies, portable byte boundaries, native and safety backups, as-of deadlines, production routes, keyboard and Edge 200% zoom')
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));s?.close();rmSync(dir,{recursive:true,force:true})}
