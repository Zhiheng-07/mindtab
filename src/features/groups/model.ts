export const GROUP_LIMIT = 50
export const GROUP_NAME_LIMIT = 24

export function normalizeGroupName(raw: string) {
  const name = raw.trim().replace(/\s+/g, ' ')
  if (!name || Array.from(name).length > GROUP_NAME_LIMIT) {
    throw new Error(`请输入 1–${GROUP_NAME_LIMIT} 个字符的分组名称`)
  }
  return name
}

export function splitQuickScopes<T extends { id: string }>(
  items: T[], active: string | null, limit: number,
  preferred: readonly T[] = items,
) {
  const capacity = Math.max(0, Math.min(4, limit))
  const visible = preferred.slice(0, capacity)
  const selected = items.find((item) => item.id === active)
  if (selected && capacity > 0 && !visible.some((item) => item.id === selected.id)) {
    visible.splice(Math.min(visible.length, capacity - 1), 1, selected)
  }
  const ids = new Set(visible.map((item) => item.id))
  return { visible, overflow: items.filter((item) => !ids.has(item.id)) }
}

/** Changing group membership never changes folder, pinning outside that group or global order. */
export function withMembership<T extends { groupIds?: string[]; pinnedIn: string[] }>(
  bookmark: T, id: string, included: boolean,
): T {
  const ids = bookmark.groupIds ?? []
  if (included) return ids.includes(id) ? bookmark : { ...bookmark, groupIds: [...ids, id] }
  const key = `group:${id}`
  if (!ids.includes(id) && !bookmark.pinnedIn.includes(key)) return bookmark
  return { ...bookmark, groupIds: ids.filter((x) => x !== id), pinnedIn: bookmark.pinnedIn.filter((x) => x !== key) }
}
