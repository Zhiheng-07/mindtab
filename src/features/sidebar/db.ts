// 文件夹表（folders）CRUD。
// deleteFolder / deleteEmptyFolders 会级联更新 bookmarks，但归属点是文件夹，放这里。

import { withLibraryTreeLock } from '@/shared/db/libraryLock'
import { openDB, tx } from '@/shared/db/connection'
import type { Bookmark, Folder } from '@/shared/db/types'

export function getAllFolders(): Promise<Folder[]> {
  return tx('folders', 'readonly', (s) => s.getAll() as IDBRequest<Folder[]>)
}

let _folderOrderSeq = 0
function nextOrder(): number {
  // 1ms 内多次调用也保证单调（高 16 位时间戳 + 低位计数器）
  return Date.now() * 1000 + (_folderOrderSeq++ % 1000)
}

export async function addFolder(
  name: string,
  parentId: string | null = null,
): Promise<Folder> {
  const folder: Folder = {
    id: crypto.randomUUID(),
    name: name.trim().slice(0, 8),
    parentId,
    order: nextOrder(),
    createdAt: Date.now(),
  }
  await tx('folders', 'readwrite', (s) => s.add(folder))
  return folder
}

// 查找同父级下的同名文件夹（用于去重 import 链路）
export function findFolderByNameUnderParent(
  name: string,
  parentId: string | null,
  pool: Folder[],
): Folder | undefined {
  const trimmed = name.trim().slice(0, 8)
  return pool.find((f) => f.name === trimmed && (f.parentId ?? null) === parentId)
}

export async function renameFolder(id: string, name: string): Promise<Folder> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const t = db.transaction('folders', 'readwrite')
    const s = t.objectStore('folders')
    const getReq = s.get(id)
    getReq.onsuccess = () => {
      const cur = getReq.result as Folder | undefined
      if (!cur) return reject(new Error(`folder ${id} not found`))
      const next: Folder = { ...cur, name: name.trim().slice(0, 8) }
      const putReq = s.put(next)
      putReq.onsuccess = () => resolve(next)
      putReq.onerror = () => reject(putReq.error)
    }
    getReq.onerror = () => reject(getReq.error)
  })
}

// 清理空文件夹：0 直接书签 + 0 子文件夹 的全部删除。
// 多轮迭代直到稳定（删掉一层叶子可能让上一层变成新的叶子）。
export function deleteEmptyFolders(): Promise<number> {
  return withLibraryTreeLock(pruneEmptyFoldersWhileLocked)
}

/** Only call under the shared tree lock. This avoids nested lock acquisition from import. */
export async function pruneEmptyFoldersWhileLocked(): Promise<number> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const t = db.transaction(['folders', 'bookmarks'], 'readwrite')
    const folders = t.objectStore('folders')
    const fReq = folders.getAll()
    const bReq = t.objectStore('bookmarks').getAll()
    let total = 0
    const prune = () => {
      if (fReq.readyState !== 'done' || bReq.readyState !== 'done') return
      const list = fReq.result as Folder[]
      const byId = new Map(list.map((f) => [f.id, f]))
      const keep = new Set<string>()
      for (const b of bReq.result as Bookmark[]) {
        let id = b.folderId
        while (id && !keep.has(id)) {
          keep.add(id)
          id = byId.get(id)?.parentId ?? null
        }
      }
      for (const folder of list) {
        if (keep.has(folder.id)) continue
        folders.delete(folder.id)
        total++
      }
    }
    fReq.onsuccess = prune
    bReq.onsuccess = prune
    t.oncomplete = () => resolve(total)
    t.onabort = () => reject(t.error)
  })
}

// 删文件夹：同时把里面的 bookmark.folderId 置 null（未分类）
export function deleteFolder(id: string): Promise<void> {
  return withLibraryTreeLock(() => deleteFolderWhileLocked(id))
}

async function deleteFolderWhileLocked(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const t = db.transaction(['folders', 'bookmarks'], 'readwrite')
    const folders = t.objectStore('folders')
    const target = folders.get(id)
    target.onsuccess = () => {
      const original = target.result as Folder | undefined
      if (!original) return
      const children = folders.index('by-parentId').openCursor(IDBKeyRange.only(id))
      children.onsuccess = () => {
        const cursor = children.result
        if (!cursor) {
          folders.delete(id)
          return
        }
        const child = cursor.value as Folder
        cursor.update({ ...child, parentId: child.id === original.parentId ? null : original.parentId })
        cursor.continue()
      }
    }
    const bs = t.objectStore('bookmarks')
    const idx = bs.index('by-folderId')
    const cursorReq = idx.openCursor(IDBKeyRange.only(id))
    cursorReq.onsuccess = () => {
      const c = cursorReq.result
      if (!c) return
      const v = c.value as Bookmark
      c.update({ ...v, folderId: null })
      c.continue()
    }
    t.oncomplete = () => resolve()
    t.onabort = () => reject(t.error)
  })
}
