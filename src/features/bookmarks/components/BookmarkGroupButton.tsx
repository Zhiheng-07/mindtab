import { FolderPlus } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export function BookmarkGroupButton({ title, onSelect, className }: {
  title: string
  onSelect: (trigger: HTMLButtonElement) => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={`管理分组：${title}`}
      aria-haspopup="dialog"
      title="加入或移出分组"
      className={cn(
        'grid size-[24px] shrink-0 cursor-pointer place-items-center rounded-[8px] border border-border bg-background text-foreground pointer-events-none opacity-0 transition-opacity',
        'group-hover/bookmark:pointer-events-auto group-hover/bookmark:opacity-100 group-focus-within/bookmark:pointer-events-auto group-focus-within/bookmark:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring [@media(any-pointer:coarse)]:pointer-events-auto [@media(any-pointer:coarse)]:opacity-100',
        className,
      )}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); onSelect(e.currentTarget) }}
    >
      <FolderPlus aria-hidden="true" size={14} />
    </button>
  )
}
