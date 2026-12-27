import { useEffect, useMemo, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useBookmarkStore } from '@/features/bookmarks'
import { GROUP_LIMIT, splitQuickScopes, type GroupActions } from '@/features/groups'
import { groupScope, type Folder } from '@/shared/db'
import type { ScopeDrop } from '@/shared/dnd'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { IconChevronDown, IconPlus } from '@/shared/ui/icons'
import { cn } from '@/shared/lib/utils'

type QuickScope = { id: string; label: string; depth: number; drop: ScopeDrop }

export function GroupQuickBar({ groupActions }: { groupActions: GroupActions }) {
  const groups = useBookmarkStore((s) => s.groups)
  const folders = useBookmarkStore((s) => s.folders)
  const active = useBookmarkStore((s) => s.activeFolderId)
  const pick = useBookmarkStore((s) => s.setActiveFolder)
  const root = useRef<HTMLElement>(null)
  const [capacity, setCapacity] = useState(0)
  const entries = useMemo(() => {
    const ordered = [...folders].sort((a, b) => a.order - b.order)
    const map = new Map<string | null, Folder[]>()
    const ids = new Set(ordered.map((f) => f.id))
    for (const f of ordered) {
      const key = f.parentId && ids.has(f.parentId) && f.parentId !== f.id ? f.parentId : null
      map.set(key, [...(map.get(key) ?? []), f])
    }
    const all: QuickScope[] = groups.map((g) => ({ id: groupScope(g.id), label: g.name, depth: 0, drop: { kind: 'group', id: g.id } }))
    const seen = new Set<string>()
    const add = (f: Folder, depth: number) => {
      if (seen.has(f.id)) return
      seen.add(f.id)
      all.push({ id: f.id, label: f.name, depth, drop: { kind: 'folder', id: f.id } })
      for (const child of map.get(f.id) ?? []) add(child, depth + 1)
    }
    for (const f of map.get(null) ?? []) add(f, 0)
    for (const f of ordered) add(f, 0)
    return all
  }, [groups, folders])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      // 预留「全部」「更多」「添加」及间距约 240；每个直显项按最长 96 + 间距 24 的常见宽度约 112 估算，长名单行省略
      setCapacity(Math.max(0, Math.min(4, Math.floor((entry.contentRect.width - 240) / 112))))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { visible, overflow } = splitQuickScopes(entries, active, capacity, entries.filter((item) => item.depth === 0))
  const activeInOverflow = overflow.some((item) => item.id === active)
  const canAdd = groups.length < GROUP_LIMIT

  return (
    <nav ref={root} aria-label="快速切换分组" className="flex min-w-[154px] flex-1 items-center gap-[24px]">
      <button type="button" className={quickClass(active === 'all')} aria-current={active === 'all' ? 'true' : undefined} onClick={() => pick('all')}>全部</button>
      {visible.map((item) => (
        <QuickButton key={item.id} item={item} selected={active === item.id} onPick={() => pick(item.id)} />
      ))}
      {overflow.length > 0 && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`更多分组，${overflow.length} 项`} aria-current={activeInOverflow ? 'true' : undefined}
              className={cn(QUICK_CONTROL, 'text-[var(--mt-text-primary)]', activeInOverflow && 'bg-[var(--mt-surface-active)]')}>
              <IconChevronDown size={14} />
              更多 <span className="hidden min-[390px]:inline">· {overflow.length}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-[min(50vh,320px)] min-w-[240px] overflow-y-auto">
            {overflow.map((item) => (
              <DropdownMenuItem key={item.id} aria-current={active === item.id ? 'true' : undefined} onSelect={() => pick(item.id)}>
                <span className="max-w-56 truncate" style={{ paddingLeft: Math.min(item.depth, 6) * 10 }} title={item.label}>{item.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <QuickAdd disabled={!canAdd} onClick={() => groupActions.create()} />
    </nav>
  )
}

// 规格（docs/DESIGN.md「筛选栏」）：Tab 13px、间距 24，选中 500 + 2px 下划线；更多 / 添加为高 32 的描边按钮
const quickClass = (selected: boolean) => cn(
  'text-halo h-[34px] min-w-0 max-w-[96px] shrink-0 truncate border-b-2 border-transparent text-[13px] text-muted-foreground hover:text-foreground',
  selected && 'border-b-foreground font-medium text-foreground',
)

const QUICK_CONTROL = 'flex h-[32px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[12px] border border-[var(--mt-border)] px-[12px] text-[13px] transition-colors hover:bg-[var(--mt-surface-hover)]'

function QuickButton({ item, selected, onPick }: { item: QuickScope; selected: boolean; onPick: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `quick:${item.id}`, data: { scopeDrop: item.drop } })
  return (
    <button ref={setNodeRef} type="button" title={item.label} data-quick-scope={item.id}
      aria-current={selected ? 'true' : undefined} className={cn(quickClass(selected), isOver && 'rounded-[8px] bg-[var(--mt-surface-hover)] ring-1 ring-current')} onClick={onPick}>
      {item.label}
    </button>
  )
}

function QuickAdd({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'quick-create-group', disabled, data: { scopeDrop: { kind: 'create' } } })
  return (
    <button ref={setNodeRef} type="button" className={cn(QUICK_CONTROL, 'text-[var(--mt-text-muted)] disabled:opacity-50', isOver && 'ring-1 ring-current')}
      aria-label="添加分组" title={disabled ? `已达 ${GROUP_LIMIT} 个自定义分组上限` : '添加分组'} disabled={disabled} onClick={onClick}>
      <IconPlus size={14} /> 添加
    </button>
  )
}
