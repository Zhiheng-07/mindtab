import { useEffect, useState } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { LottieMenuIcon } from '@/features/sidebar'
import { HomeDateCard } from '@/features/homeCard'
import type { useHomeCardSettings } from '@/features/homeCard'
import { PendingPanel } from '@/features/pending'

interface AppHeaderProps {
  sidebarOpen: boolean
  homeCard: ReturnType<typeof useHomeCardSettings>
  onOpenSidebar: () => void
  onOpenSettings: () => void
}

export function AppHeader({ sidebarOpen, homeCard, onOpenSidebar, onOpenSettings }: AppHeaderProps) {
  // 页头在页面顶部时透明（露出壁纸，见视觉终稿 01），内容滚到页头下方后才加实底
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`sticky top-0 z-40 h-[56px] transition-[background-color,box-shadow] duration-200 ${scrolled ? 'glass-solid' : ''}`}>
      {/* 左侧与内容区左缘对齐；右侧（待确认、设置）固定在窗口右上角 */}
      <div className="flex h-full items-center justify-between gap-[8px] pl-[max(20px,calc((100%-1008px)/2+20px))] pr-[20px] min-[1100px]:pr-[24px]">
        <div className="flex min-w-0 items-center gap-2">
          {!sidebarOpen && (
            <Button variant="outline" size="icon" aria-label="打开侧导栏" onClick={onOpenSidebar}>
              <LottieMenuIcon open={false} size={18} />
            </Button>
          )}
          <HomeDateCard {...homeCard} onConfigure={onOpenSettings} />
        </div>
        <div className="flex shrink-0 items-center gap-[8px]">
          <PendingPanel />
          <Button variant="outline" size="icon" aria-label="设置" onClick={onOpenSettings}><SettingsIcon /></Button>
        </div>
      </div>
    </header>
  )
}
