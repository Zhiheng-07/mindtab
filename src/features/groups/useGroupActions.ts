import { useRef, useState } from 'react'
import { groupScope, type Group } from '@/shared/db'
import { broadcast, MSG } from '@/shared/messages'
import { useBookmarkStore } from '@/features/bookmarks'
import { useToastStore } from '@/features/toast'
import { useConfirm } from '@/shared/ui/useConfirm'
import { createGroup, deleteGroup, renameGroup, updateMembership } from './db'

type DialogState = { type: 'create' | 'assign'; bookmarkId?: string } | { type: 'rename'; group: Group }

export function useGroupActions() {
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const focusOrigin = useRef<HTMLElement | null>(null)
  const rememberFocus = (trigger?: HTMLElement) => {
    if (!dialog) focusOrigin.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
  }
  const confirm = useConfirm()
  const toast = useToastStore((s) => s.pushToast)
  const refresh = async () => {
    broadcast({ type: MSG.homeChanged })
    await useBookmarkStore.getState().hydrate()
  }
  const update = async (id: string, groupId: string, included: boolean) => {
    await updateMembership(id, groupId, included)
    await refresh()
    toast('success', included ? '已加入分组' : '已移出分组', 'group-membership')
  }

  return {
    dialog,
    close: () => setDialog(null),
    restoreFocus: () => {
      const origin = focusOrigin.current
      focusOrigin.current = null
      if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true })
      if (!origin || origin === document.body || document.activeElement !== origin) {
        document.querySelector<HTMLElement>('[data-group-focus-fallback]')?.focus({ preventScroll: true })
      }
    },
    create: (bookmarkId?: string) => { rememberFocus(); setDialog({ type: 'create', bookmarkId }) },
    assign: (bookmarkId: string, trigger?: HTMLButtonElement) => { rememberFocus(trigger); setDialog({ type: 'assign', bookmarkId }) },
    rename: (group: Group) => { rememberFocus(); setDialog({ type: 'rename', group }) },
    remove: async (group: Group) => {
      if (!await confirm({
        title: `解散分组「${group.name}」？`,
        description: '收藏不会被删除，原有文件夹和其他分组不受影响。',
        confirmText: '解散', danger: true,
      })) return
      try {
        await deleteGroup(group.id)
        await refresh()
        toast('success', '分组已解散', 'group-delete')
      } catch (error) {
        toast('error', (error as Error).message, 'group-delete-error')
      }
    },
    drop: (bookmarkId: string, id: string) => {
      void update(bookmarkId, id, true).catch((e: Error) => toast('error', e.message, 'group-drop-error'))
    },
    change: update,
    submitName: async (name: string) => {
      if (!dialog || dialog.type === 'assign') return
      if (dialog.type === 'rename') {
        await renameGroup(dialog.group.id, name)
        await refresh()
      } else {
        const group = await createGroup(name, dialog.bookmarkId)
        await refresh()
        useBookmarkStore.getState().setActiveFolder(groupScope(group.id))
      }
      setDialog(null)
    },
  }
}

export type GroupActions = ReturnType<typeof useGroupActions>
