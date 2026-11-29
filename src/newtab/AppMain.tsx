// 主内容区（从 App.tsx 抽出）。
// 引导卡片 + AI 未配置横幅 + 置顶行 + FilterBar + 书签网格 / skeleton。

import { useState } from 'react'
import { SkeletonCard } from '@/shared/ui/Skeleton'
import type { Bookmark } from '@/shared/db'
import { useAiConfiguredState } from '@/shared/lib/aiStatus'
import {
  BookmarkGrid,
  PinnedRow,
  LibraryStatusPanel,
  type ContentTypeFilter,
} from '@/features/bookmarks'
import type { GroupActions } from '@/features/groups'
import { FilterBar, ContentTypeMenu } from '@/features/filter'
import { ImportGuideCard } from '@/features/onboarding'

interface AppMainProps {
  scopeLabel: string
  scopeCount: number
  scoped: boolean
  groupActions: GroupActions
  onGroup: (id: string, trigger?: HTMLButtonElement) => void
  allPinned: boolean
  loading: boolean
  dbStatus: 'ok' | 'blocked' | 'error'
  onRetryLibrary: () => void
  filter: ContentTypeFilter
  pinned: Bookmark[]
  visible: Bookmark[]
  onOpen: (b: { id: string; url: string }) => void
  onTogglePin: (id: string) => void
  onDelete: (id: string) => void
  onAddUrl: () => void
  onOpenSettings: () => void
}

export function AppMain({
  scopeLabel,
  scopeCount,
  scoped,
  groupActions,
  onGroup,
  allPinned,
  loading,
  dbStatus,
  onRetryLibrary,
  filter,
  pinned,
  visible,
  onOpen,
  onTogglePin,
  onDelete,
  onAddUrl,
  onOpenSettings,
}: AppMainProps) {
  // null = 尚未读取完成：此时不渲染横幅，避免已配置用户看到一闪
  const aiConfigured = useAiConfiguredState()
  // 横幅 dismiss 只存内存：刷新页面后重新出现
  const [bannerDismissed, setBannerDismissed] = useState(false)

  return (
    <main className="mx-auto max-w-6xl px-6 pt-0 pb-32">
      {/* 没有书签时也显示：新用户跳过 AI 引导后靠它提醒 */}
      {aiConfigured === false && !bannerDismissed && (
        <AiWarningBanner
          onClick={onOpenSettings}
          onClose={() => setBannerDismissed(true)}
        />
      )}
      {dbStatus !== 'ok' ? (
        <LibraryStatusPanel status={dbStatus} onRetry={onRetryLibrary} />
      ) : (
        <>
          <ImportGuideCard />
          <div className="mb-4 flex min-w-0 items-center justify-between gap-2 pt-4">
            <div className="flex min-w-0 items-baseline gap-2">
              <h1 tabIndex={-1} data-group-focus-fallback className="truncate text-xl font-medium" title={scopeLabel}>{scopeLabel}</h1>
              <span className="shrink-0 text-xs text-muted-foreground">{scopeCount} 项</span>
            </div>
            <ContentTypeMenu />
          </div>
          <PinnedRow
            items={pinned}
            onOpen={onOpen}
            onTogglePin={onTogglePin}
            onDelete={onDelete}
            onGroup={onGroup}
          />
          <FilterBar groupActions={groupActions} />
          {loading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-3.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (
            !allPinned && (
              <BookmarkGrid
                items={visible}
                loading={loading}
                isFiltered={filter !== 'all'}
                scoped={scoped}
                onOpen={onOpen}
                onTogglePin={onTogglePin}
                onDelete={onDelete}
                onGroup={onGroup}
                onAddUrl={onAddUrl}
              />
            )
          )}
        </>
      )}
    </main>
  )
}

function AiWarningBanner({ onClick, onClose }: { onClick: () => void; onClose: () => void }) {
  return (
    <div
      className="glass-border"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '10px 12px 10px 16px',
        marginBottom: 12,
        borderRadius: 'var(--mt-radius-lg)',
        background: 'var(--mt-bg-warning)',
        fontSize: 13,
        color: 'var(--mt-warning)',
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        ⚠️ AI 未配置，已跳过智能管理，可在设置中配置 API Key 后自动补齐
      </span>
      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
        <button
          onClick={onClick}
          style={{
            background: 'transparent',
            border: '1px solid currentColor',
            borderRadius: 'var(--mt-radius-pill)',
            padding: '3px 12px',
            fontSize: 12,
            color: 'inherit',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'opacity 120ms ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.7')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          去配置 →
        </button>
        <button
          onClick={onClose}
          aria-label="关闭"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            padding: '2px 4px',
            fontSize: 16,
            lineHeight: 1,
            opacity: 0.6,
            transition: 'opacity 120ms ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
        >
          ×
        </button>
      </div>
    </div>
  )
}
