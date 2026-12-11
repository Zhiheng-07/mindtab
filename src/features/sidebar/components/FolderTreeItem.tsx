// Inline legacy folder tree. Group changes never flatten or move existing folders.
import { useState } from 'react'
import type { Folder } from '@/shared/db'
import { IconChevronRight } from '@/shared/ui/icons'
import { FolderItem } from './FolderItem'

interface Props {
  folder: Folder
  counts: Record<string, number>
  childrenOf: (id: string) => Folder[]
  active: string | null
  onSelect: (id: string) => void
  onRename: (id: string, label: string) => void
  onDelete: (id: string, label: string) => void
  query: string
  path?: string[]
}

export function FolderTreeItem({ folder, childrenOf, counts, active, onSelect, onRename, onDelete, query, path = [] }: Props) {
  const [open, setOpen] = useState(true)
  const kids = childrenOf(folder.id).filter((f) => f.id !== folder.id && !path.includes(f.id))
  const pathNext = [...path, folder.id]
  const expanded = open || Boolean(query)
  return (
    <div className="min-w-0" // 子级比父级名称再缩进 12：父行有 24 的展开箭头位，所以子级整体左移 24 + 12
      style={{ marginLeft: path.length ? 36 : 0 }}>
      <div className="flex items-center">
        {kids.length > 0 && (
          <button type="button" aria-expanded={expanded} aria-label={`${expanded ? '折叠' : '展开'} ${folder.name}`}
            className="flex size-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-muted-foreground hover:bg-muted"
            onClick={() => setOpen((v) => !v)}>
            <IconChevronRight size={12} className={expanded ? 'rotate-90' : ''} />
          </button>
        )}
        <FolderItem label={folder.name} count={counts[folder.id] ?? 0} active={active === folder.id}
          droppable droppableId={`folder:${folder.id}`} withMenu onClick={() => onSelect(folder.id)}
          onRename={() => onRename(folder.id, folder.name)} onDelete={() => onDelete(folder.id, folder.name)} />
      </div>
      {expanded && kids.map((kid) => (
        <FolderTreeItem key={kid.id} folder={kid} childrenOf={childrenOf} counts={counts} active={active} onSelect={onSelect}
          onRename={onRename} onDelete={onDelete} query={query} path={pathNext} />
      ))}
    </div>
  )
}
