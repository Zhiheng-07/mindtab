import { useCallback, useState, useSyncExternalStore } from 'react'

const query = '(min-width: 1100px)'
const snapshot = () => window.matchMedia(query).matches
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

export function useSidebar() {
  const wide = useSyncExternalStore(subscribe, snapshot)
  const [desktopOpen, setDesktop] = useState(true)
  const [narrowOpen, setNarrow] = useState(false)
  const setOpen = wide ? setDesktop : setNarrow
  return {
    open: wide ? desktopOpen : narrowOpen,
    overlay: !wide,
    show: useCallback(() => setOpen(true), [setOpen]),
    hide: useCallback(() => setOpen(false), [setOpen]),
  }
}
