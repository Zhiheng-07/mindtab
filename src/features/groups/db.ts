import { openDB, type Bookmark, type Group, type Folder } from '@/shared/db'
import { GROUP_LIMIT, normalizeGroupName, withMembership } from './model'

/** One read snapshot for both navigation surfaces and their counts. */
export async function readHomeData() {
  const db = await openDB()
  return new Promise<{ bookmarks: Bookmark[]; folders: Folder[]; groups: Group[] }>((resolve, reject) => {
    const t = db.transaction(['bookmarks', 'folders', 'groups'])
    const b = t.objectStore('bookmarks').getAll()
    const f = t.objectStore('folders').getAll()
    const g = t.objectStore('groups').getAll()
    t.onabort = () => reject(t.error)
    t.oncomplete = () => resolve({
      bookmarks: b.result as Bookmark[],
      folders: f.result as Folder[],
      groups: (g.result as Group[]).sort((a, z) => a.createdAt - z.createdAt || a.id.localeCompare(z.id)),
    })
  })
}

type Write<T> = (groupStore: IDBObjectStore, bookStore: IDBObjectStore, done: (value: T) => void, fail: (message: string) => void) => void

async function write<T>(fn: Write<T>): Promise<T> {
  const db = await openDB()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(['groups', 'bookmarks'], 'readwrite')
    let value: T
    let reason: Error | undefined
    t.oncomplete = () => resolve(value)
    t.onabort = () => reject(reason ?? t.error ?? new Error('分组保存失败'))
    fn(t.objectStore('groups'), t.objectStore('bookmarks'), (next) => { value = next }, (message) => {
      reason = new Error(message)
      t.abort()
    })
  })
}

export async function createGroup(rawName: string, bookmarkId?: string) {
  const group: Group = { id: crypto.randomUUID(), name: normalizeGroupName(rawName), createdAt: Date.now() }
  return write<Group>((groups, bookmarks, done, fail) => {
    const req = groups.getAll()
    req.onsuccess = () => {
      const current = req.result as Group[]
      if (current.length >= GROUP_LIMIT) return fail(`最多创建 ${GROUP_LIMIT} 个自定义分组`)
      if (current.some((g) => g.name.toLowerCase() === group.name.toLowerCase())) return fail('已存在同名分组')
      groups.add(group)
      if (bookmarkId) {
        const req = bookmarks.get(bookmarkId)
        req.onsuccess = () => {
          if (!req.result) return fail('这条收藏已不存在')
          bookmarks.put(withMembership(req.result as Bookmark, group.id, true))
        }
      }
      done(group)
    }
  })
}

export async function renameGroup(id: string, rawName: string) {
  const name = normalizeGroupName(rawName)
  return write<void>((groups, _bookmarks, done, fail) => {
    const req = groups.getAll()
    req.onsuccess = () => {
      const list = req.result as Group[]
      const group = list.find((g) => g.id === id)
      if (!group) return fail('分组已不存在')
      if (list.some((g) => g.id !== id && g.name.toLowerCase() === name.toLowerCase())) return fail('已存在同名分组')
      groups.put({ ...group, name })
      done()
    }
  })
}

export async function updateMembership(bookmarkId: string, id: string, included: boolean) {
  return write<void>((groups, bookmarks, done, fail) => {
    const group = groups.getKey(id)
    group.onsuccess = () => {
      if (!group.result) return fail('分组已不存在')
      const req = bookmarks.get(bookmarkId)
      req.onsuccess = () => {
        const current = req.result as Bookmark | undefined
        if (!current) return fail('这条收藏已不存在')
        const updated = withMembership(current, id, included)
        if (updated !== current) bookmarks.put(updated)
        done()
      }
    }
  })
}

export async function deleteGroup(id: string) {
  return write<void>((groups, bookmarks, done) => {
    groups.delete(id)
    const req = bookmarks.openCursor()
    req.onsuccess = () => {
      const cursor = req.result
      if (!cursor) return done()
      const current = cursor.value as Bookmark
      const updated = withMembership(current, id, false)
      if (updated !== current) cursor.update(updated)
      cursor.continue()
    }
  })
}
