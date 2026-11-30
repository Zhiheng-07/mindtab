import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { set as storageSet, STORAGE_KEYS } from '@/shared/storage'
import { CURRENT_VERSION } from '../lib/whatsNew'

interface UpdateItem {
  emoji: string
  title: string
  desc: string
}

const UPDATES: UpdateItem[] = [
  {
    emoji: '🗂',
    title: '自定义分组',
    desc: '新建分组，把收藏拖进去或右键「加入分组」；一条收藏可以同时在多个分组里，原有文件夹保持不变。',
  },
  {
    emoji: '🧭',
    title: '侧栏与快切',
    desc: '左侧一栏同时列出分组和原有文件夹，可查找；首页顶部快切常用分组，放不下的收进「更多」。窗口较窄时侧栏自动收起。',
  },
  {
    emoji: '📅',
    title: '首页日期卡（可选）',
    desc: '在设置 → 通用里打开，显示日期倒数或北京时间，默认关闭。',
  },
  {
    emoji: '✨',
    title: '界面细节',
    desc: '空收藏页更清爽；未配置 AI 时的提示移到底部搜索框旁；待确认收藏改到页头右上角，点开处理。',
  },
]

interface Props {
  open: boolean
  onClose: () => void
}

export function WhatsNewModal({ open, onClose }: Props) {
  const handleClose = async () => {
    await storageSet(STORAGE_KEYS.lastSeenVersion, CURRENT_VERSION)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-center">
            MindTab V{CURRENT_VERSION} 更新
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {UPDATES.map((item) => (
            <div key={item.title} className="flex gap-3">
              <span className="shrink-0 text-[18px] leading-[21px]">{item.emoji}</span>
              <div>
                <p className="text-[14px] font-medium">{item.title}</p>
                <p className="mt-[2px] text-[12px] text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <Button onClick={handleClose} className="w-full mt-2">
          知道了
        </Button>
      </DialogContent>
    </Dialog>
  )
}

