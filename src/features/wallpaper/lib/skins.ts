// 皮肤清单：每款一对深色 / 浅色视频，随深浅模式自动切换。
// 封面（poster）随包打包在 public/skins/，视频加载完成前垫底；缩略图供设置里的皮肤选择使用。
// 视频来源：motionsites（用户为会员），转存自有地址：花漫深色在 COS（线上旧版本仍在引用），
// 其余在官网 mindtab.cn/videos/skins/（EdgeOne Pages，允许跨域，扩展无需新增域名权限）。
// 植物浮岛、夜空与晚霞原片是镜头推进，已做正放 + 倒放拼接，循环无跳变。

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

const SITE = 'https://mindtab.cn/videos/skins'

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
      url: `${SITE}/flora-light.mp4`,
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
      url: `${SITE}/floating-dark.mp4`,
      poster: '/skins/floating-dark.jpg',
      // 方形视频：完整显示浮岛不放大裁切；左上角有光束不是纯黑，左右边缘渐隐
      fit: 'cover',
      fadeEdges: { aspect: '1 / 1' },
    },
    light: {
      url: `${SITE}/floating-light.mp4`,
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
      url: `${SITE}/starry-dark.mp4`,
      poster: '/skins/starry-dark.jpg',
      fit: 'cover',
      scrim: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.25) 100%)',
    },
    light: {
      url: `${SITE}/starry-light.mp4`,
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
      url: `${SITE}/halo-dark.mp4`,
      poster: '/skins/halo-dark.jpg',
      fit: 'cover',
    },
    light: {
      url: `${SITE}/halo-light.mp4`,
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
