import {createServer} from 'node:http'
import {existsSync,readFileSync,readdirSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {openStore} from './store.mjs'

export function serve(dir,port=4310,options={}){
  const dist=fileURLToPath(new URL('./dist/current/',import.meta.url))
  const files=new Map([['/',join(dist,'index.html')]])
  for(const file of readdirSync(join(dist,'assets'))) files.set('/assets/'+file,join(dist,'assets',file))
  const bundle=new Map([...files].map(([url,path])=>[url,readFileSync(path)]))
  for(const [,asset] of bundle.get('/').toString().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)){
    if(!bundle.has(asset))throw Error('Incomplete production build. Rebuild ASCEND before starting.')
  }
  let store,timer
  const server=createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port
    const end=(code,body='',type='text/plain')=>res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"}).end(body)
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host) || req.headers['sec-fetch-site']==='cross-site') return end(403)
    try{
      if(req.method==='GET'&&req.url==='/api/desktop'&&options.desktopInstance)
        return end(200,JSON.stringify({app:'ASCEND',instance:options.desktopInstance,workspace:dir,pid:process.pid}),'application/json')
      const scanRoute=/^\/api\/fitness-file\/([a-f0-9-]{36})$/.exec(req.url)
      if(req.method==='GET'&&scanRoute){
        const file=store.fitnessFile(scanRoute[1])
        if(!file)return end(404)
        res.setHeader('Content-Disposition','attachment')
        return end(200,Buffer.from(file.file),JSON.parse(file.meta).mime)
      }
      const coverRoute=/^\/api\/book-cover\/([a-f0-9-]{36})(?:\?v=\d+)?$/.exec(req.url)
      if(req.method==='GET'&&coverRoute){
        const cover=store.cover(coverRoute[1])
        return cover?end(200,Buffer.from(cover,'base64'),'image/jpeg'):end(404)
      }
      if(req.method==='GET' && files.has(req.url)){
        const path=files.get(req.url)
        return end(200,bundle.get(req.url),{'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'}[extname(path)])
      }
      if(req.method==='GET' && req.url==='/api/settings-info')return end(200,JSON.stringify({...store.manager.info(),changelog:readFileSync(new URL('./CHANGELOG.md',import.meta.url),'utf8'),repository:/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(process.env.ASCEND_REPOSITORY_URL||'')?process.env.ASCEND_REPOSITORY_URL:null}),'application/json')
      if(req.method==='GET' && req.url==='/api/export-workspace'){
        try{return end(200,store.manager.portable(),'application/json')}
        catch(e){if(e instanceof RangeError)return end(413,e.message);throw e}
      }
      if(req.method==='GET' && req.url==='/api/profile') return end(200,JSON.stringify(store.profile()),'application/json')
      if(req.method==='POST' && /^\/api\/(task-add|task-edit|task-complete|habit-add|habit-edit|habit-check|habit-archive|fitness-save|fitness-delete|book-add|book-edit|schedule-edit|revision-create|revision-edit|revision-delete|revision-complete|backlog-create|backlog-edit|backlog-delete|exam-create|exam-edit|exam-result|category-save|category-delete|session-save|session-edit|chapter-add|chapter-edit|chapter-delete|add|delete|toggle|import|restore|profile|inspiration|customization|settings-save|backup-now|transfer-preview|transfer-apply|reset-preview|clean-start)$/.test(req.url)){
        if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json') return end(403)
        const chunks=[]
        let size=0
        for await(const chunk of req){
          if((size+=chunk.length)>(['/api/import','/api/restore','/api/transfer-preview','/api/transfer-apply'].includes(req.url)?256:16)*1024*1024) return end(413)
          chunks.push(chunk)
        }
        const body=JSON.parse(Buffer.concat(chunks).toString())
        if(req.url==='/api/settings-save'){store.manager.save(body);return end(200,JSON.stringify(store.profile()),'application/json')}
        if(req.url==='/api/backup-now'){store.manager.backup();return end(200,JSON.stringify(store.manager.info()),'application/json')}
        if(req.url.startsWith('/api/transfer-'))return end(200,JSON.stringify(store.transfer(body,req.url.endsWith('apply'))),'application/json')
        if(req.url==='/api/reset-preview')return end(200,JSON.stringify(store.reset.preview(body.mode,body.selected)),'application/json')
        if(req.url==='/api/clean-start'){
          try{return end(200,JSON.stringify(store.reset.execute(body)),'application/json')}
          catch{return end(409,'Reset stopped. Refresh the preview and check local backup space.')}
        }
        if(req.url==='/api/inspiration'){
          store.saveInspiration(body.enabled)
          return end(200,JSON.stringify(store.profile()),'application/json')
        }
        if(req.url==='/api/customization'){
          store.saveCustomization(body)
          return end(200,JSON.stringify(store.profile()),'application/json')
        }
        if(req.url==='/api/profile'){
          store.saveProfile(body.displayName)
          return end(200,JSON.stringify(store.profile()),'application/json')
        }
        store.update(req.url.slice(5),body)
      } else if(req.method!=='GET'||!['/api/state','/api/workspace'].includes(req.url)) return end(404)
      end(200,JSON.stringify(store.snapshot(req.url==='/api/state')),'application/json')
    }catch{end(400,'Could not save. Check the values or conflicting IDs.')}
  })
  // Claim loopback before touching SQLite. Concurrent launches can only initialize one store.
  server.once('listening',()=>{
    try{
      store=openStore(dir,options)
      store.manager.auto()
      timer=setInterval(store.manager.auto,60000);timer.unref()
    }catch(error){server.close();server.emit('error',error)}
  })
  server.on('close',()=>{clearInterval(timer);store?.close()})
  return server.listen(port,'127.0.0.1')
}
export function startProduction(dir,port){
  const instance=randomUUID(),stopFile=join(dir,'.stop-'+instance)
  const server=serve(dir,port,{desktopInstance:instance})
  let poll
  server.once('listening',()=>{
    if(!server.listening)return
    poll=setInterval(()=>{
      if(existsSync(stopFile)){
        clearInterval(poll)
        server.close()
      }
    },500)
    poll.unref()
  })
  server.once('close',()=>{
    clearInterval(poll)
    if(existsSync(stopFile))unlinkSync(stopFile)
  })
  return server
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  startProduction(join(process.env.LOCALAPPDATA,'ASCEND'),4310).on('listening',()=>console.log('ASCEND running at http://127.0.0.1:4310'))
}




