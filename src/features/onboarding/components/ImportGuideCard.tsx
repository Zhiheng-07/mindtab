// 首次安装在主区域顶部展示一次。
// 关闭后写 chrome.storage 标记，永远不再出现。

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  get as storageGet,
  set as storageSet,
  STORAGE_KEYS,
} from '@/shared/storage'
import { IconClose } from '@/shared/ui/icons'
import { describeImportResult, useImport } from '@/features/sidebar'
import { useToastStore } from '@/features/toast'

export function ImportGuideCard() {
  const [visible, setVisible] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { run } = useImport()
  const pushToast = useToastStore((s) => s.pushToast)

  useEffect(() => {
    void storageGet<boolean>(STORAGE_KEYS.importGuideShown, false).then((shown) => {
      if (!shown) setVisible(true)
    })
  }, [])

  const dismiss = async () => {
    setVisible(false)
    await storageSet(STORAGE_KEYS.importGuideShown, true)
  }

  const handleImportClick = () => fileRef.current?.click()

  const handleImportFile = async (file: File) => {
    try {
      const html = await file.text()
      const msg = describeImportResult(await run(html))
      pushToast(msg.level, msg.text, 'import-guide')
    } catch (e) {
      pushToast('error', `导入失败：${(e as Error).message}`, 'import-guide-fail')
    } finally {
      void dismiss()
    }
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          transition={{ duration: 0.22, ease: [0, 0, 0.2, 1] }}
          style={{ overflow: 'hidden' }}
        >
          <div
            className="glass glass-border"
            style={{
              borderRadius: 'var(--mt-radius-2xl)',
              padding: '16px 12px 16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              marginBottom: 16,
            }}
          >
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--mt-text-strong)' }}>
                把已有书签搬过来
              </div>
              <div style={{ fontSize: 12, color: 'var(--mt-text-muted)' }}>
                从 Chrome / Edge 导出 HTML（书签管理器 → 导出书签），一键迁移文件夹结构
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".html,.htm,text/html"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void handleImportFile(f)
              }}
            />
            <button
              type="button"
              onClick={handleImportClick}
              className="h-[32px] shrink-0 rounded-[12px] bg-[var(--mt-accent)] px-[12px] text-[13px] font-medium text-[var(--mt-accent-fg)] transition-opacity hover:opacity-[0.82]"
            >
              导入书签
            </button>
            <button
              type="button"
              aria-label="关闭引导"
              onClick={dismiss}
              className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[12px] text-[var(--mt-text-muted)] transition-colors hover:bg-[var(--mt-surface-hover)]"
            >
              <IconClose size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
