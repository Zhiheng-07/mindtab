import { useState } from 'react'
import { useBookmarkStore } from '@/features/bookmarks'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { GROUP_LIMIT, GROUP_NAME_LIMIT } from './model'
import type { GroupActions } from './useGroupActions'

export function GroupDialog({ actions }: { actions: GroupActions }) {
  const state = actions.dialog
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={Boolean(state)} onOpenChange={(open) => { if (!open && !busy) actions.close() }}>
      {state && <DialogContent onCloseAutoFocus={(e) => { e.preventDefault(); actions.restoreFocus() }}>
        <GroupDialogBody key={state.type} state={state} actions={actions} busy={busy} setBusy={setBusy} />
      </DialogContent>}
    </Dialog>
  )
}

function GroupDialogBody({ actions, state, busy, setBusy }: {
  actions: GroupActions
  state: NonNullable<GroupActions['dialog']>
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const groups = useBookmarkStore((s) => s.groups)
  const bookmark = useBookmarkStore((s) => state.type === 'rename' ? undefined : s.bookmarks.find((b) => b.id === state.bookmarkId))
  const [name, setName] = useState(state.type === 'rename' ? state.group.name : '')
  const [error, setError] = useState('')
  const title = state.type === 'assign' ? '加入或移出分组' : state.type === 'rename' ? '重命名分组' : '新建分组'
  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setError('')
    setBusy(true)
    try { await fn() }
    catch (cause) { setError((cause as Error).message) }
    finally { setBusy(false) }
  }

  return (
    <>
    <DialogHeader className="flex-col items-start gap-[8px]">
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>
        {state.type === 'assign' ? '选择分组可加入或移出，不改变书签原来的文件夹。'
          : state.type === 'create' && state.bookmarkId ? '创建后，这条收藏会自动加入新分组。' : `最多 ${GROUP_NAME_LIMIT} 个字符。`}
      </DialogDescription>
    </DialogHeader>
    {state.type === 'assign' ? (
      <>
        <div className="flex max-h-[40vh] flex-col gap-1 overflow-y-auto">
          {groups.length === 0 && <p className="text-[13px] text-muted-foreground">还没有自定义分组</p>}
          {groups.map((g) => {
            const included = bookmark?.groupIds?.includes(g.id) ?? false
            return (
              <Button key={g.id} variant="ghost" className="justify-between" aria-pressed={included}
                disabled={!bookmark} aria-disabled={busy || undefined} onClick={() => void run(() => actions.change(bookmark!.id, g.id, !included))}>
                <span className="truncate">{g.name}</span><span className="text-[12px] text-muted-foreground">{included ? '移出' : '加入'}</span>
              </Button>
            )
          })}
        </div>
        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={actions.close} disabled={busy}>完成</Button>
          <Button disabled={busy || !bookmark || groups.length >= GROUP_LIMIT} onClick={() => actions.create(bookmark!.id)}>新建分组</Button>
        </DialogFooter>
      </>
    ) : (
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void run(() => actions.submitName(name)) }} className="flex flex-col gap-4">
        <Input aria-label="分组名称" placeholder="例如：设计参考" value={name} onChange={(e) => setName(e.target.value)} autoFocus disabled={busy} />
        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={actions.close} disabled={busy}>取消</Button>
          <Button type="submit" disabled={busy || !name.trim()}>{state.type === 'create' ? '创建' : '保存'}</Button>
        </DialogFooter>
      </form>
    )}
    </>
  )
}
