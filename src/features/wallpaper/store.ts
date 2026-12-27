// 皮肤选择：存 chrome.storage，多个 MindTab 页面之间同步。
// 只下载选中的那一款：切换或启动时把其它皮肤的视频缓存清掉。

import { create } from 'zustand'
import {
  get as storageGet,
  set as storageSet,
  onChange as onStorageChange,
  STORAGE_KEYS,
} from '@/shared/storage'
import { DEFAULT_SKIN_ID, getSkin, skinVideoUrls } from './lib/skins'
import { pruneVideoCache } from './lib/videoCache'

interface SkinState {
  skinId: string
  /** 读到存储值之前不加载任何视频，避免先下载默认皮肤 */
  hydrated: boolean
  hydrate: () => Promise<void>
  setSkin: (id: string) => Promise<void>
}

function keepOnly(id: string): void {
  void pruneVideoCache(skinVideoUrls(getSkin(id)))
}

export const useSkinStore = create<SkinState>((set, get) => ({
  skinId: DEFAULT_SKIN_ID,
  hydrated: false,

  hydrate: async () => {
    const stored = await storageGet<string>(STORAGE_KEYS.skin, DEFAULT_SKIN_ID)
    const skinId = getSkin(stored).id
    set({ skinId, hydrated: true })
    keepOnly(skinId)

    onStorageChange<string>(STORAGE_KEYS.skin, (next) => {
      if (!next) return
      const id = getSkin(next).id
      if (id !== get().skinId) set({ skinId: id })
    })
  },

  setSkin: async (id) => {
    const skinId = getSkin(id).id
    if (skinId === get().skinId) return
    set({ skinId })
    await storageSet<string>(STORAGE_KEYS.skin, skinId)
    keepOnly(skinId)
  },
}))
