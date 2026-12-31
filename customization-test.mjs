import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'
import {openStore} from './store.mjs'
import {defaults,preferences,readable} from './module-registry.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-studio-'))
const old=openStore(dir,{fixtures:true})
old.saveProfile('Fixture');old.saveInspiration(false);old.close()
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser,savedProfile
try{
 const get=async key=>(await fetch(origin+'/api/'+key)).json()
 const snapshot=await get('state')
 assert.deepEqual((await get('profile')).customization,defaults())
 assert.equal(preferences({order:['retired','tasks']}).order[0],'tasks')
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage({viewport:{width:1366,height:860}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const nav=s=>page.locator('aside').getByRole('button',{name:s,exact:true})
 const tab=s=>page.locator('.cs nav').getByRole('button',{name:s,exact:true})
 const action=s=>page.locator('.cs').getByRole('button',{name:s,exact:true})
 const sw=s=>page.getByRole('switch',{name:s,exact:true})
 async function saved(fn,endpoint='customization'){
   await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/'+endpoint&&r.status()===200),fn()])
   await page.locator('.cs>fieldset:disabled').waitFor({state:'hidden'})
 }
 await page.goto(origin)
 await page.locator('.hero h2').getByText('Fixture').waitFor()
 await nav('Customization').click();await tab('Navigation').click()
 await saved(()=>page.getByLabel('Default landing page').selectOption('tasks'))
 const taskRow=page.locator('[data-item=tasks]')
 await taskRow.getByRole('textbox').fill('Action list')
 await saved(()=>taskRow.getByRole('button',{name:'Save name'}).click())
 await saved(()=>action('Move Action list up').click())
 await saved(()=>sw('Collapsed sidebar').click())
 await page.reload();await page.getByRole('heading',{name:'Action list',exact:true}).waitFor()
 assert.equal(await page.locator('.workspace').getAttribute('data-collapsed'),'true')
 assert.ok(await page.locator('.rhPanel article').count()>0)
 await nav('Customization').click();await saved(()=>sw('Enable Tasks').click())
 assert.equal(await nav('Action list').count(),0)
 await page.reload();await page.locator('.hub').waitFor()
 assert.equal(await page.locator('.hub > section').count(),5)
 await nav('Customization').click();await saved(()=>sw('Enable Tasks').click())
 await tab('Dashboard').click()
 const rows=page.locator('.csList li')
 await saved(()=>rows.filter({hasText:'Reading Library'}).dragTo(rows.first()))
 await saved(()=>sw('Show Daily habits').click())
 await page.getByLabel('Greeting',{exact:true}).fill('Welcome back')
 await page.getByLabel('Display name',{exact:true}).fill('Example')
 await saved(()=>action('Save greeting').click())
 await saved(()=>sw('Hourly motivational quotes').click(),'inspiration')
 await nav('Dashboard').click()
 assert.equal(await page.locator('.hero h2').innerText(),'Welcome back, Example.')
 await page.locator('.hourlyQuote').waitFor()
 assert.equal(await page.locator('.hub h2').first().innerText(),'Reading Library')
 assert.equal(await page.locator('.hub > section').count(),5)
 assert.equal(await page.getByRole('checkbox').count(),0)
 await nav('Customization').click();await tab('Dashboard').click();await saved(()=>action('Restore default layout').click())
 await tab('Appearance').click()
 const color=page.getByLabel('Primary accent')
 await color.fill('#090909')
 await page.getByLabel('Layout density').selectOption('compact')
 await sw('Decorative animations').click();await sw('Mountain banner artwork').click()
 assert.equal(await page.locator('.csPreview .art').count(),0)
 await saved(()=>action('Apply appearance').click())
 await nav('Dashboard').click();assert.equal(await page.locator('.hero .art').count(),0)
 assert.equal(await page.locator('.hub > section').count(),6)
 assert.equal(await page.locator('.workspace').getAttribute('data-density'),'compact')
 assert.notEqual(readable('#090909'),'#090909')
 await nav('Customization').click();await tab('Appearance').click();await saved(()=>action('Restore original appearance').click())
 await nav('Dashboard').click();await page.locator('.hero .art').waitFor()
 assert.equal(await page.locator('.workspace').getAttribute('data-primary'),'false')
 for(const changes of [{hidden:['home']},{hidden:['studio']},{hidden:['settings']},{primary:'invalid'}]){
 const key=Object.keys(changes)[0],expected={[key]:(await get('profile')).customization[key]}
 assert.equal((await fetch(origin+'/api/customization',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({changes,expected})})).status,400)
 }
 savedProfile=await get('profile')
 assert.deepEqual(await get('state'),snapshot)
 assert.deepEqual(errors,[])
 console.log('PASS studio visibility, protected routes, landing fallback, renamed navigation, drag/drop, read-only home, appearance, restore, unchanged record archive')
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve))
 try{if(savedProfile){const reopened=openStore(dir);try{assert.deepEqual(reopened.profile(),savedProfile);console.log('PASS SQLite preference persistence after restart')}finally{reopened.close()}}}finally{rmSync(dir,{recursive:true,force:true})}
}
