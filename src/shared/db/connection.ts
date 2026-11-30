// IndexedDB 连接与事务基础设施。
// 这是唯一的 indexedDB.open 出口——组件 / feature 一律通过 openDB / tx 访问，
// 禁止在别处直接调用 indexedDB.open。

const DB_NAME = 'mindtab'
// The bridge must not trigger the group migration. It can reopen a v4
// profile for recovery, but users on v3 must still be able to return to v3 code.
const BRIDGE_BASE_VERSION = 3
const BRIDGE_RECOVERY_VERSION = 4

let dbPromise: Promise<IDBDatabase> | null = null

// 打开请求被其它标签页的旧连接阻塞时通知 UI（显示等待提示，不显示空库）
const blockedListeners = new Set<() => void>()
export function onDBBlocked(fn: () => void): () => void {
  blockedListeners.add(fn)
  return () => {
    blockedListeners.delete(fn)
  }
}

export function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, BRIDGE_BASE_VERSION)
    req.onupgradeneeded = (event) => {
      const db = req.result
      const txn = req.transaction!
      if (!db.objectStoreNames.contains('bookmarks')) {
        const s = db.createObjectStore('bookmarks', { keyPath: 'id' })
        s.createIndex('by-url', 'url', { unique: false })
        s.createIndex('by-folderId', 'folderId', { unique: false })
        s.createIndex('by-createdAt', 'createdAt', { unique: false })
      } else if (event.oldVersion < 2) {
        // v1 → v2: isPinned (boolean) → pinnedIn (string[])
        const s = txn.objectStore('bookmarks')
        if (s.indexNames.contains('by-isPinned')) s.deleteIndex('by-isPinned')
        const cursorReq = s.openCursor()
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result
          if (!cursor) return
          const b = cursor.value as Record<string, unknown>
          if (typeof b.isPinned === 'boolean') {
            b.pinnedIn = b.isPinned ? ['all'] : []
            delete b.isPinned
            cursor.update(b)
          } else if (!Array.isArray(b.pinnedIn)) {
            b.pinnedIn = []
            cursor.update(b)
          }
          cursor.continue()
        }
      }

      // v3: bookmarks 加 by-indexStatus 索引（drain / 重试走索引取待办，不再全表扫）。
      // 独立幂等段：无论新装(上面 if 建 store)还是升级(else)，都在此统一确保索引存在。
      // createIndex 会自动回填现有 records，无需手写游标迁移。
      {
        const s = txn.objectStore('bookmarks')
        if (!s.indexNames.contains('by-indexStatus')) {
          s.createIndex('by-indexStatus', 'indexStatus', { unique: false })
        }
      }

      if (!db.objectStoreNames.contains('pending')) {
        const s = db.createObjectStore('pending', { keyPath: 'id' })
        s.createIndex('by-url', 'url', { unique: false })
        s.createIndex('by-createdAt', 'createdAt', { unique: false })
      }
      if (!db.objectStoreNames.contains('folders')) {
        const s = db.createObjectStore('folders', { keyPath: 'id' })
        s.createIndex('by-parentId', 'parentId', { unique: false })
      }
    }
    req.onblocked = () => {
      // 其它 tab 持有旧版本连接 → 升级被阻塞。多 tab 打开 newtab 时可能发生。
      console.warn('[MindTab] DB upgrade blocked: 有其它标签页持有旧连接，请关闭后重试')
      blockedListeners.forEach((fn) => fn())
    }
    const fail = (error: unknown) => { dbPromise = null; reject(error) }
    const connect = (db: IDBDatabase) => {
      const reset = () => { dbPromise = null }
      db.onversionchange = () => { db.close(); reset() }
      db.onclose = reset
      resolve(db)
    }
    req.onsuccess = () => connect(req.result)
    req.onerror = () => {
      if (req.error?.name !== 'VersionError') return fail(req.error)
      const recovery = indexedDB.open(DB_NAME)
      // If the database disappeared between requests, do not create a version-1 shell.
      recovery.onupgradeneeded = () => recovery.transaction?.abort()
      recovery.onerror = () => fail(recovery.error)
      recovery.onsuccess = () => {
        const db = recovery.result
        if (db.version !== BRIDGE_RECOVERY_VERSION
          || !['bookmarks', 'pending', 'folders', 'groups'].every((key) => db.objectStoreNames.contains(key))) {
          db.close()
          return fail(new Error('无法打开不受恢复版支持的 MindTab 数据版本'))
        }
        connect(db)
      }
    }
  })
  return dbPromise
}

export function tx<T>(
  store: 'bookmarks' | 'pending' | 'folders' | 'groups',
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | IDBRequest<T>[],
): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode)
        const s = t.objectStore(store)
        const req = fn(s)
        const single = !Array.isArray(req) ? req : req[req.length - 1]
        // 成功以事务提交为准：单条请求 onsuccess 后事务仍可能 abort（配额、约束、并发冲突）
        let result: T
        single.onsuccess = () => {
          result = single.result
        }
        t.oncomplete = () => resolve(result)
        t.onabort = () => reject(t.error ?? single.error ?? new DOMException('Transaction aborted', 'AbortError'))
      }),
  )
}
