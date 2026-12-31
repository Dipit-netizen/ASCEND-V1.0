import { chromium } from 'playwright-core'
import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const files = new Map([['/', 'index.html'], ['/client.js', 'client.js'], ['/sw.js', 'sw.js'],
  ['/dexie.js', 'node_modules/dexie/dist/dexie.min.js']])
const db = new DatabaseSync(':memory:')
db.exec('CREATE TABLE events(id TEXT PRIMARY KEY, body TEXT NOT NULL)')
const insert = db.prepare('INSERT OR IGNORE INTO events VALUES (?,?)')
const all = db.prepare('SELECT body FROM events')
const token = randomBytes(32).toString('hex')
let posts = 0
let interrupt = false
let origin
// Loopback only. LAN builds require trusted HTTPS.
const server = createServer(async (req,res) => {
  if (req.method === 'GET' && files.has(req.url)) {
    res.setHeader('Content-Type',req.url === '/' ? 'text/html' : 'text/javascript')
    return res.end(readFileSync(new URL(files.get(req.url),import.meta.url)))
  }
  if (req.method !== 'POST' || req.url !== '/sync') return res.writeHead(404).end()
  posts++
  if (req.headers.origin !== origin || req.headers.authorization !== 'Bearer '+token)
    return res.writeHead(403).end()
  const parts = []
  for await (const part of req) parts.push(part)
  const rows = JSON.parse(Buffer.concat(parts).toString())
  db.exec('BEGIN')
  for (const row of rows) insert.run(row.id,JSON.stringify(row))
  db.exec('COMMIT')
  if (interrupt) return res.destroy()
  res.writeHead(200,{'Cache-Control':'no-store'}).end(JSON.stringify(all.all().map(r=>JSON.parse(r.body))))
})
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
origin = 'http://127.0.0.1:'+server.address().port
let browser
try {
  browser = await chromium.launch({channel:'msedge',headless:true})
  console.log('Edge',browser.version())
  async function device() {
    const page = await browser.newPage()
    page.on('pageerror', error => console.error(error.message))
    await page.goto(origin)
    await page.getByText('Ready',{exact:true}).waitFor()
    await page.evaluate(key => {sessionStorage.token=key},token)
    await page.context().setOffline(true)
    await page.reload()
    await page.getByText('Ready',{exact:true}).waitFor()
    assert(await page.evaluate(()=> isSecureContext && !!navigator.serviceWorker.controller))
    return page
  }
  const [a,b] = await Promise.all([device(),device()])
  console.log('Persistent storage granted in temporary profile:', await a.evaluate(async () => {
    if (!navigator.storage?.persist) return 'unsupported'
    await navigator.storage.persist()
    return navigator.storage.persisted()
  }))
  const edit = (page,id,value) => page.evaluate(([id,value])=>edit(id,value),[id,value])
  const values = page => page.evaluate(async()=> (await heads()).map(row=>row.value).sort())
  async function sync(page, expected='Relay updated') {
    await page.getByRole('button').click()
    await page.waitForFunction(text=>document.querySelector('p').textContent===text,expected)
  }
  await edit(a,'a','A')
  await edit(b,'b','B')
  await a.reload()
  await a.getByText('Ready',{exact:true}).waitFor()
  assert.deepEqual(await values(a),['A'])
  assert.deepEqual(await values(b),['B'])
  await sync(a,'Retry manually')
  for (const page of [a,b]) await page.context().setOffline(false)
  await a.waitForTimeout(500)
  assert.equal(posts,0)
  console.log('PASS offline shell, isolated edits, reload, offline failure, no reconnect POST')
  await b.evaluate(()=>{sessionStorage.token='wrong'})
  await sync(b,'Retry manually')
  assert.equal(all.all().length,0)
  await b.evaluate(key=>{sessionStorage.token=key},token)
  await sync(a)
  assert.deepEqual(await values(b),['B'])
  await sync(b)
  await sync(a)
  for (const page of [a,b]) assert.deepEqual(await values(page),['A','B'])
  console.log('PASS unauthorized rejection and manual A-B-A convergence')
  await edit(a,'a','left')
  await edit(b,'a','right')
  await edit(a,'b',null)
  await edit(b,'b','changed')
  interrupt=true
  await sync(a,'Retry manually')
  interrupt=false
  await sync(a)
  await sync(b)
  await sync(a)
  assert.equal(all.all().length,6)
  assert.deepEqual(await values(a),['changed','left',null,'right'])
  assert.deepEqual(await values(b),await values(a))
  await edit(a,'a','merged')
  await edit(a,'b',null)
  await sync(a)
  await sync(b)
  await sync(b)
  assert.deepEqual(await values(b),['merged',null])
  assert.equal(all.all().length,8)
  console.log('PASS interrupted response, retry, edit/edit and delete/edit conflicts, resolution and replay')
} finally {
  await browser?.close()
  server.close()
  db.close()
}
