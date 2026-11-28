import { useEffect, useMemo, useRef, useState } from 'react'
import { scopeKey } from '@/shared/db'
import { makeScopePredicate, useBookmarkStore, type ContentTypeFilter, type SortKey } from '@/features/bookmarks'
import type { GroupActions } from '@/features/groups'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { GroupQuickBar } from './GroupQuickBar'

const ALL_TYPES: ContentTypeFilter[] = ['all','文章','视频','工具','文档','其他']

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'recent', label: '最近打开' },
  { key: 'manual', label: '手动' },
  { key: 'oldest', label: '最早收藏' },
  { key: 'alpha', label: '字母' },
]

export function FilterBar({ groupActions }: { groupActions: GroupActions }) {
  const sort = useBookmarkStore((s) => s.sort)
  const setSort = useBookmarkStore((s) => s.setSort)
  return (
    <div className="sticky top-[56px] z-30 -mx-1 mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-1 py-1.5 glass-solid">
      <GroupQuickBar groupActions={groupActions} />
      <div className="ml-auto max-w-full shrink-0 max-[470px]:basis-full max-[470px]:flex max-[470px]:justify-end"><SegmentGroup items={SORT_OPTIONS} activeKey={sort} onSelect={setSort} /></div>
    </div>
  )
}

export function ContentTypeMenu() {
  const { bookmarks, folders, activeFolderId, filter, setFilter } = useBookmarkStore()
  const types = useMemo(() => {
    const inside = makeScopePredicate(activeFolderId, folders)
    const pinKey = scopeKey(activeFolderId)
    const available = new Set(bookmarks.filter((b) => inside(b) && !b.pinnedIn?.includes(pinKey)).map((b) => b.contentType))
    return ALL_TYPES.filter((type) => type === 'all' || available.has(type))
  }, [activeFolderId, bookmarks, folders])
  useEffect(() => {
    if (!types.includes(filter)) setFilter('all')
  }, [types, filter, setFilter])
  if (types.length < 2) return null
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="按内容类型筛选" className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted">{filter === 'all' ? '内容类型' : filter}</button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={filter} onValueChange={(v) => setFilter(v as ContentTypeFilter)}>
          {types.map((type) => <DropdownMenuRadioItem key={type} value={type}>{type === 'all' ? '全部类型' : type}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/* ── 右侧：分段控制器（弱化层级） ── */

function SegmentGroup<T extends string>({
  items,
  activeKey,
  onSelect,
}: {
  items: { key: T; label: string }[]
  activeKey: T
  onSelect: (key: T) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [pill, setPill] = useState({ left: 0, width: 0 })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = itemRefs.current.get(activeKey)
    const container = containerRef.current
    if (!el || !container) return

    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    setPill({
      left: elRect.left - containerRect.left,
      width: elRect.width,
    })

    if (!ready) {
      requestAnimationFrame(() => setReady(true))
    }
  }, [activeKey, ready])

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        borderRadius: 8,
        border: '1px solid var(--mt-border)',
        padding: 3,
        background: 'transparent',
      }}
    >
      {/* 滑动背景 pill */}
      <span
        style={{
          position: 'absolute',
          top: 3,
          bottom: 3,
          left: pill.left,
          width: pill.width,
          borderRadius: 5,
          background: 'var(--mt-glass-bg-hover)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          transition: ready
            ? 'left 280ms cubic-bezier(0.4, 0, 0.2, 1), width 280ms cubic-bezier(0.4, 0, 0.2, 1)'
            : 'none',
        }}
      />

      {items.map((item) => (
        <button
          key={item.key}
          ref={(el) => {
            if (el) itemRefs.current.set(item.key, el)
          }}
          aria-pressed={item.key === activeKey}
          onClick={() => onSelect(item.key)}
          style={{
            position: 'relative',
            whiteSpace: 'nowrap',
            zIndex: 1,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: '3px 10px',
            fontSize: 11,
            fontWeight: activeKey === item.key ? 500 : 400,
            color: activeKey === item.key ? 'var(--mt-text-primary)' : 'var(--mt-text-muted)',
            transition: 'color 280ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          onMouseEnter={(e) => {
            if (activeKey !== item.key) {
              e.currentTarget.style.color = 'var(--mt-text-primary)'
            }
          }}
          onMouseLeave={(e) => {
            if (activeKey !== item.key) {
              e.currentTarget.style.color = 'var(--mt-text-muted)'
            }
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
