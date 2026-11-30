// Chrome HTML 书签导入的纯函数实现（不依赖 React）
// useImport hook 和 SettingsPage 都复用这里。

import { faviconUrl } from '@/shared/lib/favicon'
import { findByUrl, withLibraryTreeLock, type Bookmark, type Folder } from '@/shared/db'
import { addBookmark, updateBookmark } from '@/features/bookmarks/db'
import {
  addFolder,
  pruneEmptyFoldersWhileLocked,
  findFolderByNameUnderParent,
  getAllFolders,
} from '../db'
import { parseBookmarkHtml } from './bookmarkParser'

/** 单次最多新增的条目数；已存在的条目不计入，所以再次导入同一文件会接着往后导 */
const MAX_ITEMS = 2000

export interface ImportProgress {
  /** 文件里解析到的条目总数 */
  total: number
  written: number
  reassigned: number
  skipped: number
  failed: number
  /** 超过单次新增上限、本次未导入的新条目数（再次导入同一文件会继续） */
  overLimit: number
  done: boolean
}

/** 两个导入入口（设置、侧栏）共用的结果文案 */
export function describeImportResult(r: ImportProgress): { level: 'success' | 'warning' | 'info' | 'error'; text: string } {
  const re = r.reassigned > 0 ? `，重新归类 ${r.reassigned}` : ''
  const over = r.overLimit > 0 ? `；另有 ${r.overLimit} 条超过单次 ${MAX_ITEMS} 条上限未导入，再导入一次同一文件即可继续` : ''
  const fail = r.failed > 0 ? `，失败 ${r.failed}` : ''
  if (r.written > 0 || r.reassigned > 0) {
    return {
      level: r.failed > 0 || r.overLimit > 0 ? 'warning' : 'success',
      text: `共发现 ${r.total} 条：新增 ${r.written}${re}，跳过 ${r.skipped}${fail}${over}`,
    }
  }
  if (r.overLimit > 0) return { level: 'warning', text: `共发现 ${r.total} 条${over}` }
  if (r.skipped > 0) return { level: 'info', text: `全部跳过：${r.skipped} 条已存在且分类未变` }
  if (r.failed > 0) return { level: 'error', text: `导入失败 ${r.failed} 条` }
  return { level: 'error', text: '未解析到可导入条目' }
}

export interface ImportOptions {
  onProgress?: (p: ImportProgress) => void
}

export function runImport(
  html: string,
  opts: ImportOptions = {},
): Promise<ImportProgress> {
  return withLibraryTreeLock(() => importWhileLocked(html, opts))
}

async function importWhileLocked(html: string, opts: ImportOptions): Promise<ImportProgress> {
  const items = parseBookmarkHtml(html)
  let written = 0
  let reassigned = 0
  let skipped = 0
  let failed = 0
  let overLimit = 0

  opts.onProgress?.({
    total: items.length,
    written: 0,
    reassigned: 0,
    skipped: 0,
    failed: 0,
    overLimit: 0,
    done: false,
  })

  const folderPool: Folder[] = await getAllFolders()
  const byPath = new Map<string, Folder>()

  const ensureFolderPath = async (path: string[]): Promise<Folder | null> => {
    if (path.length === 0) return null
    const key = JSON.stringify(path)
    const cached = byPath.get(key)
    if (cached) return cached
    const parent =
      path.length > 1 ? await ensureFolderPath(path.slice(0, -1)) : null
    const name = path[path.length - 1]
    let folder = findFolderByNameUnderParent(name, parent?.id ?? null, folderPool)
    if (!folder) {
      folder = await addFolder(name, parent?.id ?? null)
      folderPool.push(folder)
    }
    byPath.set(key, folder)
    return folder
  }

  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    try {
      if (written >= MAX_ITEMS) {
        // 已达本次新增上限：只区分「已存在」和「未导入的新条目」，不再写库、不建文件夹
        if (await findByUrl(it.url)) skipped++
        else overLimit++
        continue
      }
      const f = await ensureFolderPath(it.folderPath)
      const folderId = f?.id ?? null
      const dup = await findByUrl(it.url)
      if (dup) {
        if (dup.kind === 'bookmark') {
          await updateBookmark(dup.id, { folderId })
          reassigned++
        } else {
          skipped++
        }
      } else {
        const domain = safeHost(it.url)
        const bookmark: Bookmark = {
          id: crypto.randomUUID(),
          url: it.url,
          title: it.title || domain,
          favicon: faviconUrl(domain),
          domain,
          summary: '',
          tags: [],
          contentType: '',
          folderId,
          pinnedIn: [],
          createdAt: it.addedAt,
          lastOpenedAt: it.addedAt,
          indexStatus: 'pending',
          order: Date.now() + i,
        }
        await addBookmark(bookmark)
        written++
      }
    } catch (e) {
      console.warn('[MindTab] import item failed:', it.url, (e as Error).message)
      failed++
    }
    if ((i + 1) % 25 === 0) {
      opts.onProgress?.({
        total: items.length,
        written,
        reassigned,
        skipped,
        failed,
        overLimit,
        done: false,
      })
    }
  }

  await pruneEmptyFoldersWhileLocked()

  const final: ImportProgress = {
    total: items.length,
    written,
    reassigned,
    skipped,
    failed,
    overLimit,
    done: true,
  }
  opts.onProgress?.(final)
  return final
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}
