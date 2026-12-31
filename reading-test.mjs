import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './server.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-reading-'))
const server=serve(dir,0)
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
 const state=async()=> (await fetch(origin+'/api/state')).json()
 const post=(action,row)=>fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(row)})
 browser=await chromium.launch({channel:'msedge',headless:true})
 const page=await browser.newPage()
 const btn=name=>page.getByRole('button',{name,exact:true})
 await page.goto(origin)
 await btn('Reading Library').click()
 await btn('Wishlist').click()
 await btn('Add book').click()
 await page.getByLabel('Book title').fill('A Synthetic Atlas')
 await page.getByLabel('Author (optional)').fill('Fixture Author')
 await page.getByLabel('Personal note or review').fill('Wishlist note')
 await btn('Save book').click()
 await page.locator('.libDetails .libGenerated').waitFor()
 await btn('Edit book').click()
 await page.getByLabel('Reading status').selectOption('Currently Reading')
 const data=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/png').split(',')[1])
 await page.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')})
 await page.getByText('Cover ready to save.').waitFor()
 await btn('Save book').click()
 await page.locator('.libDetails img').evaluate(img=>img.decode())
 await page.getByText('Wishlist note',{exact:true}).waitFor()
 await btn('Dashboard').click()
 await page.locator('.hubCard').getByText('A Synthetic Atlas',{exact:false}).waitFor()
 await btn('Reading Library').click()
 await btn('Wishlist').click()
 await page.getByRole('searchbox').fill('fixture author')
 await btn('Open A Synthetic Atlas').click()
 await btn('Edit book').click()
 await page.getByLabel('Book title').fill('Revised Atlas')
 await page.getByLabel('Reading status').selectOption('Completed')
 await page.getByLabel('Personal note or review').fill('Completed note')
 await btn('Save book').click()
 await page.locator('.libDetails').getByText('Completed note').waitFor()
 await btn('Dashboard').click()
 await page.getByText('No books currently being read.').waitFor()
 const archive=await state(),book=archive.records.find(r=>r.kind==='book')
 assert.equal(book.status,'Completed')
 assert.ok(book.cover.startsWith('/9j/'))
 await btn('Reading Library').click()
 await btn('Completed').click()
 await btn('Open Revised Atlas').click()
 void page.getByRole('dialog',{name:'Confirm action'}).getByRole('button',{name:'Confirm',exact:true}).click()
 await btn('Delete book').click()
 await page.getByText('This shelf is empty').waitFor()
 assert.equal((await state()).records.length,0)
 assert.equal((await fetch(origin+'/api/book-cover/'+book.id)).status,404)
 assert.equal((await post('restore',{...archive,confirm:'RESTORE'})).status,200)
 assert.deepEqual(await state(),archive)
 console.log('PASS book lifecycle, shelves, search, note retention, covers, dashboard and backup round-trip')
}finally{
 await browser?.close()
 await new Promise(resolve=>server.close(resolve))
 rmSync(dir,{recursive:true,force:true})
}
