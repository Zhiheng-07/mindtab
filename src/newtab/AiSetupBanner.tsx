// AI 未配置提示：固定在页面底部，与搜索框同一条中线（内容区居中）。
// 空库时搜索框隐藏，提示占搜索框的位置；有收藏时放在搜索框正上方，间距 12。
// 规格见 Figma 终稿 03 / 12：高 48、圆角 24、实底玻璃 + 琥珀色、搜索框同款阴影。

import { IconClose } from '@/shared/ui/icons'

/** 搜索框距底 24 + 高 48 + 间距 12 */
const ABOVE_SEARCH_BOTTOM = 84
const SEARCH_BOTTOM = 24
/** 提示占用的底部高度（含与上方内容的间距），供主区域加大底部留白 */
export const AI_BANNER_RESERVE = 48 + 12

interface Props {
  aboveSearch: boolean
  insetLeft: number
  onConfigure: () => void
  onClose: () => void
}

export function AiSetupBanner({ aboveSearch, insetLeft, onConfigure, onClose }: Props) {
  return (
    <div
      className="pointer-events-none fixed right-0 z-[90] flex justify-center px-[24px] transition-[left] duration-200 ease-out"
      style={{ left: insetLeft, bottom: aboveSearch ? ABOVE_SEARCH_BOTTOM : SEARCH_BOTTOM }}
    >
      <div
        role="status"
        className="glass-border pointer-events-auto flex h-[48px] max-w-full items-center gap-[12px] rounded-[24px] pl-[20px] pr-[10px] text-[13px]"
        style={{
          color: 'var(--mt-warning)',
          background: 'linear-gradient(var(--mt-bg-warning), var(--mt-bg-warning)), var(--mt-glass-bg-solid)',
          backdropFilter: 'var(--mt-glass-blur)',
          boxShadow: 'var(--mt-search-shadow)',
        }}
      >
        <span className="min-w-0 truncate">尚未配置 AI 服务，智能整理和自然语言搜索暂不可用</span>
        <button
          type="button"
          onClick={onConfigure}
          className="h-[28px] shrink-0 rounded-full border border-current px-[12px] text-[12px] font-medium whitespace-nowrap transition-opacity hover:opacity-70"
        >
          去配置
        </button>
        <button
          type="button"
          aria-label="关闭提示"
          onClick={onClose}
          className="-ml-[4px] flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
        >
          <IconClose size={16} />
        </button>
      </div>
    </div>
  )
}
