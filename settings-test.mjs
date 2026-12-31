import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync,renameSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openStore} from './store.mjs'
import {defaultSettings} from './settings.mjs'

const dir=mkdtempSync(join(tmpdir(),'ascend-settings-'))
process.env.ASCEND_BACKUP_DIR=join(dir,'private-backups')
let store=openStore(dir,{fixtures:true})
try{
 const config={...defaultSettings,dateFormat:'DD/MM/YYYY',weekStart:'Sunday',timeFormat:'12-hour',automatic:true,tasks:false}
 store.manager.save(config)
 store.saveProfile('Fixture')
 store.saveInspiration(false)
 store.close();store=openStore(dir)
 assert.deepEqual(store.profile().general,config)
 store.manager.auto();store.manager.auto()
 const folder=store.manager.info().folder
 assert.equal(readdirSync(folder).length,1)
 const archive=JSON.parse(readFileSync(store.manager.backup(),'utf8'))
 assert.deepEqual(archive.payload.workspace,JSON.parse(JSON.stringify(store.snapshot())))
 store.saveProfile('Current')
 const id=store.snapshot().records[0].id
 store.update('delete',{id})
 const before=store.manager.pack().payload
 const restore={file:archive,action:'restore'}
 const invalid=structuredClone(archive);invalid.payload.preferences.displayName='Broken'
 for(const file of [invalid,{...archive,version:42},{...archive.payload.workspace,records:[{}]}]){
  assert.throws(()=>store.transfer({...restore,file},false))
  assert.deepEqual(store.manager.pack().payload,before)
 }
 const plan=store.transfer(restore,false)
 assert.equal(plan.counts.records,archive.payload.workspace.records.length)
 assert.deepEqual(store.manager.pack().payload,before)
 assert.throws(()=>store.transfer({...restore,...plan,confirmation:'NO'},true))
 store.saveProfile('Changed')
 assert.throws(()=>store.transfer({...restore,...plan,confirmation:'RESTORE'},true))
 store.saveProfile('Current')
 renameSync(folder,folder+'.saved');writeFileSync(folder,'synthetic obstacle')
 assert.throws(()=>store.transfer({...restore,...plan,confirmation:'RESTORE'},true))
 assert.deepEqual(store.manager.pack().payload,before)
 rmSync(folder);renameSync(folder+'.saved',folder)
 store.transfer({...restore,...plan,confirmation:'RESTORE'},true)
 assert.deepEqual(JSON.parse(JSON.stringify(store.manager.pack().payload)),archive.payload)
 const safety=JSON.parse(readFileSync(join(folder,readdirSync(folder).find(f=>f.startsWith('safety-'))),'utf8'))
 assert.deepEqual(safety.payload,JSON.parse(JSON.stringify(before)))
 store.saveProfile('Keep')
 const merge={file:archive,action:'import'}
 store.transfer({...merge,...store.transfer(merge,false),confirmation:'IMPORT'},true)
 assert.equal(store.profile().displayName,'Keep')
 const conflict=structuredClone(archive.payload.workspace)
 conflict.records[0].title='Different'
 assert.throws(()=>store.transfer({file:conflict,action:'import'},false))
 console.log('PASS preferences after reopen, automatic backup interval, complete export, corruption, version checks, preview rollback, stale confirmation, failed safety write, restoration, safety contents and merge conflicts')
}finally{store.close();rmSync(dir,{recursive:true,force:true})}
