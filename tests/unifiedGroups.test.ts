import { describe, expect, it } from 'vitest'
import { computePinned, computeVisible } from '../src/features/bookmarks/selectors'
import { normalizeGroupName, splitQuickScopes, withMembership } from '../src/features/groups/model'
import { groupScope, type Bookmark, type Folder } from '../src/shared/db/types'

const parent: Folder = { id: 'root', name: '归档', parentId: null, order: 1, createdAt: 1 }
const folders = [parent, { ...parent, name: '原子级', id: 'child', parentId: 'root' }]
const book: Bookmark = {
  id: 'existing', title: 'Original', url: 'https://example.invalid', favicon: '', domain: 'example.invalid',
  summary: 'metadata', tags: ['tag'], contentType: '文章', folderId: 'child', pinnedIn: ['all', 'child'],
  createdAt: 7, lastOpenedAt: 12, indexStatus: 'done', order: 42,
}

describe('unified group scopes', () => {
  it('keeps all original bookmark fields and allows more than one group', () => {
    const one = withMembership(book, 'a', true)
    const two = withMembership(one, 'b', true)
    expect(two).toEqual({ ...book, groupIds: ['a', 'b'] })
    expect(withMembership(two, 'a', true)).toBe(two)
    expect(withMembership(two, 'a', false)).toEqual({ ...book, groupIds: ['b'] })
  })
  it('removes only the pin for the dissolved group', () => {
    const pinned = { ...book, groupIds: ['a', 'b'], pinnedIn: ['all', 'child', groupScope('a'), groupScope('b')] }
    expect(withMembership(pinned, 'a', false)).toEqual({ ...book, groupIds: ['b'], pinnedIn: ['all', 'child', groupScope('b')] })
  })
  it('shows one bookmark independently in its legacy ancestors and custom group', () => {
    const item = withMembership(book, 'a', true)
    expect(computePinned([item], 'all', folders)).toEqual([item])
    expect(computeVisible([item], 'all', 'manual', 'root', folders)).toEqual([item])
    expect(computeVisible([item], '文章', 'manual', groupScope('a'), folders)).toEqual([item])
    expect(computeVisible([item], '视频', 'manual', groupScope('a'), folders)).toEqual([])
    expect(computeVisible([item], 'all', 'manual', groupScope('other'), folders)).toEqual([])
  })
  it('promotes the selection from overflow without adding a fifth visible entry', () => {
    const items = ['1', '2', '3', '4', '5', '6'].map(id => ({ id }))
    expect(splitQuickScopes(items, '6', 10).visible.map(i => i.id)).toEqual(['1', '2', '3', '6'])
    expect(splitQuickScopes(items, '6', 10).overflow.map(i => i.id)).toEqual(['4', '5'])
    expect(splitQuickScopes(items, '6', 0).overflow).toEqual(items)
    expect(splitQuickScopes(items, '6', 2, items.slice(0, 1)).visible.map(i => i.id)).toEqual(['1', '6'])
  })
  it('accepts custom names but rejects blank and overlong names', () => {
    expect(normalizeGroupName('  我的   工作  ')).toBe('我的 工作')
    expect(() => normalizeGroupName('   ')).toThrow()
    expect(() => normalizeGroupName('组'.repeat(25))).toThrow()
  })
})
