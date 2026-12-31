import {confirmAction} from './confirm-action'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,BookOpen,ChevronRight,Feather,Plus,Search,Sparkles,Upload} from 'lucide-react'
import './reading.css'

const shelves=['Currently Reading','Wishlist','Completed'] as const
type Shelf=typeof shelves[number]
export type Book={id:string,title:string,done:number,status?:Shelf,author?:string,notes?:string,hasCover?:number,scheduled?:number}
export const readingStatus=(book:Book):Shelf=>book.status??(book.done?'Completed':'Currently Reading')
type Draft={id:string,title:string,status:Shelf,author:string,notes:string,cover?:string}
async function prepareCover(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Choose a JPG, PNG or WebP under 12 MB.')
 const image=await createImageBitmap(file)
 try{
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,360/image.width,540/image.height)
 canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Cover processing unavailable.')
 ctx.fillStyle='#201e29';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
 for(const quality of [.85,.65,.45]){
 const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(data.length<=150000)return data
 }
 throw Error('Try a smaller image.')
 }finally{image.close()}
}
function Cover({book,version}:{book:Book,version:number}){
 if(book.hasCover)return <div className="libCover"><img loading="lazy" src={'/api/book-cover/'+book.id+'?v='+version} alt=""/></div>
 const hue=['#48345b','#373d59','#4f4241','#334c4d'][Array.from(book.id).reduce((n,c)=>n+c.charCodeAt(0),0)%4]
 return <div aria-hidden="true" className="libCover libGenerated" style={{'--cloth':hue} as CSSProperties}><span>✦</span><strong>{book.title}</strong><i/><small>{book.author}</small></div>
}
type Props={books:Book[],focusId:string,version:number,save:(action:string,payload:unknown)=>Promise<unknown>}
export function ReadingLibrary({books,focusId,version,save}:Props){
 const [shelf,select]=useState<Shelf>('Currently Reading'),[query,search]=useState('')
 const [selected,view]=useState(focusId),[draft,edit]=useState<Draft|null>(null)
 const [error,fail]=useState(''),[busy,lock]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const current=books.find(b=>b.id===selected)
 const shown=books.filter(b=>(query.trim()||readingStatus(b)===shelf)&&[b.title,b.author].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase())))
 useEffect(()=>{if(draft&&!dialog.current?.open)dialog.current?.showModal()},[draft])
 function editor(book?:Book){
 fail('');edit(book?{id:book.id,title:book.title,author:book.author||'',notes:book.notes||'',status:readingStatus(book)}:{id:crypto.randomUUID(),title:'',author:'',notes:'',status:shelf})
 }
 async function submit(){
 if(!draft||busy)return
 lock(true)
 const editing=books.some(b=>b.id===draft.id)
 try{if(await save(editing?'book-edit':'book-add',draft)){select(draft.status);view(draft.id);edit(null)}else fail('Could not save this book. Your edits are still here.')}
 finally{lock(false)}
 }
 return <section className="readingRoom">
 {current?<article className="libDetails"><button className="libBack" onClick={()=>{select(readingStatus(current));view('')}}><ArrowLeft size={16}/> Back to shelf</button>
 <div className="libSpread"><Cover book={current} version={version}/><div className="libText"><small>{readingStatus(current)}</small><h2 id={'record-'+current.id}>{current.title}</h2>{current.author&&<p className="libBy">{current.author}</p>}
 <h3><Feather size={16}/> Personal note</h3><p className="libNote">{current.notes||'No note yet.'}</p><div className="libActions"><button className="ctGold" onClick={()=>editor(current)}>Edit book</button><button disabled={busy} onClick={async()=>{if(!await confirmAction('Delete this book and its personal note?'))return;lock(true);try{if(await save('delete',current)){select(readingStatus(current));view('')}}finally{lock(false)}}}>Delete book</button></div></div></div></article>:
 <><div className="libBar"><nav aria-label="Bookshelves">{shelves.map(s=><button key={s} aria-pressed={s===shelf} onClick={()=>{select(s);search('')}}>{s}</button>)}</nav><button className="ctGold" onClick={()=>editor()}><Plus size={16}/> Add book</button></div>
 <div className="libHeading"><h2>{query.trim()?'Search results':shelf}</h2><label className="libSearch"><Search size={16}/><input type="search" aria-label="Search books by title or author" placeholder="Search title or author" value={query} onChange={e=>search(e.target.value)}/></label></div>
 {shown.length?<div className="libGrid">{shown.map(b=><button key={b.id} className="libCard" onClick={()=>view(b.id)} aria-label={'Open '+b.title}><Cover book={b} version={version}/><div><strong>{b.title}</strong><ChevronRight size={15}/></div>{b.author&&<small>{b.author}</small>}{query.trim()&&<small>{readingStatus(b)}</small>}</button>)}</div>:<div className="libEmpty"><BookOpen/><h3>{query?'No matching books':'This shelf is empty'}</h3><p>{query?'Try another title or author.':'Add a book to '+shelf.toLowerCase()+'.'}</p></div>}</>}
 {draft&&<dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault();else edit(null)}} aria-label="Book editor"><form onSubmit={e=>{e.preventDefault();submit()}}><h2><Sparkles size={19}/>{books.some(b=>b.id===draft.id)?'Edit book':'Add book'}</h2>
 <label>Book title<input autoFocus required maxLength={100} value={draft.title} onChange={e=>edit({...draft,title:e.target.value})}/></label>
 <label>Author (optional)<input maxLength={160} value={draft.author} onChange={e=>edit({...draft,author:e.target.value})}/></label>
 <label>Reading status<select value={draft.status} onChange={e=>edit({...draft,status:e.target.value as Shelf})}>{shelves.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Personal note or review<textarea rows={4} maxLength={3000} value={draft.notes} onChange={e=>edit({...draft,notes:e.target.value})}/></label>
 <label className="libUpload"><Upload size={16}/> Cover image (optional)<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;lock(true);fail('');try{const cover=await prepareCover(file);edit(d=>d?{...d,cover}:null)}catch(err){fail(err instanceof Error?err.message:'Could not read image.')}finally{lock(false)}}}/></label>
 {draft.cover&&<small role="status">Cover ready to save.</small>}
 {(draft.cover||(draft.cover===undefined&&current?.hasCover))&&<button type="button" disabled={busy} onClick={()=>edit({...draft,cover:''})}>Remove cover</button>}
 {error&&<p role="alert">{error}</p>}<div className="libActions"><button disabled={busy} type="button" onClick={()=>edit(null)}>Cancel</button><button disabled={busy||!draft.title.trim()} className="ctGold">Save book</button></div></form></dialog>}
 </section>
}
