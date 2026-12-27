// 设置 → 外观 → 皮肤：缩略图网格（Figma「设置 · 外观 · 皮肤选择」）。
// 缩略图 178:111、圆角 12；选中 2px accent 描边 + 右上角对勾；名称 13/500，说明 11。

import { SKINS } from '../lib/skins'
import { useSkinStore } from '../store'
import checkMark from '../assets/skin-check.svg'

export function SkinPicker() {
  const skinId = useSkinStore((s) => s.skinId)
  const setSkin = useSkinStore((s) => s.setSkin)

  return (
    <div role="radiogroup" aria-label="皮肤" className="grid grid-cols-4 gap-[10px] px-[16px] pb-[16px]">
      {SKINS.map((skin) => {
        const selected = skin.id === skinId
        return (
          <button
            key={skin.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => void setSkin(skin.id)}
            className="group flex min-w-0 cursor-pointer flex-col gap-[8px] text-left outline-none"
          >
            <span
              className={`relative block aspect-[178/111] w-full overflow-hidden rounded-[12px] bg-[var(--mt-bg-secondary)] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[var(--mt-accent)] ${
                selected
                  ? 'border-2 border-[var(--mt-accent)]'
                  : 'border border-[var(--mt-border)] group-hover:border-[var(--mt-border-hover)]'
              }`}
            >
              <img src={skin.thumb} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover" />
              {selected && (
                <img src={checkMark} alt="" width={20} height={20} className="absolute top-[6px] right-[6px]" />
              )}
            </span>
            <span className="flex min-w-0 flex-col gap-[2px] pl-[2px]">
              <span className="truncate text-[13px] font-medium text-[var(--mt-text-strong)]">{skin.name}</span>
              <span className="truncate text-[11px] text-[var(--mt-text-muted)]">{skin.hint}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
