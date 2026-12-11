// 数据层：事务完成判定 + v3 → v4 升级（0.3.0 新增 groups 表）
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type ConnectionModule = typeof import('../src/shared/db/connection')

async function freshConnection(): Promise<ConnectionModule> {
  globalThis.indexedDB = new IDBFactory()
  vi.resetModules()
  return import('../src/shared/db/connection')
}

/** 用原生 API 预置一个指定版本、指定表的库，模拟其他版本写下的数据 */
function seedDB(version: number, stores: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mindtab', version)
    req.onupgradeneeded = () => {
      for (const name of stores) req.result.createObjectStore(name, { keyPath: 'id' })
    }
    req.onsuccess = () => {
      req.result.close()
      resolve()
    }
    req.onerror = () => reject(req.error)
  })
}

describe('tx() 以事务提交为准', () => {
  let db: ConnectionModule
  beforeEach(async () => {
    db = await freshConnection()
  })

  it('提交成功后 resolve，数据可读回', async () => {
    await db.tx('folders', 'readwrite', (s) => s.put({ id: 'f1', name: 'A' }))
    const got = await db.tx('folders', 'readonly', (s) => s.get('f1') as IDBRequest<{ name: string }>)
    expect(got.name).toBe('A')
  })

  it('请求成功但事务随后 abort 时 reject，且数据未写入', async () => {
    await expect(
      db.tx('folders', 'readwrite', (s) => {
        const r = s.put({ id: 'f2', name: 'B' })
        r.addEventListener('success', () => s.transaction.abort())
        return r
      }),
    ).rejects.toBeTruthy()
    const got = await db.tx('folders', 'readonly', (s) => s.get('f2'))
    expect(got).toBeUndefined()
  })
})

describe('openDB() v3 / v4 兼容', () => {
  it('全新安装直接建 v4 四张表', async () => {
    const { openDB } = await freshConnection()
    const db = await openDB()
    expect(db.version).toBe(4)
    expect([...db.objectStoreNames].sort()).toEqual(['bookmarks', 'folders', 'groups', 'pending'])
  })

  it('v3 库升级到 v4：只新增 groups 表，原有数据原样保留', async () => {
    globalThis.indexedDB = new IDBFactory()
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('mindtab', 3)
      req.onupgradeneeded = () => {
        const b = req.result.createObjectStore('bookmarks', { keyPath: 'id' })
        b.createIndex('by-url', 'url', { unique: false })
        b.createIndex('by-folderId', 'folderId', { unique: false })
        b.createIndex('by-createdAt', 'createdAt', { unique: false })
        b.createIndex('by-indexStatus', 'indexStatus', { unique: false })
        b.put({ id: 'b1', url: 'https://a.com', pinnedIn: ['all'], createdAt: 1 })
        req.result.createObjectStore('pending', { keyPath: 'id' })
        req.result.createObjectStore('folders', { keyPath: 'id' }).put({ id: 'f1', name: 'A' })
      }
      req.onsuccess = () => { req.result.close(); resolve() }
      req.onerror = () => reject(req.error)
    })
    vi.resetModules()
    const { openDB, tx } = await import('../src/shared/db/connection')
    const db = await openDB()
    expect(db.version).toBe(4)
    expect(db.objectStoreNames.contains('groups')).toBe(true)
    const b = await tx('bookmarks', 'readonly', (s) => s.get('b1') as IDBRequest<{ pinnedIn: string[] }>)
    expect(b.pinnedIn).toEqual(['all'])
    const f = await tx('folders', 'readonly', (s) => s.get('f1') as IDBRequest<{ name: string }>)
    expect(f.name).toBe('A')
  })

  it('已是 v4 的库：直接打开，不丢 groups 表', async () => {
    globalThis.indexedDB = new IDBFactory()
    await seedDB(4, ['bookmarks', 'pending', 'folders', 'groups'])
    vi.resetModules()
    const { openDB } = await import('../src/shared/db/connection')
    const db = await openDB()
    expect(db.version).toBe(4)
    expect(db.objectStoreNames.contains('groups')).toBe(true)
  })

  it('不认识的更高版本（v5）：拒绝打开，不写入', async () => {
    globalThis.indexedDB = new IDBFactory()
    await seedDB(5, ['bookmarks', 'pending', 'folders', 'groups'])
    vi.resetModules()
    const { openDB } = await import('../src/shared/db/connection')
    await expect(openDB()).rejects.toThrow()
  })
})
