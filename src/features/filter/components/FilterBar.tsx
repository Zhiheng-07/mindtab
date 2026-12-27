import { useEffect, useMemo, useRef, useState } from 'react'
import { Segmented } from '@/shared/ui/segmented'
import { Button } from '@/shared/ui/button'
import { IconChevronDown } from '@/shared/ui/icons'
import { scopeKey } from '@/shared/db'
import { makeScopePredicate, useBookmarkStore, type ContentTypeFilter, type SortKey } from '@/features/bookmarks'
import type { GroupActions } from '@/features/groups'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { GroupQuickBar } from './GroupQuickBar'

/** 页头高度：筛选栏吸顶位置 */
const HEADER_HEIGHT = 56

const ALL_TYPES: ContentTypeFilter[] = ['all','文章','视频','工具','文档','其他']

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'recent', label: '最近打开' },
  { value: 'manual', label: '手动' },
  { value: 'oldest', label: '最早收藏' },
  { value: 'alpha', label: '字母' },
]

export function FilterBar({ groupActions }: { groupActions: GroupActions }) {
  const sort = useBookmarkStore((s) => s.sort)
  const setSort = useBookmarkStore((s) => s.setSort)
  // 静止时透明（露出壁纸，见视觉终稿 01）；滚到页头下方吸顶后才加实底，与页头连成一体
  const ref = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      const top = ref.current?.getBoundingClientRect().top
      setStuck(window.scrollY > 0 && top !== undefined && top <= HEADER_HEIGHT)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return (
    <div ref={ref} className={`sticky top-[56px] z-30 -mx-[8px] mb-[16px] flex flex-wrap items-center gap-x-[16px] gap-y-[4px] rounded-[12px] px-[8px] py-[6px] transition-[background-color,box-shadow] duration-200 ${stuck ? 'glass-solid' : ''}`}>
      <GroupQuickBar groupActions={groupActions} />
      <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-[8px] max-[470px]:basis-full">
        <ContentTypeMenu />
        <Segmented aria-label="排序方式" glass value={sort} options={SORT_OPTIONS} onChange={setSort} />
      </div>
    </div>
  )
}

function ContentTypeMenu() {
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
        <Button variant="outline" className="glass bg-[var(--mt-glass-bg)]" aria-label="按内容类型筛选"><IconChevronDown size={14} />{filter === 'all' ? '内容类型' : filter}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={filter} onValueChange={(v) => setFilter(v as ContentTypeFilter)}>
          {types.map((type) => <DropdownMenuRadioItem key={type} value={type}>{type === 'all' ? '全部类型' : type}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
