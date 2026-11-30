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
    emoji: '🔄',
    title: '多个标签页实时同步',
    desc: '在一个 MindTab 页面里删除、置顶、排序或切换主题，其它已打开的 MindTab 页面会立即更新，不用手动刷新。',
  },
  {
    emoji: '🛡',
    title: '数据更稳',
    desc: '保存以真正写入完成为准；万一暂时读不到收藏，会提示并可重试，不再显示一片空白。',
  },
  {
    emoji: '📥',
    title: '大批量导入说得更清楚',
    desc: '一次导入超过 2000 条时，会告诉你还有多少条没导入，再导入一次同一文件即可继续。',
  },
  {
    emoji: '🌗',
    title: '跟随系统深色时的显示修正',
    desc: '修复「跟随系统」且系统为深色时，卡片悬停等处颜色不对的问题。',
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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-lg">
            MindTab V{CURRENT_VERSION} 更新
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {UPDATES.map((item) => (
            <div key={item.title} className="flex gap-3">
              <span className="text-xl shrink-0">{item.emoji}</span>
              <div>
                <p className="font-medium text-sm">{item.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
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

