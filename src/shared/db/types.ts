// MindTab 本地数据库的领域类型
// 各对象仓库共用这里的类型定义。

export type IndexStatus = 'indexing' | 'pending' | 'done'

export interface Bookmark {
  id: string
  url: string
  title: string
  favicon: string
  domain: string
  summary: string
  tags: string[]
  contentType: string
  folderId: string | null
  groupIds?: string[]
  pinnedIn: string[]
  createdAt: number
  lastOpenedAt: number
  indexStatus: IndexStatus
  order: number
}

export interface PendingBookmark {
  id: string
  url: string
  title: string
  favicon: string
  domain: string
  summary: string
  tags: string[]
  contentType: string
  createdAt: number
  indexStatus: IndexStatus
}

export interface Folder {
  id: string
  name: string
  parentId: string | null
  order: number
  createdAt: number
}

/** 将 FolderScope 映射为可存入 pinnedIn 数组的字符串 key */
export function scopeKey(scope: 'all' | null | string): string {
  if (scope === null) return '__unfiled__'
  return scope
}


export interface Group {
  id: string
  name: string
  createdAt: number
}

export const groupScope = (id: string) => `group:${id}`
export const groupIdOf = (scope: string | null) =>
  scope?.startsWith('group:') ? scope.slice('group:'.length) : null
