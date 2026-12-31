import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'

export async function verifyProduction(origin){
 const dist=fileURLToPath(new URL('./dist/current/',import.meta.url))
 for(const name of ['index.html',...readdirSync(join(dist,'assets')).map(f=>'assets/'+f)]){
  const response=await fetch(origin+'/'+(name==='index.html'?'':name),{redirect:'error',signal:AbortSignal.timeout(5000)})
  assert.equal(response.status,200,'Unavailable production asset: '+name)
  assert(Buffer.from(await response.arrayBuffer()).equals(readFileSync(join(dist,name))),'Running asset differs from build: '+name)
 }
 for(const [path,field] of [['profile','general'],['settings-info','database']]){
  const response=await fetch(origin+'/api/'+path,{redirect:'error',signal:AbortSignal.timeout(5000)})
  assert.equal(response.status,200,'Unavailable API: '+path)
  assert(Object.hasOwn(await response.json(),field),'Incompatible API: '+path)
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2)
 if(args.length&&!(args.length===1&&args[0]==='--rehearsal'))throw Error('Use --rehearsal to verify the isolated rehearsal server.')
 await verifyProduction('http://127.0.0.1:'+(args.length?14310:4310))
 console.log('Production assets match the build. Local profile and Settings APIs responded.')
}
