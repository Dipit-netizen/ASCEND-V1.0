import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,copyFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {openStore,day} from './store.mjs'

const root=mkdtempSync(join(tmpdir(),'ascend-clean-test-'))
const json=o=>JSON.parse(JSON.stringify(o))
function populate(dir){
 const s=openStore(dir,{fixtures:true}),run=(a,r)=>s.update(a,r),today=day()
 s.saveProfile('Fixture');s.saveInspiration(false)
 s.saveCustomization({changes:{collapsed:true,secondary:'#ded0af'},expected:{collapsed:false,secondary:'#e5c07b'}})
 const defaultChapter=s.snapshot().chapters[0]
 run('chapter-edit',{...defaultChapter,grade:12,theory:100,override:77,testStatus:'Scheduled',testDate:today})
 run('chapter-add',{...defaultChapter,name:'Experimental chapter',ncert:100})
 const c=s.snapshot().chapters.at(-1)
 run('session-save',{id:randomUUID(),title:'Keep linked session',subject:c.subject,chapterId:c.id,date:today,minutes:15})
 run('category-save',{id:'extra',name:'Experimental category'})
 run('exam-create',{id:'mock-exam',category:'extra',name:'Sample test',date:today,portion:[c.id],details:''})
 run('exam-result',{id:'mock-exam',result:{marks:{Physics:{obtained:1,maximum:2}},reflection:'Synthetic'}})
 run('backlog-create',{id:randomUUID(),chapterId:c.id,target:today,priority:'High',status:'Completed'})
 run('revision-create',{id:randomUUID(),chapterId:c.id,date:today,time:'',notes:'',sessionId:null})
 const h={id:randomUUID(),title:'Sample habit',frequency:'Weekly',weekdays:[],date:day(-7)}
 run('habit-add',h);run('habit-check',{id:h.id,date:today,completed:true})
 run('book-add',{id:randomUUID(),title:'Sample book',author:'Fixture',status:'Completed',notes:'Sample review',cover:'/9j/AAAA'})
 for(const kind of ['workout','schedule'])run('add',{kind,title:'Sample '+kind,date:today,subject:'General',minutes:0})
 run('fitness-save',{kind:'split',id:'1',title:'Sample split',groups:'Sample',exercises:'Fixture',rest:false,since:day(-14),startTime:'',endTime:''})
 run('fitness-save',{kind:'day',id:today,attendance:'Attended',water:100,bed:'22:00',wake:'06:00',summary:'Sample'})
 run('fitness-save',{kind:'run',id:today,status:'Completed',distance:2,duration:12,notes:'Sample'})
 run('fitness-save',{kind:'document',id:randomUUID(),name:'fixture.pdf',date:today,mime:'application/pdf',notes:'Fixture',data:Buffer.from('%PDF-1.4\n%%EOF').toString('base64')})
 return s
}
function reset(s,mode,selected=[]){
 const p=s.reset.preview(mode,selected)
 return s.reset.execute({mode,selected,signature:p.signature,confirm:'RESET'})
}
async function storeTests(){
 for(const mode of ['demo','records','factory']){
 const dir=join(root,mode),s=populate(dir)
 try{
 const old=json(s.snapshot()),profile=s.profile(),c=old.chapters.at(-1)
 const tagged=old.records.filter(r=>r.demo).map(r=>r.kind+'/'+r.id)
 const selected=mode==='demo'?[...tagged,'Chapter/'+c.id,'Exam category/extra','Fitness document/'+old.fitness.find(r=>r.kind==='document').id]:[]
 const p=s.reset.preview(mode,selected)
 assert.deepEqual(json(s.snapshot()),old)
 assert.throws(()=>s.reset.execute({mode,selected,signature:p.signature,confirm:'reset'}))
 s.saveProfile('Changed')
 assert.throws(()=>s.reset.execute({mode,selected,signature:p.signature,confirm:'RESET'}))
 s.saveProfile(profile.displayName)
 if(mode==='demo'){
 assert.equal(p.options.filter(o=>o.tagged).length,26)
 assert.equal(s.reset.preview(mode).effects.length,26)
 assert.equal(s.reset.preview(mode,tagged.slice(1)).effects.length,25)
 assert.ok(p.effects.some(e=>e.action==='Unlink deleted chapter'))
 assert.ok(p.effects.some(e=>e.group==='backlogs'))
 }
 const result=reset(s,mode,selected),after=s.snapshot()
 const restoreDir=join(root,'recover-'+mode);mkdirSync(restoreDir)
 copyFileSync(join(dir,'reset-backups',result.backup),join(restoreDir,'ascend.sqlite'))
 const recovered=openStore(restoreDir)
 try{assert.deepEqual(json(recovered.snapshot()),old);assert.deepEqual(recovered.profile(),profile)}finally{recovered.close()}
 if(mode==='demo'){
 assert.equal(after.records.filter(r=>r.demo).length,0);assert.equal(after.chapters.length,54)
 assert.equal(after.records.find(r=>r.title==='Keep linked session').chapterId,null)
 assert.equal(after.records.find(r=>r.kind==='book').notes,'Sample review')
 assert.equal(after.fitness.length,3);assert.equal(after.categories.length,3)
 assert.deepEqual(s.profile(),profile)
 }else{
 assert.ok(after.records.every(r=>r.kind==='habit'))
 assert.ok(after.chapters.every(r=>r.theory===0&&r.ncert===0&&r.override===null&&r.testDate===''))
 if(mode==='factory'){
 assert.equal(after.records.length,0);assert.equal(after.fitness.length,0);assert.equal(after.categories.length,3)
 assert.equal(after.chapters.length,54);assert.equal(s.profile().displayName,'');assert.equal(s.profile().customization.collapsed,false)
 }else{
 assert.equal(after.chapters.length,55);assert.equal(after.categories.length,4)
 assert.equal(after.records.length,1);assert.deepEqual(after.records[0].routine.checks,[])
 assert.equal(after.records[0].routine.periods[0].frequency,'Weekly')
 assert.equal(after.fitness.length,1);assert.equal(after.fitness[0].exercises,'Fixture')
 assert.deepEqual(s.profile().customization,profile.customization);assert.equal(s.profile().displayName,profile.displayName)
 }}
 for(const t of ['exams','revisions','backlogs'])assert.equal(after[t].length,0)
 }finally{s.close()}
 const again=openStore(dir,{fixtures:true});try{assert.equal(again.snapshot().records.filter(r=>r.demo).length,0)}finally{again.close()}
 }
 const dir=join(root,'failure'),s=populate(dir),old=json(s.snapshot())
 try{
 writeFileSync(join(dir,'reset-backups'),'block directory creation')
 assert.throws(()=>reset(s,'factory'));assert.deepEqual(json(s.snapshot()),old)
 rmSync(join(dir,'reset-backups'))
 const raw=new DatabaseSync(join(dir,'ascend.sqlite'))
 raw.exec("CREATE TRIGGER interrupt_test BEFORE DELETE ON chapters BEGIN SELECT RAISE(ABORT,'injected failure'); END");raw.close()
 assert.throws(()=>reset(s,'factory'),/injected failure/);assert.deepEqual(json(s.snapshot()),old)
 }finally{s.close()}
 console.log('PASS all modes, verified complete backup recovery, linked records, stale preview rejection, failed backup, atomic rollback and fixture suppression')
}
async function browserTest(){
 const server=serve(join(root,'browser'),0,{fixtures:true});await once(server,'listening')
 let browser
 try{
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage(),button=name=>page.getByRole('button',{name,exact:true})
 await page.goto('http://127.0.0.1:'+server.address().port);await button('Settings').click()
 await button('Choose experimental records').click()
 await page.getByText('Available entries (26)').click()
 const choices=page.locator('.resetList input[type=checkbox]')
 assert.equal(await choices.count(),26)
 await choices.first().uncheck()
 await button('Review selected records').click()
 await page.getByText('Reset preview · 25 changes').waitFor()
 await page.getByLabel('Reset option').selectOption('factory');await button('Preview reset').click()
 await page.getByLabel('Type RESET to confirm').waitFor()
 assert.equal(await button('Back up and reset').isEnabled(),false)
 await page.getByLabel('Type RESET to confirm').fill('RESET')
 await button('Back up and reset').click();await page.getByText(/Reset complete. Verified safety backup/).waitFor()
 await button('Dashboard').click();await page.getByText('No study sessions recorded in this period.').waitFor()
 await button('Analytics').click();await page.getByText(/No activity recorded yet/).waitFor()
 console.log('PASS Danger Zone preview, confirmation, receipt and dashboard/analytics empty states')
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
}
try{await storeTests();await browserTest()}finally{rmSync(root,{recursive:true,force:true})}
