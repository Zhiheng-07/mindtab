// 皮肤清单：每款一对深色 / 浅色视频，随深浅模式自动切换。
// 封面（poster）随包打包在 public/skins/，视频加载完成前垫底；缩略图供设置里的皮肤选择使用。
// 视频来源：motionsites（用户为会员）；A 花漫深色已转存 COS，其余直链 motionsites CloudFront。

export interface SkinVariant {
  /** 视频地址（MP4 或 HLS） */
  url: string
  /** 首帧封面，加载完成前显示 */
  poster: string
  fit: 'cover' | 'contain'
  /** 视频位移（CSS transform） */
  transform?: string
  /** 压暗 / 提亮层（CSS background），保证壁纸上的文字可读 */
  scrim?: string
  /** 按视频原比例铺满高度、水平居中，左右边缘渐隐到底色（视频四周不是纯黑时避免露出硬边） */
  fadeEdges?: { aspect: string }
}

export interface Skin {
  id: string
  name: string
  /** 设置里名称下方的一句话 */
  hint: string
  /** 缩略图：左深右浅 */
  thumb: string
  dark: SkinVariant
  light: SkinVariant
}

const MS = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P'

export const SKINS: Skin[] = [
  {
    id: 'flora',
    name: '花漫',
    hint: '默认',
    thumb: '/skins/flora-thumb.jpg',
    dark: {
      url: 'https://mindtab-assets-1316694721.cos.ap-shanghai.myqcloud.com/videos/pingpong.mp4',
      poster: '/skins/flora-dark.jpg',
      fit: 'contain',
      transform: 'translateY(15%)',
    },
    light: {
      url: `${MS}/hf_20260525_054404_f1935fea-5c67-4e9c-a5d1-80fa249ccb33.mp4`,
      poster: '/skins/flora-light.jpg',
      fit: 'cover',
    },
  },
  {
    id: 'floating',
    name: '植物浮岛',
    hint: '悬浮的小森林',
    thumb: '/skins/floating-thumb.jpg',
    dark: {
      url: `${MS}/hf_20260702_102608_5fa1187d-9ac6-44fb-82ab-54376200abc0.mp4`,
      poster: '/skins/floating-dark.jpg',
      // 方形视频：完整显示浮岛不放大裁切；左上角有光束不是纯黑，左右边缘渐隐
      fit: 'cover',
      fadeEdges: { aspect: '1 / 1' },
    },
    light: {
      url: `${MS}/hf_20260527_061033_0f369854-8849-4214-8787-9181479c8121.mp4`,
      poster: '/skins/floating-light.jpg',
      fit: 'cover',
    },
  },
  {
    id: 'starry',
    name: '夜空与晚霞',
    hint: '傍晚的天空',
    thumb: '/skins/starry-thumb.jpg',
    dark: {
      url: `${MS}/hf_20260407_043131_ebe2f0b5-9acc-4a4f-b2c1-7297f1a3beb9.mp4`,
      poster: '/skins/starry-dark.jpg',
      fit: 'cover',
      scrim: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.25) 100%)',
    },
    light: {
      url: `${MS}/hf_20260912_111243_26a0a351-0bff-4c24-9872-14c77a2726f6.mp4`,
      poster: '/skins/starry-light.jpg',
      fit: 'cover',
      scrim: 'linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.15) 100%)',
    },
  },
  {
    id: 'halo',
    name: '极简光晕',
    hint: '最安静',
    thumb: '/skins/halo-thumb.jpg',
    dark: {
      url: `${MS}/hf_20260508_064209_0cb7d815-ff61-4caa-a6d5-bbff145ab272.mp4`,
      poster: '/skins/halo-dark.jpg',
      fit: 'cover',
    },
    light: {
      url: `${MS}/hf_20260302_094301_a14978cb-069c-4fdb-a8cb-57d2d0de50fb.mp4`,
      poster: '/skins/halo-light.jpg',
      fit: 'cover',
      scrim: 'linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.10) 100%)',
    },
  },
]

export const DEFAULT_SKIN_ID = 'flora'

/** 根据 ID 查找皮肤，找不到（如旧版本存的值）返回默认 */
export function getSkin(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0]
}

/** 某款皮肤用到的全部视频地址（清缓存时保留它们） */
export function skinVideoUrls(skin: Skin): string[] {
  return [skin.dark.url, skin.light.url]
}
