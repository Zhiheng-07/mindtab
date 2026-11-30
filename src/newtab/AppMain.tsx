// 主内容区（从 App.tsx 抽出）。
// 引导卡片 + 页头标题 + 置顶行 + FilterBar + 书签网格 / skeleton；AI 未配置提示固定在底部（AiSetupBanner）。
// 空库时只留引导卡、标题与空态：不显示内容类型、快切与排序。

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
import { AiSetupBanner, AI_BANNER_RESERVE } from './AiSetupBanner'

interface AppMainProps {
  scopeLabel: string
  scopeCount: number
  scoped: boolean
  groupActions: GroupActions
  onGroup: (id: string, trigger?: HTMLButtonElement) => void
  allPinned: boolean
  loading: boolean
  /** 整个收藏库为空（新安装） */
  isEmpty: boolean
  /** 常驻侧栏宽度：底部提示与搜索框按内容区居中 */
  dockInset: number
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
  isEmpty,
  dockInset,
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

  const showAiBanner = aiConfigured === false && !bannerDismissed && dbStatus === 'ok'

  return (
    <main className="mx-auto max-w-[1008px] px-[20px] pt-0" style={{ paddingBottom: 112 + (showAiBanner && !isEmpty ? AI_BANNER_RESERVE : 0) }}>
      {/* 没有书签时也显示：新用户跳过 AI 引导后靠它提醒 */}
      {showAiBanner && (
        <AiSetupBanner
          aboveSearch={!isEmpty}
          insetLeft={dockInset}
          onConfigure={onOpenSettings}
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
              <h1 tabIndex={-1} data-group-focus-fallback className="text-halo truncate text-[18px] font-semibold" title={scopeLabel}>{scopeLabel}</h1>
              <span className="shrink-0 text-[11px] text-muted-foreground">{scopeCount} 项</span>
            </div>
            {!isEmpty && <ContentTypeMenu />}
          </div>
          {!isEmpty && (
            <>
              <PinnedRow
                items={pinned}
                onOpen={onOpen}
                onTogglePin={onTogglePin}
                onDelete={onDelete}
                onGroup={onGroup}
              />
              <FilterBar groupActions={groupActions} />
            </>
          )}
          {loading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-[16px]">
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
