import { Settings as SettingsIcon } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { LottieMenuIcon } from '@/features/sidebar'
import { HomeDateCard } from '@/features/homeCard'
import type { useHomeCardSettings } from '@/features/homeCard'

interface AppHeaderProps {
  sidebarOpen: boolean
  homeCard: ReturnType<typeof useHomeCardSettings>
  onOpenSidebar: () => void
  onOpenSettings: () => void
}

export function AppHeader({ sidebarOpen, homeCard, onOpenSidebar, onOpenSettings }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-14 glass-solid">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
        <div className="flex min-w-0 items-center gap-2">
          {!sidebarOpen && (
            <Button variant="outline" size="icon" className="size-8" aria-label="打开侧导栏" onClick={onOpenSidebar}>
              <LottieMenuIcon open={false} size={18} />
            </Button>
          )}
          <HomeDateCard {...homeCard} onConfigure={onOpenSettings} />
        </div>
        <Button variant="outline" size="icon" className="size-8" aria-label="设置" onClick={onOpenSettings}><SettingsIcon /></Button>
      </div>
    </header>
  )
}
