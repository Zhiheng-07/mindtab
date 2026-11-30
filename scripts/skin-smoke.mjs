/**
 * 换皮肤冒烟：4 款皮肤 × 深浅两种模式截图；设置 → 外观 → 皮肤切换、多页同步、
 * 视频缓存只留当前皮肤、未知皮肤值回落默认。
 *
 * 用法：npm run build && node scripts/skin-smoke.mjs
 * 截图：screenshots/smoke/skin-*.png
 * 需要能访问视频地址（motionsites CloudFront / 自有 COS）；其余外网请求一律拦截。
 */
import puppeteer from 'puppeteer'
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = await mkdtemp(join(tmpdir(), 'mindtab-skin-smoke-'))
const dist = join(root, 'bundle')
const shots = resolve(here, '../screenshots/smoke')
await mkdir(shots, { recursive: true })
const version = JSON.parse(await readFile(resolve(here, '../package.json'), 'utf8')).version
const VIDEO_HOSTS = ['d8j0ntlcm91z4.cloudfront.net', 'mindtab-assets-1316694721.cos.ap-shanghai.myqcloud.com']
const SKINS = ['flora', 'floating', 'starry', 'halo']

const stamp = 1760000000000
const common = { favicon: '', domain: 'example.invalid', tags: ['fixture'], summary: '示例摘要', contentType: '文章', indexStatus: 'done', createdAt: stamp, lastOpenedAt: stamp, folderId: null }
const names = ['Linear', 'Radix', 'Material', 'Apple', 'Figma', 'Stripe', 'Linear · 产品项目', 'Radix UI Primitives', 'Material Design 3', 'Apple Human Interface Guidelines', 'Figma Auto Layout 指南', 'Stripe Docs', 'Web Content Accessibility Guidelines', 'GitHub Design Systems']
const bookmarks = names.map((title, i) => ({ ...common, id: `s-${i}`, title, url: `https://example.invalid/${i}`, pinnedIn: i < 6 ? ['all'] : [], order: 20 - i }))
const pref = { 'mt:privacyAgreed': 'agreed', 'mt:lastSeenVersion': version, 'mt:aiGuideShown': true, 'mt:importGuideShown': true }

const PASS = (m) => console.log(`  ✅ ${m}`)
let browser
const errors = []

const until = async (fn, ms = 8000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await fn()) return true
    await new Promise((r) => setTimeout(r, 150))
  }
  return false
}

async function seed(page) {
  await page.evaluate(async (bookmarks) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('mindtab'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    await new Promise((res, rej) => {
      const t = db.transaction('bookmarks', 'readwrite')
      for (const b of bookmarks) t.objectStore('bookmarks').put(b)
      t.oncomplete = res; t.onabort = () => rej(t.error)
    })
    db.close()
  }, bookmarks)
}

const setPrefs = (page, prefs) => page.evaluate(async (p) => chrome.storage.local.set(p), prefs)
const getPref = (page, key) => page.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key)
// 当前可见视频层的封面（用来判断显示的是哪款皮肤）
const visiblePoster = (page) => page.evaluate(() => {
  const layers = [...document.querySelectorAll('video')].filter((v) => getComputedStyle(v.parentElement).opacity === '1')
  return layers[0]?.getAttribute('poster') ?? null
})
const cacheKeys = (page) => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('mindtab-video-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('videos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
  const keys = await new Promise((res) => { const r = db.transaction('videos').objectStore('videos').getAllKeys(); r.onsuccess = () => res(r.result) })
  db.close()
  return keys
})

async function openPage(url) {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewport({ width: 1440, height: 900 })
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const u = new URL(req.url())
    if (/^https?:$/.test(u.protocol) && !VIDEO_HOSTS.includes(u.hostname)) void req.abort()
    else void req.continue()
  })
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('button[aria-label="设置"]')
  return page
}

async function reloadAndWaitVideo(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('button[aria-label="设置"]')
  // 等可见层的视频开始播放（播放不了时封面也算正常显示）
  const playing = await until(() => page.evaluate(() => {
    const v = [...document.querySelectorAll('video')].find((el) => getComputedStyle(el.parentElement).opacity === '1')
    return !!v && v.readyState >= 2 && v.currentTime > 0.6
  }), 25000)
  await new Promise((r) => setTimeout(r, 400))
  return playing
}

