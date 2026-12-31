const shelves=['Currently Reading','Wishlist','Completed']
function details(book){
 const author=book.author??'',status=book.status??(book.done?'Completed':'Currently Reading'),cover=book.cover??'',scheduled=book.scheduled??1
 if(typeof author!=='string'||author.length>160||!shelves.includes(status)||![0,1].includes(scheduled))throw Error('Invalid book')
 if(typeof cover!=='string'||cover.length>150000||(cover&&(!/^[A-Za-z0-9+/]+={0,2}$/.test(cover)||!cover.startsWith('/9j/'))))throw Error('Invalid cover')
 const history=book.shelfHistory??[]
 if(!Array.isArray(history)||history.some(h=>!h||!shelves.includes(h.status)||!/^\d{4}-\d\d-\d\d$/.test(h.date)||new Date(h.date).toISOString().slice(0,10)!==h.date))throw Error('Invalid shelf history')
 return [author,status,cover,scheduled,JSON.stringify(history.map(h=>({date:h.date,status:h.status})))]
}
export function bookRepository(db){
 db.exec(`CREATE TABLE IF NOT EXISTS book_details(
 id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
 author TEXT NOT NULL,status TEXT NOT NULL,cover TEXT NOT NULL,scheduled INTEGER NOT NULL) STRICT`)
 if(!db.prepare('PRAGMA table_info(book_details)').all().some(c=>c.name==='history'))db.exec("ALTER TABLE book_details ADD COLUMN history TEXT NOT NULL DEFAULT '[]'")
 const get=db.prepare('SELECT * FROM book_details WHERE id=?')
 const write=db.prepare('INSERT INTO book_details VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET author=excluded.author,status=excluded.status,cover=excluded.cover,scheduled=excluded.scheduled,history=excluded.history')
 return {
  cover:id=>get.get(id)?.cover,
  list(archive){
   return db.prepare('SELECT id,author,status,scheduled,history,'+(archive?'cover':'length(cover)>0 AS hasCover')+' FROM book_details').all().map(({history,...r})=>({...r,shelfHistory:JSON.parse(history)}))
  },
  merge(book,existing){
   const values=details(book)
   if(existing&&JSON.stringify(details({...existing,...get.get(book.id),shelfHistory:JSON.parse(get.get(book.id)?.history??'[]')}))!==JSON.stringify(values))throw Error('Conflicting book')
   if(book.status!==undefined||get.get(book.id))write.run(book.id,...values)
  },
  save(book,creating,date){
   const old=db.prepare("SELECT * FROM records WHERE id=? AND kind='book'").get(book.id)
   if(creating===!!old||typeof book.title!=='string'||!book.title.trim()||book.title.length>100||typeof book.notes!=='string'||book.notes.length>3000)throw Error('Invalid book')
   const extra=get.get(book.id)
   const history=JSON.parse(extra?.history??'[]')
   const prior=extra?.status??(old?.done?'Completed':'Currently Reading')
   if(creating||prior!==book.status)history.push({date,status:book.status})
   const values=details({...book,shelfHistory:history,cover:book.cover??extra?.cover??'',scheduled:creating?0:extra?.scheduled??1})
   const done=Number(values[1]==='Completed')
   if(creating){
    if(!/^[0-9a-f-]{36}$/.test(book.id))throw Error('Invalid ID')
    db.prepare("INSERT INTO records(id,kind,title,subject,minutes,date,done,notes) VALUES(?,'book',?,'General',0,?,?,?)").run(book.id,book.title.trim(),date,done,book.notes)
   }else db.prepare('UPDATE records SET title=?,notes=?,done=? WHERE id=?').run(book.title.trim(),book.notes,done,book.id)
   write.run(book.id,...values)
  }
 }
}
