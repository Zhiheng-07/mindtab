import { useEffect, useState } from 'react'
import type { useHomeCardSettings } from './useHomeCardSettings'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Segmented } from '@/shared/ui/segmented'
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
      <Button variant="outline" onClick={onConfigure} aria-label="设置日期卡片"
        title="点击设置，右键切换显示" className="shrink-0 gap-[8px]"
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

const HOME_CARD_OPTIONS: { value: HomeCardMode; label: string }[] = [
  { value: 'off', label: '关闭' },
  { value: 'countdown', label: '日期倒数' },
  { value: 'beijing', label: '北京时间' },
]

export function HomeCardControls({ settings, save }: ReturnType<typeof useHomeCardSettings>) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Segmented aria-label="首页卡片" value={settings.mode} options={HOME_CARD_OPTIONS}
        onChange={(mode) => void save({ ...settings, mode })} />
      {settings.mode === 'countdown' && (
        <Input type="date" aria-label="目标日期" className="h-[32px] w-[148px] text-[12px]" min="1000-01-01" max="9999-12-31" defaultValue={settings.date}
          onChange={(e) => { if (!e.target.value || dateOrdinal(e.target.value) !== null) void save({ ...settings, date: e.target.value }) }} />
      )}
    </div>
  )
}
