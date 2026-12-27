// chrome.storage.local 的 key 常量。
// 设置项、白名单状态、搜索历史、首次安装标记等都用这里的 key。

export const STORAGE_KEYS = {
  homeCard: 'mt:homeCard',
  darkMode: 'mt:darkMode',
  // 皮肤 ID（见 features/wallpaper/lib/skins.ts），缺省为花漫
  skin: 'mt:skin',
  privacyAgreed: 'mt:privacyAgreed',
  importGuideShown: 'mt:importGuideShown',
  searchHistory: 'mt:searchHistory',
  // 搜索排序增强：frecency（书签打开频次+新近度）与 adaptive（查询词→上次选中）
  searchFrecency: 'mt:searchFrecency',
  searchAdaptive: 'mt:searchAdaptive',
  improveProduct: 'mt:improveProduct',
  lastSeenVersion: 'mt:lastSeenVersion',
  // AI 绑定引导是否已弹出过（每人只弹一次，跳过后靠首页横幅提醒）
  aiGuideShown: 'mt:aiGuideShown',
  // AI 直连配置（provider/apiKey/baseUrl/model），单 key 存整个对象，保证原子读写
  aiConfig: 'mt:aiConfig',
} as const
