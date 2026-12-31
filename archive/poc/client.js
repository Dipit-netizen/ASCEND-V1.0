// Disposable experiment. The harness provides synthetic edits and a session secret.
const db = new Dexie('experiment')
db.version(1).stores({ changes: 'id, record' })
const button = document.querySelector('button')
const message = document.querySelector('p')

async function heads() {
  const changes = await db.changes.toArray()
  const replaced = new Set(changes.flatMap(change => change.parents))
  return changes.filter(change => !replaced.has(change.id))
}

async function render() {
  const rows = await heads()
  document.querySelector('pre').textContent = rows.map(row => {
    const conflict = rows.some(other => other.record === row.record && other.id !== row.id)
    return (conflict ? 'Conflict · ' : '') + (row.value ?? '[deleted]')
  }).join('\n')
}

async function edit(record, value) {
  await db.transaction('rw', db.changes, async () => {
    const parents = (await heads()).filter(row => row.record === record).map(row => row.id)
    await db.changes.add({id: crypto.randomUUID(), record, parents, value})
  })
  await render()
}

button.onclick = async () => {
  button.disabled = true
  message.textContent = 'Sending'
  try {
    const response = await fetch('/sync', {
      method: 'POST', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + sessionStorage.token },
      body: JSON.stringify(await db.changes.toArray())
    })
    if (!response.ok) throw Error('Exchange failed')
    const incoming = await response.json()
    await db.transaction('rw', db.changes, () => db.changes.bulkPut(incoming))
    await render()
    message.textContent = 'Relay updated'
  } catch {
    message.textContent = 'Retry manually'
  } finally {
    button.disabled = false
  }
}

async function start() {
  await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  await render()
  message.textContent = 'Ready'
  button.disabled = false
}
start()
