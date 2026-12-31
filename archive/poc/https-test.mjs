import assert from 'node:assert/strict'
import { createServer, get } from 'node:https'
import { once } from 'node:events'
import selfsigned from 'selfsigned'
import { chromium } from 'playwright-core'

// All credentials live in memory. Trust is scoped to individual Node requests.
const root = await selfsigned.generate([{name:'commonName', value:'ASCEND temporary test CA'}], {
  extensions: [
    {name:'basicConstraints', cA:true, pathLenConstraint:0},
    {name:'keyUsage', keyCertSign:true, cRLSign:true}
  ]
})
const host = '127.0.0.1'
const leaf = await selfsigned.generate([{name:'commonName', value:host}], {
  ca:{cert:root.cert, key:root.private},
  extensions:[
    {name:'basicConstraints', cA:false},
    {name:'extKeyUsage', serverAuth:true},
    {name:'subjectAltName', altNames:[{type:7,ip:host}]}
  ]
})
let hits = 0
const server = createServer({key:leaf.private, cert:leaf.cert, minVersion:'TLSv1.2'}, (req,res)=>{
  hits++
  res.writeHead(200, {'Cache-Control':'no-store'}).end('ASCEND synthetic check')
})
server.listen(0,host)
await once(server,'listening')
const port = server.address().port
function check(options) {
  return new Promise((resolve,reject)=>{
    get({host,port,agent:false,rejectUnauthorized:true,...options}, res=>{
      let body = ''
      res.on('data', part=>body+=part)
      res.on('end', ()=>resolve(body))
      res.on('error',reject)
    }).on('error',reject)
  })
}
let browser
try {
  assert.equal(await check({ca:root.cert}), 'ASCEND synthetic check')
  console.log('PASS signed certificate and matching IP with request-scoped CA')
  await assert.rejects(check({}), err=>['UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY'].includes(err.code))
  await assert.rejects(check({ca:root.cert,servername:'wrong.invalid'}),{code:'ERR_TLS_CERT_ALTNAME_INVALID'})
  console.log('PASS unknown issuer and wrong hostname rejected')
  browser = await chromium.launch({channel:'msedge',headless:true})
  const page = await browser.newPage()
  await assert.rejects(page.goto('https://'+host+':'+port), /ERR_CERT_AUTHORITY_INVALID/)
  assert.equal(hits,1)
  console.log('PASS Edge rejected untrusted certificate before HTTP')
} finally {
  await browser?.close()
  server.close()
}
