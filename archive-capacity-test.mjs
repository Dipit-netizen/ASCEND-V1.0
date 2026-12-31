import assert from 'node:assert/strict'
import {archiveLimit,encodeArchive} from './settings.mjs'

// Share the synthetic scan in memory; the serializer must still count each copy.
const scan=Buffer.alloc(8*1024*1024)
scan.write('%PDF-1.4\nSynthetic archive-size fixture\n')
const document={kind:'document',name:'sample.pdf',mime:'application/pdf',notes:'',data:scan.toString('base64')}
const fitness=Array.from({length:23},(_,i)=>({...document,id:String(i)}))
const archive={version:10,records:[],fitness}
const last={...document,id:'last',data:''}
fitness.push(last)
const envelopeBytes=Buffer.byteLength(JSON.stringify({...archive,fitness:[]}))+
 fitness.reduce((n,row)=>n+Buffer.byteLength(JSON.stringify({...row,data:''}))+row.data.length,0)+fitness.length-1
const remaining=archiveLimit-envelopeBytes
assert(remaining>0&&remaining<document.data.length)
last.data=document.data.slice(0,remaining-remaining%4)
last.notes='x'.repeat(remaining%4)
assert.equal(Buffer.byteLength(encodeArchive(archive)),archiveLimit)
last.notes+='x'
assert.throws(()=>encodeArchive(archive),RangeError)
console.log('PASS synthetic attachment serialization at exactly 255 MiB and refusal one byte above')
