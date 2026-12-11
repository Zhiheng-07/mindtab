// 流光骨架：1.5s 循环（颜色走 token）
// 用法：<Skeleton width="60%" height={14} />

import { CARD_MIN_HEIGHT, CARD_PADDING, CARD_RADIUS } from './cardMetrics'

interface Props {
  width?: number | string
  height?: number | string
  radius?: number | string
}

const ANIM_NAME = 'mt-skeleton-shimmer'

if (typeof document !== 'undefined' && !document.getElementById(ANIM_NAME)) {
  const style = document.createElement('style')
  style.id = ANIM_NAME
  style.textContent = `
@keyframes ${ANIM_NAME} {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}`
  document.head.appendChild(style)
}

export function Skeleton({ width = '100%', height = 12, radius = 6 }: Props) {
  return (
    <div
      aria-hidden
      style={{
        width,
        height,
        borderRadius: radius,
        background:
          'linear-gradient(90deg, var(--mt-bg-secondary) 0%, var(--mt-border) 50%, var(--mt-bg-secondary) 100%)',
        backgroundSize: '200% 100%',
        animation: `${ANIM_NAME} 1.5s linear infinite`,
      }}
    />
  )
}

export function SkeletonCard() {
  // 与书签卡同尺寸同结构：图标行 24 → 12 → 标题 / 域名 → 16 → 标签行 24
  return (
    <div
      className="glass glass-border"
      style={{
        borderRadius: CARD_RADIUS,
        padding: CARD_PADDING,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        minHeight: CARD_MIN_HEIGHT,
      }}
    >
      <Skeleton width={24} height={24} radius={8} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="40%" height={12} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
        <Skeleton width={48} height={24} radius={8} />
        <Skeleton width={56} height={24} radius={8} />
      </div>
    </div>
  )
}
