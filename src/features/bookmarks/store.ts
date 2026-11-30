import { create } from 'zustand'
import { type Bookmark, type Folder, type Group, scopeKey, groupIdOf, onDBBlocked } from '@/shared/db'
import {
  deleteBookmark as dbDeleteBookmark,
  moveBookmark as dbMoveBookmark,
  reorderBookmarks as dbReorder,
  togglePin as dbTogglePin,
  touchOpened as dbTouchOpened,
} from './db'
import {
  addFolder as dbAddFolder,
  deleteFolder as dbDeleteFolder,
  getAllFolders,
  renameFolder as dbRenameFolder,
} from '@/features/sidebar/db'
import { readHomeData } from '@/features/groups/db'
import { broadcast, MSG, type Message } from '@/shared/messages'

/** 写入已提交后通知同一 Chrome 资料里的其它 MindTab 页面重读（发送方自己收不到） */
const notifyHomeChanged = () => broadcast({ type: MSG.homeChanged })

export type ContentTypeFilter = 'all' | '文章' | '视频' | '工具' | '文档' | '其他'
export type SortKey = 'recent' | 'oldest' | 'alpha' | 'manual'
/** 'all' = 全部；null = 未分类；string = 文件夹 id */
export type FolderScope = 'all' | null | string

interface BookmarkState {
  bookmarks: Bookmark[]
  folders: Folder[]
  groups: Group[]
  loading: boolean
  /** 本机数据库状态：blocked = 等待其它标签页释放旧连接；error = 读取失败。非 ok 时不得显示空库 */
  dbStatus: 'ok' | 'blocked' | 'error'
  retryHydrate: () => Promise<void>
  filter: ContentTypeFilter
  sort: SortKey
  activeFolderId: FolderScope

  hydrate: () => Promise<void>
  hydrateFolders: () => Promise<void>
  setFilter: (f: ContentTypeFilter) => void
  setSort: (s: SortKey) => void
  setActiveFolder: (f: FolderScope) => void

  remove: (id: string) => Promise<void>
  togglePinned: (id: string) => Promise<void>
  reorder: (ids: string[]) => Promise<void>
  touch: (id: string) => Promise<void>
  moveToFolder: (id: string, folderId: string | null) => Promise<void>

  addFolder: (name: string) => Promise<Folder>
  renameFolder: (id: string, name: string) => Promise<void>
  removeFolder: (id: string) => Promise<void>
}

let hydrateSeq = 0

export const useBookmarkStore = create<BookmarkState>((set, get) => ({
  bookmarks: [],
  folders: [],
  groups: [],
  loading: true,
  dbStatus: 'ok',
  filter: 'all',
  sort: 'recent',
  activeFolderId: 'all',

  hydrate: async () => {
    // 仅首次加载显示 skeleton；后续 re-hydrate 静默更新数据，避免闪动
    const isInitial = get().bookmarks.length === 0 && get().loading
    if (isInitial) set({ loading: true })
    const seq = ++hydrateSeq
    const offBlocked = onDBBlocked(() => {
      if (seq === hydrateSeq) set({ dbStatus: 'blocked' })
    })
    let data: Awaited<ReturnType<typeof readHomeData>>
    try {
      data = await readHomeData()
    } catch (err) {
      console.error('[MindTab] 读取本机数据失败', err)
      // 保持 loading，不把读取失败当成空库
      if (seq === hydrateSeq) set({ dbStatus: 'error' })
      return
    } finally {
      offBlocked()
    }
    if (seq !== hydrateSeq) return
    set((s) => {
      const scope = s.activeFolderId
      const groupId = groupIdOf(scope)
      const valid = scope === 'all' || scope === null
        || (groupId ? data.groups.some((g) => g.id === groupId) : data.folders.some((f) => f.id === scope))
      return { ...data, loading: false, dbStatus: 'ok' as const, ...(valid ? {} : { activeFolderId: 'all' as const, filter: 'all' as const }) }
    })
  },

  retryHydrate: async () => {
    if (get().dbStatus === 'error') set({ dbStatus: 'ok', loading: true })
    await get().hydrate()
  },

  hydrateFolders: async () => {
    const folders = await getAllFolders()
    set({ folders })
  },

  setFilter: (f) => set({ filter: f }),
  setSort: (s) => set({ sort: s }),
  setActiveFolder: (f) => set((s) => s.activeFolderId === f ? s : { activeFolderId: f, filter: 'all' }),

  remove: async (id) => {
    await dbDeleteBookmark(id)
    set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) }))
    notifyHomeChanged()
  },

  togglePinned: async (id) => {
    const cur = get().bookmarks.find((b) => b.id === id)
    if (!cur) return
    const key = scopeKey(get().activeFolderId)
    const next = await dbTogglePin(id, key)
    set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? next : b)) }))
    notifyHomeChanged()
  },

  reorder: async (ids) => {
    const map = await dbReorder(ids)
    set((s) => ({
      bookmarks: s.bookmarks.map((b) => {
        const o = map.get(b.id)
        return o != null ? { ...b, order: o } : b
      }),
    }))
    notifyHomeChanged()
  },

  touch: async (id) => {
    const next = await dbTouchOpened(id)
    set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? next : b)) }))
    notifyHomeChanged()
  },

  moveToFolder: async (id, folderId) => {
    const next = await dbMoveBookmark(id, folderId)
    set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? next : b)) }))
    notifyHomeChanged()
  },

  addFolder: async (name) => {
    const f = await dbAddFolder(name)
    set((s) => ({ folders: [...s.folders, f] }))
    notifyHomeChanged()
    return f
  },

  renameFolder: async (id, name) => {
    const f = await dbRenameFolder(id, name)
    set((s) => ({ folders: s.folders.map((x) => (x.id === id ? f : x)) }))
    notifyHomeChanged()
  },

  removeFolder: async (id) => {
    await dbDeleteFolder(id)
    await get().hydrate()
    notifyHomeChanged()
  },
}))

// ───── Runtime 消息订阅 ─────

let subscribed = false
let hydrateTimer: ReturnType<typeof setTimeout> | null = null

export function subscribeBookmarkMessages(): void {
  if (subscribed) return
  subscribed = true
  chrome.runtime.onMessage.addListener((msg: Message) => {
    if (!msg || typeof msg !== 'object') return
    if (msg.type === MSG.libraryCleared) {
      void useBookmarkStore.getState().hydrate()
      return
    }
    if (msg.type === MSG.homeChanged || msg.type === MSG.bookmarkAdded || msg.type === MSG.bookmarkChanged) {
      // debounce: 300ms 内多条消息只触发一次 hydrate，避免批量索引时连续重渲染
      if (hydrateTimer) clearTimeout(hydrateTimer)
      hydrateTimer = setTimeout(() => {
        hydrateTimer = null
        void useBookmarkStore.getState().hydrate()
      }, 300)
    }
  })
}
