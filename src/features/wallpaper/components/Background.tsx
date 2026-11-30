import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Hls from 'hls.js'
import { getVideoUrl } from '../lib/videoCache'
import { getSkin, type SkinVariant } from '../lib/skins'
import { useSkinStore } from '../store'

export function Background() {
  const [isDark, setIsDark] = useState(false)
  const skinId = useSkinStore((s) => s.skinId)
  const hydrated = useSkinStore((s) => s.hydrated)
  const skin = getSkin(skinId)

  useEffect(() => {
    const check = () => {
      const html = document.documentElement
      const explicit = html.getAttribute('data-theme')
      if (explicit === 'dark' || html.classList.contains('dark')) {
        setIsDark(true)
      } else if (explicit === 'light' || html.classList.contains('light')) {
        setIsDark(false)
      } else {
        setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches)
      }
    }
    check()

    const observer = new MutationObserver(check)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    })

    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    mql.addEventListener('change', check)

    return () => {
      observer.disconnect()
      mql.removeEventListener('change', check)
    }
  }, [])

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ zIndex: -1, background: isDark ? '#000000' : '#ffffff' }}
    >
      {/* 读到皮肤选择之前不挂视频，避免先下载默认皮肤 */}
      {hydrated && (
        <>
          <SkinLayer variant={skin.light} active={!isDark} />
          <SkinLayer variant={skin.dark} active={isDark} />
        </>
      )}
    </div>
  )
}

/* ── 单个模式的壁纸层：视频（含封面垫底）+ 可选压暗层 ── */

function SkinLayer({ variant, active }: { variant: SkinVariant; active: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: active ? 1 : 0,
        transition: 'none',
        pointerEvents: 'none',
      }}
    >
      {/* key 随地址变化：换皮肤时重建视频层，惰性加载重新计算，只下载当前模式那一段 */}
      <VideoLayer
        key={variant.url}
        remoteUrl={variant.url}
        poster={variant.poster}
        active={active}
        objectFit={variant.fit}
        transform={variant.transform}
        fadeEdges={variant.fadeEdges}
      />
      {variant.scrim && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: variant.scrim }} />
      )}
    </div>
  )
}

/* ── 通用视频层：支持 MP4 + HLS，自动缓存 ── */

const isHls = (url: string) => url.endsWith('.m3u8') || url.includes('.m3u8')

interface VideoLayerProps {
  remoteUrl: string
  poster: string
  active: boolean
  objectFit: 'cover' | 'contain'
  transform?: string
  fadeEdges?: SkinVariant['fadeEdges']
}

const EDGE_FADE = 'linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%)'

function VideoLayer({ remoteUrl, poster, active, objectFit, transform, fadeEdges }: VideoLayerProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)

  // 惰性加载：首次 active 时才开始下载源，之后保持已加载（主题互切不重载）
  // latch 用渲染期间调整状态实现，替代 effect 里的同步 setState
  const [loadRequested, setLoadRequested] = useState(active)
  if (active && !loadRequested) setLoadRequested(true)

  // 加载完成时若应播放则立即播放：Effect Event 读最新 active，
  // 不进加载 effect 的 deps——active 进 deps 会导致主题切换时销毁重建视频源
  const startIfActive = useEffectEvent((video: HTMLVideoElement) => {
    if (active) video.play().catch(() => {})
  })

  // 加载视频源（优先缓存 → 远程 → 后台静默缓存）
  useEffect(() => {
    if (!loadRequested) return
    const video = ref.current
    if (!video) return
    let revoke: string | null = null
    let cancelled = false

    void (async () => {
      const { url, fromCache } = await getVideoUrl(remoteUrl)
      if (fromCache) revoke = url // blob URL 需要清理
      if (cancelled) {
        if (revoke) URL.revokeObjectURL(revoke)
        return
      }

      if (isHls(url)) {
        if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: false })
          hls.loadSource(url)
          hls.attachMedia(video)
          hlsRef.current = hls
        } else {
          video.src = url
        }
      } else {
        video.src = url
      }

      // 如果当前应该播放，立即开始
      startIfActive(video)
    })()

    return () => {
      cancelled = true
      if (hlsRef.current) {
        hlsRef.current.destroy()
        hlsRef.current = null
      }
      if (revoke) URL.revokeObjectURL(revoke)
    }
  }, [remoteUrl, loadRequested])

  // 播放/暂停控制
  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (active) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [active])

  return (
    <video
      ref={ref}
      muted
      playsInline
      loop
      poster={poster}
      style={
        fadeEdges
          ? {
              position: 'absolute',
              top: 0,
              left: '50%',
              height: '100%',
              aspectRatio: fadeEdges.aspect,
              objectFit,
              transform: `translateX(-50%) ${transform ?? ''}`,
              maskImage: EDGE_FADE,
              WebkitMaskImage: EDGE_FADE,
            }
          : {
              width: '100%',
              height: '100%',
              objectFit,
              objectPosition: 'center center',
              transform,
            }
      }
    />
  )
}
