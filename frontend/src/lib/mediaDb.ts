/** Device-only journal media (photos/audio/video) in IndexedDB.
 *  Blobs never leave the browser unless the user exports them manually.
 *  The text journal index stays in localStorage (lib/storage.ts); this store
 *  only holds binary attachments keyed by journal entry id. */

export type MediaKind = 'photo' | 'audio' | 'video'

export interface Attachment {
  id: string
  entryId: string
  kind: MediaKind
  name: string
  type: string
  size: number
  blob: Blob
}

const DB_NAME = 'hershield-journal'
const STORE = 'attachments'
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await openDb()
  return db.transaction(STORE, mode).objectStore(STORE)
}

function kindOf(file: File): MediaKind {
  if (file.type.startsWith('audio/')) return 'audio'
  if (file.type.startsWith('video/')) return 'video'
  return 'photo'
}

export async function addAttachment(entryId: string, file: File): Promise<Attachment> {
  const attachment: Attachment = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    entryId,
    kind: kindOf(file),
    name: file.name,
    type: file.type,
    size: file.size,
    blob: file,
  }
  const objectStore = await store('readwrite')
  await toPromise(objectStore.add(attachment))
  return attachment
}

export async function listAttachments(): Promise<Attachment[]> {
  const objectStore = await store('readonly')
  const all = await toPromise(objectStore.getAll())
  return all.sort((a, b) => a.id.localeCompare(b.id))
}

export async function deleteAttachment(id: string): Promise<void> {
  const objectStore = await store('readwrite')
  await toPromise(objectStore.delete(id))
}

export async function clearEntryAttachments(entryId: string): Promise<void> {
  const all = await listAttachments()
  for (const item of all.filter((a) => a.entryId === entryId)) {
    await deleteAttachment(item.id)
  }
}

export async function clearAllAttachments(): Promise<void> {
  const objectStore = await store('readwrite')
  await toPromise(objectStore.clear())
}
