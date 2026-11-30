import { useEffect, useRef, useState } from 'react'
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Bookmark } from '@/shared/db'
import { IconPlus } from '@/shared/ui/icons'
import { CARD_GRID_GAP, CARD_MIN_HEIGHT, CARD_RADIUS } from '@/shared/ui/cardMetrics'
import { BookmarkCard } from './BookmarkCard'
import { Button } from '@/shared/ui/button'

const PAGE_SIZE = 20

interface Props {
  items: Bookmark[]
  loading: boolean
  /** 'all' 时是真正的空库；其他值时空态意味着"该分类下无内容" */
  isFiltered: boolean
  scoped: boolean
  onOpen: (item: Bookmark) => void
  onTogglePin: (id: string) => void
  onDelete: (id: string) => void
  onGroup: (id: string, trigger?: HTMLButtonElement) => void
  onAddUrl: () => void
}

export function BookmarkGrid({
  items,
  loading,
  isFiltered,
  scoped,
  onOpen,
  onTogglePin,
  onDelete,
  onGroup,
  onAddUrl,
}: Props) {
  const [visible, setVisible] = useState(PAGE_SIZE)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // 列表变了重置可见数量（渲染期间调整状态，替代 effect 重置）
  const [prevCount, setPrevCount] = useState(items.length)
  if (prevCount !== items.length) {
    setPrevCount(items.length)
    setVisible(PAGE_SIZE)
  }

  useEffect(() => {
    if (!sentinelRef.current) return
    const ob = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible((v) => Math.min(v + PAGE_SIZE, items.length))
        }
      },
      { rootMargin: '300px' },
    )
    ob.observe(sentinelRef.current)
    return () => ob.disconnect()
  }, [items.length])

  if (!loading && items.length === 0) {
    return isFiltered || scoped ? <FilteredEmpty scoped={scoped && !isFiltered} /> : <EmptyState onAddUrl={onAddUrl} />
  }

  const show = items.slice(0, visible)

  return (
    <div>
      <SortableContext items={show.map((b) => b.id)} strategy={rectSortingStrategy}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            columnGap: CARD_GRID_GAP,
            rowGap: CARD_GRID_GAP,
            alignItems: 'start',
            gridAutoRows: `minmax(${CARD_MIN_HEIGHT}px, auto)`,
          }}
        >
          {show.map((b) => (
            <SortableBookmarkCard
              key={b.id}
              item={b}
              onOpen={onOpen}
              onTogglePin={onTogglePin}
              onDelete={onDelete}
              onGroup={onGroup}
            />
          ))}
          <AddCard onClick={onAddUrl} />
        </div>
      </SortableContext>
      <div ref={sentinelRef} style={{ height: 1 }} />
    </div>
  )
}

function SortableBookmarkCard({
  item,
  onOpen,
  onTogglePin,
  onDelete,
  onGroup,
}: {
  item: Bookmark
  onOpen: (item: Bookmark) => void
  onTogglePin: (id: string) => void
  onDelete: (id: string) => void
  onGroup: (id: string, trigger?: HTMLButtonElement) => void
}) {
  const {
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    transition: { duration: 10, easing: 'linear' },
  })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? undefined,
        opacity: isDragging ? 0 : 1,
        zIndex: isDragging ? 10 : undefined,
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      <BookmarkCard
        item={item}
        onOpen={onOpen}
        onTogglePin={onTogglePin}
        onDelete={onDelete}
        onGroup={onGroup}
      />
    </div>
  )
}

function AddCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="添加网址"
      style={{
        minHeight: CARD_MIN_HEIGHT,
        height: '100%',
        background: 'var(--mt-glass-bg)',
        backdropFilter: 'var(--mt-glass-blur)',
        WebkitBackdropFilter: 'var(--mt-glass-blur)',
        boxShadow: 'var(--mt-glass-shadow)',
        border: '1px dashed var(--mt-border)',
        borderRadius: CARD_RADIUS,
        color: 'var(--mt-text-muted)',
        cursor: 'pointer',
        fontSize: 14,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        transition: 'border-color 120ms ease, color 120ms ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--mt-border-hover)'
        e.currentTarget.style.color = 'var(--mt-text-primary)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--mt-border)'
        e.currentTarget.style.color = 'var(--mt-text-muted)'
      }}
    >
      <IconPlus size={16} />
      <span>添加网址</span>
    </button>
  )
}

function FilteredEmpty({ scoped }: { scoped: boolean }) {
  return (
    <div
      style={{
        padding: '48px 0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        color: 'var(--mt-text-muted)',
      }}
    >
      <div style={{ fontSize: 14 }}>{scoped ? '当前分组暂无收藏' : '该类型下暂无内容'}</div>
      <div style={{ fontSize: 12, color: 'var(--mt-text-placeholder)' }}>
        {scoped ? '从「全部」拖入收藏，或使用书签卡片上的分组按钮。' : '内容类型来自 AI 索引。'}
      </div>
    </div>
  )
}

function EmptyState({ onAddUrl }: { onAddUrl: () => void }) {
  return (
    <div
      style={{
        padding: '64px 0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        color: 'var(--mt-text-muted)',
      }}
    >
      <div style={{ fontSize: 14 }}>暂无收藏</div>
      <div style={{ fontSize: 12, color: 'var(--mt-text-placeholder)', textAlign: 'center', lineHeight: 1.5 }}>
        点击 MindTab 扩展图标，或在网页上右键选择 MindTab<br />
        即可收藏当前网址
      </div>
      <Button onClick={onAddUrl}>添加网址</Button>
    </div>
  )
}
