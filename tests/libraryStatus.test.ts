// 数据库不可用时不能被当成空库（0.2.9）
import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it, vi } from 'vitest'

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

async function freshStore() {
  vi.resetModules()
  const { useBookmarkStore } = await import('../src/features/bookmarks/store')
  return useBookmarkStore
}

describe('书签 store 的数据库状态', () => {
  it('正常库：读取后 dbStatus=ok、loading=false', async () => {
    globalThis.indexedDB = new IDBFactory()
    const store = await freshStore()
    await store.getState().hydrate()
    expect(store.getState().dbStatus).toBe('ok')
    expect(store.getState().loading).toBe(false)
  })

  it('打不开的库：dbStatus=error，保持 loading，不呈现为空库', async () => {
    globalThis.indexedDB = new IDBFactory()
    await seedDB(5, ['bookmarks', 'pending', 'folders', 'groups'])
    const store = await freshStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await store.getState().hydrate()
    expect(store.getState().dbStatus).toBe('error')
    expect(store.getState().loading).toBe(true)
  })
})
