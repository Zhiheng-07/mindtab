// 本机数据库不可用时的提示：等待其它标签页释放连接 / 读取失败。
// 替代整块内容区显示，绝不显示「空库」或引导用户导入、清空。
// 规格见 docs/DESIGN.md 与 Figma 终稿 07 / 08：玻璃卡片圆角 24、内边距 24，标题 14/500，
// 标题到说明 8、说明到按钮 16；「重试」为次要纯文字按钮（高 32、圆角 12、悬停底色）。

interface Props {
  status: 'blocked' | 'error'
  onRetry: () => void
}

const COPY = {
  blocked: {
    title: '正在等待其他 MindTab 标签页',
    body: 'MindTab 正在更新本机数据。请关闭其他已打开的 MindTab 新标签页，关闭后会自动继续。你的收藏都还保存在本机。',
  },
  error: {
    title: '暂时读不到收藏',
    body: '你的收藏仍保存在本机，没有被清空。请点「重试」；如果反复出现，重启浏览器后再打开。',
  },
} as const

export function LibraryStatusPanel({ status, onRetry }: Props) {
  const copy = COPY[status]
  return (
    <div
      role={status === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className="glass glass-border mx-auto mt-[64px] flex max-w-[480px] flex-col items-start gap-[8px] p-[24px]"
      style={{ borderRadius: 24 }}
    >
      <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--mt-text-strong)' }}>{copy.title}</div>
      <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--mt-text-muted)' }}>{copy.body}</div>
      <button
        type="button"
        onClick={onRetry}
        className="mt-[8px] h-[32px] rounded-[12px] px-[12px] text-[13px] font-medium text-[var(--mt-text-primary)] transition-colors hover:bg-[var(--mt-surface-hover)]"
      >
        重试
      </button>
    </div>
  )
}
