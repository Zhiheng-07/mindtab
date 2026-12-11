export type HomeCardMode = 'off' | 'countdown' | 'beijing'
export type HomeCardSettings = { mode: HomeCardMode; date: string }
export const DEFAULT_HOME_CARD: HomeCardSettings = { mode: 'off', date: '' }

const DAY_MS = 86_400_000

export function dateOrdinal(value: string): number | null {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  const stamp = Date.UTC(y, m - 1, d)
  const date = new Date(stamp)
  return date.getUTCFullYear() === y && date.getUTCMonth() + 1 === m && date.getUTCDate() === d ? stamp / DAY_MS : null
}

export function daysToDate(target: string, now: Date): number | null {
  const ordinal = dateOrdinal(target)
  return ordinal === null ? null : ordinal - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS
}

const shanghaiClock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour12: false, hour: '2-digit', minute: '2-digit',
})
export const beijingTime = (now: Date) => shanghaiClock.format(now)
