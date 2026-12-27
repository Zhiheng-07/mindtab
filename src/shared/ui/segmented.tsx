// 分段器：全站唯一实现（排序、深色模式、首页卡片等）。
// 规格（docs/DESIGN.md「分段器」）：高 32，外框 1px 边框、圆角 8、内边距 3；
// 滑块玻璃底、圆角 5，切换时滑动；选项 12px，选中 500。
// glass：外框也加玻璃底与投影（压在壁纸上的排序器，视觉稿「皮肤 v1」可读性优化）。

import { useLayoutEffect, useRef, useState } from 'react'

interface Option<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  'aria-label'?: string
  /** 直接压在壁纸上时加玻璃底（排序器），弹窗里不需要 */
  glass?: boolean
}

export function Segmented<T extends string>({ value, options, onChange, 'aria-label': label, glass }: Props<T>) {
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    const el = itemRefs.current.get(value)
    if (!el) return
    setPill({ left: el.offsetLeft, width: el.offsetWidth })
  }, [value, options])

  // 首次定位不做动画，之后切换才滑动
  useLayoutEffect(() => {
    if (pill && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true))
      return () => cancelAnimationFrame(id)
    }
  }, [pill, animate])

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`relative inline-flex h-[32px] shrink-0 items-center rounded-[8px] border border-[var(--mt-border)] p-[3px] ${glass ? 'glass' : ''}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          className="absolute top-[3px] bottom-[3px] rounded-[5px] bg-[var(--mt-glass-bg-hover)]"
          style={{
            left: pill.left,
            width: pill.width,
            backdropFilter: 'var(--mt-glass-blur)',
            WebkitBackdropFilter: 'var(--mt-glass-blur)',
            transition: animate ? 'left 280ms cubic-bezier(0.4, 0, 0.2, 1), width 280ms cubic-bezier(0.4, 0, 0.2, 1)' : 'none',
          }}
        />
      )}
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => { if (el) itemRefs.current.set(o.value, el); else itemRefs.current.delete(o.value) }}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative z-[1] h-full cursor-pointer whitespace-nowrap rounded-[5px] px-[12px] text-[12px] transition-colors duration-200 ${
              active ? 'font-medium text-[var(--mt-text-strong)]' : 'text-[var(--mt-text-muted)] hover:text-[var(--mt-text-primary)]'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
