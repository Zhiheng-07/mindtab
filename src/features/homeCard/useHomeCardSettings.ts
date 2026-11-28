import { useEffect, useState } from 'react'
import { get, onChange, set, STORAGE_KEYS } from '@/shared/storage'
import { useToastStore } from '@/features/toast'
import { DEFAULT_HOME_CARD, type HomeCardSettings } from './date'

export function useHomeCardSettings() {
  const [settings, setSettings] = useState<HomeCardSettings>(DEFAULT_HOME_CARD)
  const toast = useToastStore((s) => s.pushToast)
  useEffect(() => {
    let live = true
    let changed = false
    const off = onChange<HomeCardSettings>(STORAGE_KEYS.homeCard, (next) => {
      changed = true
      setSettings(next ?? DEFAULT_HOME_CARD)
    })
    void get(STORAGE_KEYS.homeCard, DEFAULT_HOME_CARD).then((next) => {
      if (live && !changed) setSettings(next)
    }).catch(() => {})
    return () => { live = false; off() }
  }, [])
  const save = (next: HomeCardSettings) => set(STORAGE_KEYS.homeCard, next)
    .catch(() => toast('error', '首页卡片设置未保存', 'home-card-save'))
  return { settings, save }
}
