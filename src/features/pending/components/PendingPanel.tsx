import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { usePendingStore } from '../store'
import { useToastStore } from '@/features/toast'
import { useBookmarkStore } from '@/features/bookmarks'
import { confirmPending } from '../db'
import { groupIdOf } from '@/shared/db'
import { MSG, broadcast } from '@/shared/messages'
import { PendingCard } from './PendingCard'
import { Button } from '@/shared/ui/button'

const MAX_PENDING = 10

/**
 * 页头里的「待确认」入口：有待确认项时显示按钮，点开在下方展开面板。
 * 不再常驻浮在内容区右上角（会压住页头标题行的「内容类型」和卡片）。
 */
export function PendingPanel() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const pending = usePendingStore((s) => s.pending)
  const removePending = usePendingStore((s) => s.removePending)
  const renamePending = usePendingStore((s) => s.renamePending)
  const hydratePending = usePendingStore((s) => s.hydratePending)
  const pushToast = useToastStore((s) => s.pushToast)

  const handleConfirm = async (id: string) => {
    try {
      // 归入"当前活动文件夹"。activeFolderId === 'all' 视为未分类。
      const scope = useBookmarkStore.getState().activeFolderId
      const groupId = groupIdOf(scope)
      const folderId = scope === 'all' || groupId ? null : scope
      const bookmark = await confirmPending(id, folderId, groupId)
      await hydratePending()
      // 本地 hydrate（chrome.runtime.sendMessage 不会回流到当前 newtab）
      await useBookmarkStore.getState().hydrate()
      // 广播给其它打开的 newtab
      broadcast({ type: MSG.bookmarkAdded, payload: { id: bookmark.id } })
      broadcast({ type: MSG.pendingRemoved, payload: { id } })
      pushToast('success', '已归入收藏库', 'pending-confirm')
    } catch (e) {
      pushToast('error', `归入失败：${(e as Error).message}`, 'pending-confirm-fail')
    }
  }

  const expanded = open && pending.length > 0

  // 点面板外或按 Esc 收起
  useEffect(() => {
    if (!expanded) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [expanded])

  if (pending.length === 0) return null

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="outline"
        aria-label={`待确认收藏 ${pending.length} 条`}
        aria-expanded={expanded}
        onClick={() => setOpen((v) => !v)}
        className="pr-[8px]"
      >
        待确认
        <span className="rounded-full bg-[var(--mt-accent)] px-[6px] text-[11px] leading-[18px] text-[var(--mt-accent-fg)]">{pending.length}</span>
      </Button>
    <AnimatePresence>
      {expanded && (
        <motion.aside
          key="pending-panel"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
          aria-label="待确认收藏面板"
          className="glass-solid glass-border"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 320,
            maxHeight: 'calc(100vh - 160px)',
            borderRadius: 'var(--mt-radius-2xl)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <header
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--mt-border-divider)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span
              style={{
                fontSize: 14,
                fontWeight: 500,
                color: 'var(--mt-text-strong)',
              }}
            >
              待确认
            </span>
            <span
              style={{
                fontSize: 11,
                color: 'var(--mt-text-muted)',
                background: 'var(--mt-bg-secondary)',
                padding: '2px 8px',
                borderRadius: 'var(--mt-radius-pill)',
              }}
            >
              {pending.length} / {MAX_PENDING}
            </span>
          </header>

          <div
            style={{
              padding: 8,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              overflowY: 'auto',
            }}
          >
            {pending.map((p) => (
              <PendingCard
                key={p.id}
                item={p}
                onRename={renamePending}
                onDelete={removePending}
                onConfirm={handleConfirm}
              />
            ))}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
    </div>
  )
}
