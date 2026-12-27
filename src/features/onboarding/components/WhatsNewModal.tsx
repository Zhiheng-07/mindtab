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
    emoji: '🎨',
    title: '换皮肤',
    desc: '设置 → 外观里新增三款皮肤：植物浮岛、夜空与晚霞、极简光晕。壁纸随深浅模式自动切换，只下载你选中的那一款。',
  },
  {
    emoji: '👀',
    title: '壁纸上更易读',
    desc: '标题、置顶名称和分组快切加了轻微光晕，排序器换成玻璃底，在复杂壁纸上也看得清。',
  },
  {
    emoji: '⚙️',
    title: '外观设置',
    desc: '深色模式移到新的「外观」分区，和皮肤放在一起。',
  },
  {
    emoji: '🧭',
    title: '首页布局',
    desc: '新开标签页时侧栏默认收起；菜单和设置按钮回到窗口左右两角；「内容类型」移到排序旁边。排序去掉「手动」，卡片可拖进分组或文件夹，置顶仍可拖动排序。',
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