try {
  await cp(resolve(here, '../dist'), dist, { recursive: true })
  browser = await puppeteer.launch({
    executablePath: process.env.MINDTAB_CHROME || await puppeteer.executablePath(),
    userDataDir: join(root, 'profile'), pipe: true, headless: process.env.MINDTAB_HEADFUL !== '1', enableExtensions: [dist],
    args: ['--disable-sync', '--disable-background-networking', '--disable-component-update', '--autoplay-policy=no-user-gesture-required'],
  })
  const worker = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 12000 })
  const url = `chrome-extension://${new URL(worker.url()).hostname}/src/newtab/index.html`
  const page = await openPage(url)
  await setPrefs(page, { ...pref, 'mt:darkMode': 'dark' })
  await seed(page)

  console.log('📸 4 款皮肤 × 深浅截图')
  for (const skin of SKINS) {
    for (const mode of ['dark', 'light']) {
      await setPrefs(page, { 'mt:skin': skin, 'mt:darkMode': mode })
      const playing = await reloadAndWaitVideo(page)
      const poster = await visiblePoster(page)
      assert.equal(poster, `/skins/${skin}-${mode}.jpg`, `${skin}/${mode} 显示的皮肤不对：${poster}`)
      await page.screenshot({ path: join(shots, `skin-${skin}-${mode}.png`) })
      PASS(`${skin} · ${mode}${playing ? '（视频播放中）' : '（仅封面，视频未在时限内播放）'}`)
    }
  }

  console.log('⚙️ 设置 → 外观')
  await setPrefs(page, { 'mt:skin': 'flora', 'mt:darkMode': 'dark' })
  await reloadAndWaitVideo(page)
  const second = await openPage(url)
  await page.bringToFront()
  await page.click('button[aria-label="设置"]')
  await page.waitForSelector('[role=radiogroup][aria-label="皮肤"]')
  await new Promise((r) => setTimeout(r, 600)) // 等弹窗淡入动画结束
  await page.screenshot({ path: join(shots, 'skin-settings-dark.png') })
  const radios = await page.$$eval('[role=radiogroup][aria-label="皮肤"] [role=radio]', (els) => els.map((e) => [e.textContent, e.getAttribute('aria-checked')]))
  assert.equal(radios.length, 4)
  assert.deepEqual(radios.map((r) => r[1]), ['true', 'false', 'false', 'false'])
  PASS('外观分区显示 4 款皮肤，花漫选中')

  const starry = (await page.$$('[role=radiogroup][aria-label="皮肤"] [role=radio]'))[2]
  await starry.click()
  assert.ok(await until(async () => (await getPref(page, 'mt:skin')) === 'starry'), '点击后 mt:skin 未写入')
  assert.ok(await until(async () => (await visiblePoster(page)) === '/skins/starry-dark.jpg'), '本页壁纸未切换')
  PASS('点选「夜空与晚霞」：已保存，本页壁纸切换')
  assert.ok(await until(async () => (await visiblePoster(second)) === '/skins/starry-dark.jpg'), '另一页未同步')
  PASS('另一个 MindTab 页面同步切换')
  await page.screenshot({ path: join(shots, 'skin-settings-switched.png') })

  await setPrefs(page, { 'mt:darkMode': 'light' })
  await page.reload({ waitUntil: 'load' })
  await page.click('button[aria-label="设置"]')
  await page.waitForSelector('[role=radiogroup][aria-label="皮肤"]')
  await new Promise((r) => setTimeout(r, 600))
  await page.screenshot({ path: join(shots, 'skin-settings-light.png') })
  await page.keyboard.press('Escape')

  // 等后台缓存下载完再检查：只应留下当前皮肤的视频
  const keep = await page.evaluate(() => [...document.querySelectorAll('video')].map((v) => v.getAttribute('poster')))
  assert.ok(keep.every((p) => p?.startsWith('/skins/starry-')))
  await new Promise((r) => setTimeout(r, 4000))
  await second.close()
  await setPrefs(page, { 'mt:darkMode': 'dark' })
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('button[aria-label="设置"]')
  const okCache = await until(async () => {
    const keys = await cacheKeys(page)
    return keys.length > 0 && keys.every((k) => k.includes('hf_20260407_043131') || k.includes('hf_20260912_111243'))
  }, 30000)
  assert.ok(okCache, `视频缓存未只留当前皮肤：${JSON.stringify(await cacheKeys(page))}`)
  PASS('视频缓存只保留当前皮肤')

  await setPrefs(page, { 'mt:skin': 'no-such-skin' })
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('button[aria-label="设置"]')
  assert.ok(await until(async () => (await visiblePoster(page)) === '/skins/flora-dark.jpg'), '未知皮肤值未回落到花漫')
  PASS('未知皮肤值回落到默认「花漫」')

  assert.deepEqual(errors, [], `页面报错：${errors.join(' | ')}`)
  console.log('\n🎉 换皮肤冒烟通过，截图在 screenshots/smoke/skin-*.png')
} catch (e) {
  console.error('❌', e.message)
  process.exitCode = 1
} finally {
  await browser?.close()
  await rm(root, { recursive: true, force: true })
}
