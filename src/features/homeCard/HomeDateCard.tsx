import { useEffect, useState } from 'react'
import type { useHomeCardSettings } from './useHomeCardSettings'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { ContextMenu } from '@/shared/ui/ContextMenu'
import { beijingTime, dateOrdinal, daysToDate, type HomeCardMode } from './date'

export function HomeDateCard({ settings, save, onConfigure }: ReturnType<typeof useHomeCardSettings> & { onConfigure: () => void }) {
  const [now, setNow] = useState(() => new Date())
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (settings.mode === 'off') return
    const refresh = () => setNow(new Date())
    let timer = 0
    const tick = () => {
      refresh()
      timer = window.setTimeout(tick, 60_000 - Date.now() % 60_000 + 30)
    }
    tick()
    document.addEventListener('visibilitychange', refresh)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [settings.mode])
  if (settings.mode === 'off') return null
  const days = daysToDate(settings.date, now)
  const change = (mode: HomeCardMode) => void save({ ...settings, mode })
  return (
    <>
      <Button variant="outline" size="sm" onClick={onConfigure} aria-label="设置日期卡片"
        title="点击设置，右键切换显示" className="h-8 shrink-0 gap-2 px-2.5 text-xs"
        onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) }}>
        <span className="text-muted-foreground">{settings.mode === 'beijing' ? '北京时间' : '日期倒数'}</span>
        <strong className="tabular-nums font-medium">{settings.mode === 'beijing' ? beijingTime(now) : days === null ? '设置日期' : days === 0 ? '今天' : days > 0 ? `${days} 天` : `已过 ${-days} 天`}</strong>
      </Button>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} items={[
        { key: 'countdown', label: '显示日期倒数', onSelect: () => change('countdown') },
        { key: 'beijing', label: '显示北京时间', onSelect: () => change('beijing') },
        { key: 'off', label: '关闭卡片', onSelect: () => change('off') },
      ]} />}
    </>
  )
}

export function HomeCardControls({ settings, save }: ReturnType<typeof useHomeCardSettings>) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <select aria-label="首页卡片" className="rounded-md border bg-background px-2 py-1 text-xs" value={settings.mode}
        onChange={(e) => void save({ ...settings, mode: e.target.value as HomeCardMode })}>
        <option value="off">关闭</option><option value="countdown">日期倒数</option><option value="beijing">北京时间</option>
      </select>
      {settings.mode === 'countdown' && (
        <Input type="date" aria-label="目标日期" className="h-8 w-36 text-xs" min="1000-01-01" max="9999-12-31" defaultValue={settings.date}
          onChange={(e) => { if (!e.target.value || dateOrdinal(e.target.value) !== null) void save({ ...settings, date: e.target.value }) }} />
      )}
    </div>
  )
}
