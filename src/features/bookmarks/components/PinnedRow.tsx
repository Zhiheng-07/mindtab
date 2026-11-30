import { useState } from 'react'
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Bookmark } from '@/shared/db'
import { ContextMenu, type ContextMenuItem } from '@/shared/ui/ContextMenu'
import { Favicon } from '@/shared/ui/Favicon'

import { BookmarkGroupButton } from './BookmarkGroupButton'

interface Props {
  items: Bookmark[]
  onOpen: (item: Bookmark) => void
  onTogglePin: (id: string) => void
  onDelete: (id: string) => void
  onGroup: (id: string, trigger?: HTMLButtonElement) => void
}

export function PinnedRow({ items, onOpen, onTogglePin, onDelete, onGroup }: Props) {
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)

  if (items.length === 0) return null

  const target = items.find((b) => b.id === menu?.id)
  const menuItems: ContextMenuItem[] = target
    ? [
        { key: 'unpin', label: '取消置顶', onSelect: () => onTogglePin(target.id) },
        { key: 'group', label: '加入或移出分组', onSelect: () => onGroup(target.id) },
        { key: 'del', label: '删除', danger: true, onSelect: () => onDelete(target.id) },
      ]
    : []

  return (
    <>
      <SortableContext items={items.map((b) => b.id)} strategy={rectSortingStrategy}>
        <div
          aria-label="置顶书签"
          style={{
            display: 'grid',
            // 固定列宽（约 140 一列，1440 宽时 7 列，与线上和视觉终稿一致）；auto-fill 保留空列，少量置顶时不会被拉散
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 120px), 1fr))',
            rowGap: 20,
            columnGap: 12,
            padding: '8px 0 36px',
            justifyItems: 'center',
          }}
        >
          {items.map((b) => (
            <SortablePinnedItem
              key={b.id}
              item={b}
              onOpen={() => onOpen(b)}
              onGroup={(trigger) => onGroup(b.id, trigger)}
              onContext={(x, y) => setMenu({ id: b.id, x, y })}
            />
          ))}
        </div>
      </SortableContext>

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  )
}

function SortablePinnedItem({
  item,
  onOpen,
  onContext,
  onGroup,
}: {
  item: Bookmark
  onOpen: () => void
  onContext: (x: number, y: number) => void
  onGroup: (trigger: HTMLButtonElement) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    transition: { duration: 10, easing: 'linear' },
  })

  const [hovered, setHovered] = useState(false)

  return (
    <div className="group/bookmark relative" ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? undefined,
        opacity: isDragging ? 0 : 1,
        zIndex: isDragging ? 10 : undefined,
      }}>
      <button
        {...attributes}
        {...listeners}
        onClick={onOpen}
        onContextMenu={(e) => {
          e.preventDefault()
          onContext(e.clientX, e.clientY)
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={item.title}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          width: 72,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <span
          style={{
            border: '1px solid var(--mt-border)',
            width: 48,
            height: 48,
            borderRadius: 'var(--mt-radius-pill)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            color: 'var(--mt-text-muted)',
            fontWeight: 500,
            background: hovered ? 'var(--mt-glass-bg-hover)' : 'var(--mt-glass-bg)',
            backdropFilter: 'var(--mt-glass-blur)',
            borderColor: hovered ? 'var(--mt-pinned-border-hover)' : undefined,
            transition: 'background 280ms cubic-bezier(0.4, 0, 0.2, 1), border-color 280ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        >
          <Favicon src={item.favicon} domain={item.domain} title={item.title} size={30} rounded />
        </span>
        <span
          style={{
            fontSize: 12,
            color: 'var(--mt-text-secondary)',
            textShadow: 'var(--mt-text-halo)',
            maxWidth: 72,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.title || item.domain}
        </span>
      </button>
      <BookmarkGroupButton title={item.title || item.domain} onSelect={onGroup}
        className="absolute -top-1 -right-1" />
    </div>
  )
}
