export function confirmAction(message:string):Promise<boolean>{
 const origin=document.activeElement
 const dialog=document.createElement('dialog')
 dialog.className='actionConfirmation'
 dialog.setAttribute('aria-label','Confirm action')
 const heading=document.createElement('h2')
 heading.textContent='Confirm action'
 const text=document.createElement('p')
 text.textContent=message
 const form=document.createElement('form')
 form.method='dialog'
 for(const label of ['Cancel','Confirm']){
  const button=document.createElement('button')
  button.value=label
  button.textContent=label
  button.autofocus=label==='Cancel'
  form.append(button)
 }
 dialog.append(heading,text,form)
 document.body.append(dialog)
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>{
   dialog.remove()
   if(origin instanceof HTMLElement&&origin.isConnected)origin.focus()
   resolve(dialog.returnValue==='Confirm')
  },{once:true})
  dialog.showModal()
 })
}
