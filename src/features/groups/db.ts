import { openDB, type Bookmark, type Group, type Folder } from '@/shared/db'

/** One read snapshot for both navigation surfaces and their counts. */
export async function readHomeData() {
  const db = await openDB()
  return new Promise<{ bookmarks: Bookmark[]; folders: Folder[]; groups: Group[] }>((resolve, reject) => {
    const tables = ['bookmarks', 'folders']
    if (db.objectStoreNames.contains('groups')) tables.push('groups')
    const t = db.transaction(tables)
    const b = t.objectStore('bookmarks').getAll()
    const f = t.objectStore('folders').getAll()
    const g = tables.includes('groups') ? t.objectStore('groups').getAll() : undefined
    t.onabort = () => reject(t.error)
    t.oncomplete = () => resolve({
      bookmarks: b.result as Bookmark[],
      folders: f.result as Folder[],
      groups: ((g?.result ?? []) as Group[]).sort((a, z) => a.createdAt - z.createdAt || a.id.localeCompare(z.id)),
    })
  })
}
