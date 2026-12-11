// App 的数据/编排层（从 App.tsx 抽出，App 只剩组装 JSX）。
// 负责：订阅书签 store、派生 pinned/visible、接通拖拽。
// 不持有"哪个 modal 开着"这类纯视图状态——那些留在 App.tsx。

import { useMemo } from 'react'
import { useDndHandlers } from '@/shared/dnd'
import { computePinned, computeVisible, makeScopePredicate, useBookmarkStore } from '@/features/bookmarks'
import { useToastStore } from '@/features/toast'
import { useGroupActions } from '@/features/groups'
import { groupIdOf } from '@/shared/db'
import { broadcast, MSG } from '@/shared/messages'

export function useAppController() {
  const groupActions = useGroupActions()

  const loading = useBookmarkStore((s) => s.loading)
  const dbStatus = useBookmarkStore((s) => s.dbStatus)
  const retryHydrate = useBookmarkStore((s) => s.retryHydrate)
  const bookmarks = useBookmarkStore((s) => s.bookmarks)
  const folders = useBookmarkStore((s) => s.folders)
  const groups = useBookmarkStore((s) => s.groups)
  const filter = useBookmarkStore((s) => s.filter)
  const sort = useBookmarkStore((s) => s.sort)
  const activeFolderId = useBookmarkStore((s) => s.activeFolderId)
  const remove = useBookmarkStore((s) => s.remove)
  const togglePinned = useBookmarkStore((s) => s.togglePinned)
  const reorder = useBookmarkStore((s) => s.reorder)
  const moveToFolder = useBookmarkStore((s) => s.moveToFolder)
  const setSort = useBookmarkStore((s) => s.setSort)
  const touch = useBookmarkStore((s) => s.touch)
  const pushToast = useToastStore((s) => s.pushToast)

  // 数据库不可用时不算空库：避免引导用户导入或清空
  const isEmpty = !loading && dbStatus === 'ok' && bookmarks.length === 0

  const pinned = useMemo(
    () => computePinned(bookmarks, activeFolderId, folders),
    [bookmarks, activeFolderId, folders],
  )
  const visible = useMemo(
    () => computeVisible(bookmarks, filter, sort, activeFolderId, folders),
    [bookmarks, filter, sort, activeFolderId, folders],
  )

  const groupId = groupIdOf(activeFolderId)
  const scopeCount = useMemo(() => bookmarks.filter(makeScopePredicate(activeFolderId, folders)).length, [bookmarks, activeFolderId, folders])
  const allPinned = !loading && visible.length === 0 && pinned.length > 0

  const move = (id: string, folderId: string | null) => {
    void moveToFolder(id, folderId).then(() => {
      broadcast({ type: MSG.homeChanged })
      pushToast('success', '已移动', 'dnd-moved')
    }).catch((error: Error) => pushToast('error', error.message, 'dnd-move-error'))
  }

  const dnd = useDndHandlers({
    items: bookmarks,
    pinned,
    grid: visible,
    allowReorder: !groupId,
    onMoveToFolder: move,
    onScopeDrop: (id, target) => {
      if (target.kind === 'create') groupActions.create(id)
      else if (target.kind === 'group') groupActions.drop(id, target.id)
      else move(id, target.id)
    },
    onReorderPinned: (ids) => void reorder(ids),
    onReorderGrid: (ids) => {
      if (sort !== 'manual') setSort('manual')
      void reorder(ids)
    },
  })

  const openBookmark = (b: { id: string; url: string }) => {
    void touch(b.id)
    window.open(b.url, '_blank', 'noopener,noreferrer')
  }

  const scopeLabel =
    activeFolderId === 'all'
      ? '全部收藏'
      : activeFolderId === null
        ? '未分类'
        : groupId ? (groups.find((g) => g.id === groupId)?.name ?? '分组')
        : (folders.find((f) => f.id === activeFolderId)?.name ?? '文件夹')

  return {
    dbStatus,
    retryHydrate,
    // 状态
    loading,
    filter,
    activeFolderId,
    isEmpty,
    allPinned,
    pinned,
    visible,
    scopeCount,
    groupActions,
    scopeLabel,
    // 书签操作
    remove,
    togglePinned,
    openBookmark,
    // 拖拽
    dnd,
  }
}
