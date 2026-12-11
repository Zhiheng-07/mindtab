import { useEffect, useMemo, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { AnimatePresence, motion } from 'motion/react'
import { LottieMenuIcon } from './LottieMenuIcon'
import { IconPlus, IconSearch, IconDownload, IconTrash2 } from '@/shared/ui/icons'
import { ScrollArea } from '@/shared/ui/scroll-area'
import { Separator } from '@/shared/ui/separator'
import { useConfirm } from '@/shared/ui/useConfirm'
import {
  countByFolder,
  useBookmarkStore,
  type FolderScope,
} from '@/features/bookmarks'
import { useToastStore } from '@/features/toast'
import { useThemeStore } from '@/features/theme'
import logoDark from '@/assets/logo-dark.svg'
import logoLight from '@/assets/logo-light.svg'
import { useImport } from '../hooks/useImport'
import { describeImportResult } from '../lib/importer'
import { groupScope, type Folder } from '@/shared/db'
import { GROUP_LIMIT, type GroupActions } from '@/features/groups'
import { broadcast, MSG } from '@/shared/messages'
import { Input } from '@/shared/ui/input'
import { deleteEmptyFolders } from '../db'
import { FolderItem } from './FolderItem'
import { FolderTreeItem } from './FolderTreeItem'
import { RenameFolderModal } from './RenameFolderModal'

export const SIDEBAR_WIDTH = 220

interface Props {
  open: boolean
  onClose: () => void
  overlay: boolean
  groupActions: GroupActions
}

export function Sidebar({ open, onClose, overlay, groupActions }: Props) {
  const groups = useBookmarkStore((s) => s.groups)
  const folders = useBookmarkStore((s) => s.folders)
  const bookmarks = useBookmarkStore((s) => s.bookmarks)
  const activeFolderId = useBookmarkStore((s) => s.activeFolderId)
  // 库被占用 / 读取失败：只留「全部收藏」，不引导导入、清理或建分组
  const libraryReady = useBookmarkStore((s) => s.dbStatus) === 'ok'
  const setActiveFolder = useBookmarkStore((s) => s.setActiveFolder)
  const renameFolder = useBookmarkStore((s) => s.renameFolder)
  const removeFolder = useBookmarkStore((s) => s.removeFolder)
  const pushToast = useToastStore((s) => s.pushToast)
  const effectiveTheme = useThemeStore((s) => s.effective)

  const counts = useMemo(() => countByFolder(bookmarks, folders), [bookmarks, folders])
  const fileRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null)
  const confirm = useConfirm()
  const { run, running, progress } = useImport()

  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, Folder[]>()
    const ids = new Set(folders.map((f) => f.id))
    for (const f of folders) {
      const key = f.parentId && ids.has(f.parentId) && f.parentId !== f.id ? f.parentId : null
      const list = map.get(key) ?? []
      list.push(f)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.order - b.order)
    }
    return map
  }, [folders])

  const term = query.trim().toLocaleLowerCase()
  const folderMap = new Map(folders.map((f) => [f.id, f]))
  const matchingFolders = new Set<string>()
  if (term) {
    for (const f of folders) {
      if (!f.name.toLocaleLowerCase().includes(term)) continue
      for (let cur: Folder | undefined = f; cur && !matchingFolders.has(cur.id); cur = cur.parentId ? folderMap.get(cur.parentId) : undefined) {
        matchingFolders.add(cur.id)
      }
    }
  }
  const childrenOf = (id: string | null) => (childrenByParent.get(id) ?? []).filter((f) => !term || matchingFolders.has(f.id))
  const topLevel = childrenOf(null)
  const shownGroups = groups.filter((g) => !term || g.name.toLocaleLowerCase().includes(term))
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const b of bookmarks) for (const id of b.groupIds ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
    return counts
  }, [bookmarks])
  const hasScopes = Boolean(groups.length || folders.length)

  const handlePick = (f: FolderScope) => {
    setActiveFolder(f)
    if (overlay) onClose()
  }

  useEffect(() => {
    if (!open || !overlay) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role=dialog], [role=alertdialog], [role=menu]')) onClose()
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [open, onClose, overlay])

  const handleRename = (id: string, oldName: string) => {
    setRenameTarget({ id, name: oldName })
  }

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: `删除文件夹「${name}」？`,
      description: '其中的书签会移到「未分类」，子文件夹会保留并移至上一级。',
      confirmText: '删除',
      danger: true,
    })
    if (!ok) return
    try {
      await removeFolder(id)
      broadcast({ type: MSG.homeChanged })
      pushToast('success', '已删除', 'sidebar-delete')
    } catch (e) {
      pushToast('error', `删除失败：${(e as Error).message}`, 'sidebar-delete-fail')
    }
  }

  const handleImport = async (file: File) => {
    const text = await file.text()
    const result = await run(text)
    const msg = describeImportResult(result)
    pushToast(msg.level, msg.text, 'import-html')
  }

  return (
    <>
      <AnimatePresence>
        {open && overlay && (
          // 窄窗浮层：遮罩盖住内容与底部搜索框，点遮罩收起（见视觉终稿 11）
          <motion.div
            key="sidebar-scrim"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[105] bg-[var(--mt-overlay)]"
            onClick={onClose}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.aside
            aria-label="分组侧栏"
            key="sidebar"
            initial={false}
            animate={{ x: 0 }}
            exit={{ x: -SIDEBAR_WIDTH, visibility: 'hidden' }}
            transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
            className={`glass-solid glass-border fixed top-0 left-0 bottom-0 flex flex-col ${overlay ? 'z-[110]' : 'z-50'}`}
            style={{ width: SIDEBAR_WIDTH }}
          >
            {/* Header */}
            <div className="flex items-center gap-2 px-3 py-3">
              <img
                src={effectiveTheme === 'dark' ? logoLight : logoDark}
                alt="MindTab"
                className="w-7 h-7"
              />
              <span className="flex-1 text-[14px] font-semibold">MindTab</span>
              <button
                aria-label="收起侧导栏"
                onClick={onClose}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <LottieMenuIcon open={open} size={18} />
              </button>
            </div>

            {libraryReady && <div className="flex min-h-9 items-center justify-between px-4">
              <h2 className="text-[11px] font-medium text-[var(--mt-text-placeholder)]">分组</h2>
              {hasScopes && <CreateGroupButton disabled={groups.length >= GROUP_LIMIT} onClick={() => groupActions.create()} />}
            </div>}
            {libraryReady && hasScopes && (
              <div className="relative mb-2 px-4">
                <IconSearch size={14} className="pointer-events-none absolute left-7 top-2.5 text-muted-foreground" />
                <Input aria-label="查找分组" placeholder="查找分组" value={query} onChange={(e) => setQuery(e.target.value)} className="h-[32px] pl-[32px] text-[12px]" />
              </div>
            )}
            <ScrollArea className="min-h-0 flex-1">
              <nav aria-label="全部分组" className="flex flex-col gap-0.5 p-2 pt-0">
                <FolderItem label="全部收藏" count={libraryReady ? counts.all : '—'} active={activeFolderId === 'all'} onClick={() => handlePick('all')} />
                {libraryReady && <>
                {shownGroups.map((g) => (
                  <FolderItem key={g.id} label={g.name} count={groupCounts.get(g.id) ?? 0} active={activeFolderId === groupScope(g.id)}
                    droppable droppableId={`side-group:${g.id}`} drop={{ kind: 'group', id: g.id }} withMenu
                    onClick={() => handlePick(groupScope(g.id))} onRename={() => groupActions.rename(g)} onDelete={() => void groupActions.remove(g)} />
                ))}
                {topLevel.map((f) => (
                  <FolderTreeItem key={f.id} folder={f} counts={counts.byFolder} childrenOf={childrenOf} active={activeFolderId}
                    onSelect={handlePick} onRename={handleRename} onDelete={handleDelete} query={term} />
                ))}
                {(!term && (folders.length > 0 && counts.unfiled > 0 || activeFolderId === null)) && (
                  <FolderItem label="未分类" count={counts.unfiled} active={activeFolderId === null} droppable droppableId="folder:" onClick={() => handlePick(null)} />
                )}
                {term && !shownGroups.length && !topLevel.length && (
                  <p className="px-[8px] py-[8px] text-[12px] text-muted-foreground">没有匹配的分组</p>
                )}
                {!hasScopes && (
                  <div className="px-[8px] pt-[8px] text-[12px] text-muted-foreground">
                    <p className="mb-1">还没有分组</p>
                    <CreateGroupButton onClick={() => groupActions.create()} />
                  </div>
                )}
                </>}
              </nav>
            </ScrollArea>

            {/* Tools remain fixed outside the scrolling list. */}
            {libraryReady && <div className="flex shrink-0 flex-col gap-0.5 border-t border-border p-2">
              <FooterAction onClick={() => fileRef.current?.click()} disabled={running}>
                <IconDownload size={14} />
                {running
                  ? `导入中… ${progress?.written ?? 0}/${progress?.total ?? '?'}`
                  : '导入书签 HTML'}
              </FooterAction>
              <FooterAction disabled={running} onClick={async () => {
                try {
                  const n = await deleteEmptyFolders()
                  if (n > 0) {
                    await useBookmarkStore.getState().hydrate()
                    broadcast({ type: MSG.homeChanged })
                    pushToast('success', `已清理 ${n} 个空文件夹`, 'folder-clean')
                  } else {
                    pushToast('info', '没有空文件夹', 'folder-clean-none')
                  }
                } catch (error) {
                  pushToast('error', `清理失败：${(error as Error).message}`, 'folder-clean-fail')
                }
              }}>
                <IconTrash2 size={14} /> 清理空文件夹
              </FooterAction>
              <input
                ref={fileRef}
                type="file"
                accept=".html,.htm,text/html"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void handleImport(f).catch((error: Error) => pushToast('error', `导入失败：${error.message}`, 'import-failed'))
                  e.target.value = ''
                }}
              />
            </div>}
          </motion.aside>
        )}
      </AnimatePresence>
      <RenameFolderModal
        open={renameTarget !== null}
        initial={renameTarget?.name ?? ''}
        onClose={() => setRenameTarget(null)}
        onSubmit={async (name) => {
          if (!renameTarget) return
          try {
            await renameFolder(renameTarget.id, name)
            broadcast({ type: MSG.homeChanged })
          } catch (e) {
            pushToast('error', `重命名失败：${(e as Error).message}`, 'folder-rename-fail')
          }
        }}
      />
    </>
  )
}

// 让 Separator 在树状结构里可用
export { Separator as SidebarSeparator }

/* Footer 操作按钮 — 对齐 FolderTreeItem（padding 12px, gap 8, font 13） */
function FooterAction({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: '8px 12px',
        borderRadius: 'var(--mt-radius-md)',
        border: 'none',
        background: hovered ? 'var(--mt-surface-hover)' : 'transparent',
        color: 'var(--mt-text-secondary)',
        fontSize: 13,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'background 120ms ease',
      }}
    >
      {children}
    </button>
  )
}

function CreateGroupButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'side-create-group', disabled, data: { scopeDrop: { kind: 'create' } } })
  return (
    <button ref={setNodeRef} type="button" onClick={onClick} disabled={disabled}
      className={`flex h-[28px] items-center gap-[4px] rounded-[8px] px-[6px] text-[12px] text-muted-foreground hover:bg-muted disabled:opacity-50 ${isOver ? 'ring-1 ring-current' : ''}`}>
      <IconPlus size={13} /> 新建分组
    </button>
  )
}
