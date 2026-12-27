/** Chrome extension regression with a disposable profile. Optional v0.2.8 dist argument tests real same-ID upgrade. */
import puppeteer from 'puppeteer'
import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = await mkdtemp(join(tmpdir(), 'mindtab-groups-smoke-'))
const dist = join(root, 'bundle')
const candidate = resolve(dirname(fileURLToPath(import.meta.url)), '../dist')
const baseline = process.argv[2] ? resolve(process.argv[2]) : undefined
const chrome = process.env.MINDTAB_CHROME || await puppeteer.executablePath()
const seed = (() => {
  const stamp = 1760000000000
  const folders = [
    { id: 'old-root', name: '原有归档', parentId: null, order: 1, createdAt: stamp },
    { id: 'old-child', name: '旧子文件夹', parentId: 'old-root', order: 2, createdAt: stamp },
    { id: 'empty-folder', name: '空文件夹测试', parentId: null, order: 3, createdAt: stamp },
  ]
  const common = { favicon: '', domain: 'example.invalid', tags: ['fixture'], summary: 'Existing fixture summary', contentType: '文章', indexStatus: 'done', createdAt: stamp, lastOpenedAt: stamp }
  const bookmarks = Array.from({ length: 14 }, (_, i) => ({
    ...common, id: `sample-${i}`, title: i < 3 ? ['Zebra Alpha', 'Zebra Beta', 'Zebra Gamma'][i] : `Bookmark ${i}`,
    url: `https://example.invalid/${i}`, folderId: 'old-child', pinnedIn: i === 13 ? ['all', 'old-child'] : [], order: 14 - i,
  }))
  const pending = [{ ...common, id: 'legacy-pending', title: 'Legacy Pending', url: 'https://example.invalid/pending' }]
  return { folders, bookmarks, pending }
})()

let browser
let inspectedPage
const allErrors = []
// 已看过当前版本的更新弹窗，避免弹窗遮挡后续点击
const currentVersion = JSON.parse(await readFile(resolve(dirname(fileURLToPath(import.meta.url)), '../package.json'), 'utf8')).version
const pref = { 'mt:darkMode': 'dark', 'mt:privacyAgreed': 'agreed', 'mt:lastSeenVersion': currentVersion, 'mt:aiGuideShown': true, 'mt:importGuideShown': true }
const openDb = (page, write, data) => page.evaluate(async ({ write, data }) => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('mindtab')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    const tables = [...db.objectStoreNames]
    return await new Promise((resolve, reject) => {
      const t = db.transaction(tables, write ? 'readwrite' : 'readonly')
      const requests = []
      for (const store of tables) {
        const s = t.objectStore(store)
        if (write) for (const item of data[store] ?? []) s.put(item)
        requests.push([store, s.getAll()])
      }
      t.onabort = () => reject(t.error)
      t.oncomplete = () => resolve({ version: db.version, ...Object.fromEntries(requests.map(([name, req]) => [name, req.result])) })
    })
  } finally { db.close() }
}, { write, data })

function textElement(page, selector, text, mode = 'exact') {
  const locate = async () => {
    const handle = await page.waitForFunction((sel, text, mode) => {
      const nodes = [...document.querySelectorAll(sel)]
      return nodes.find((el) => {
        const t = el.textContent.trim()
        return el.getBoundingClientRect().width > 0 &&
          (mode === 'contains' ? t.includes(text) : mode === 'starts' ? t.startsWith(text) : t === text)
      })
    }, { polling: 100 }, selector, text, mode)
    return handle.asElement()
  }
  return {
    waitHandle: locate,
    wait: async () => { await (await locate()).dispose() },
    click: async (opts) => {
      const el = await locate()
      try { await el.click(opts) } finally { await el.dispose() }
    },
  }
}
const byText = (page, selector, text) => textElement(page, selector, text)
const tap = (page, selector, text) => byText(page, selector, text).click()
const heading = (page, text) => byText(page, 'h1', text).wait()
const card = (page, name) => textElement(page, 'article', name, 'contains')
const menu = (page, text) => tap(page, '[role=menuitem]', text)
const until = async (fn) => {
  for (let i = 0; i < 60; i++) {
    if (await fn()) return
    await new Promise((r) => setTimeout(r, 100))
  }
  assert.fail('Timed out waiting for browser state')
}
async function openPage(url, width = 1440) {
  const page = await browser.newPage()
  inspectedPage = page
  page.on('pageerror', (e) => allErrors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.setViewport({ width, height: 880 })
  await page.goto(url, { waitUntil: 'load' })
  try { await page.waitForSelector('button[aria-label="设置"]') }
  catch (error) {
    console.error({ url: page.url(), errors: allErrors, body: await page.evaluate(() => document.body?.innerText?.slice(0, 600)) })
    throw error
  }
  return page
}

// 侧栏默认收起：需要操作侧栏的页面每次加载后先打开
async function openSidebar(page) {
  assert.equal(await page.$('aside[aria-label="分组侧栏"]'), null, '新开页面侧栏应默认收起')
  await page.locator('button[aria-label="打开侧导栏"]').click()
  await page.waitForSelector('aside[aria-label="分组侧栏"]')
}

async function createNamed(page, label) {
  await page.locator('input[aria-label="分组名称"]').fill(label)
  await tap(page, '[role=dialog] button', '创建')
  await heading(page, label)
}

async function drag(page, from, target) {
  await from.wait()
  await target.wait()
  const a = await from.waitHandle()
  const b = await target.waitHandle()
  const rect = await a.boundingBox()
  const destination = await b.boundingBox()
  assert(rect && destination)
  const x = rect.x + rect.width / 2
  const y = rect.y + 20
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 12, y, { steps: 3 })
  await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, { steps: 28 })
  await page.mouse.up()
}

try {
  await cp(baseline ?? candidate, dist, { recursive: true })
  browser = await puppeteer.launch({
    executablePath: chrome, userDataDir: join(root, 'profile'), pipe: true, headless: process.env.MINDTAB_HEADFUL !== '1', enableExtensions: [dist],
    args: ['--disable-sync', '--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND'],
  })
  const worker = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 12000 })
  const id = new URL(worker.url()).hostname
  const url = `chrome-extension://${id}/src/newtab/index.html`
  let page = await openPage(url)
  await page.evaluate(async (prefs) => chrome.storage.local.set(prefs), pref)
  await page.reload()
  if (!baseline) {
    await heading(page, '全部收藏')
    assert.equal(await page.$('[data-quick-scope]'), null)
    assert.equal(await page.$('button[aria-label="设置日期卡片"]'), null)
    await openSidebar(page)
    await byText(page, 'aside button', '导入书签 HTML').wait()
  }
  const initial = await openDb(page, true, seed)
  if (baseline) {
    assert.equal(initial.version, 3)
    const ext = await browser.newPage()
    await ext.goto('chrome://extensions/')
    const devToggle = await ext.waitForSelector('extensions-manager >>> extensions-toolbar >>> cr-toggle#devMode')
    if (!(await devToggle.evaluate((t) => t.checked))) await devToggle.click()
    await ext.waitForFunction(() => document.querySelector('extensions-manager')?.shadowRoot?.querySelector('extensions-toolbar')?.shadowRoot?.querySelector('#devMode')?.checked === true)
    const oldSecond = await openPage(url)
    await oldSecond.reload()
    await cp(candidate, dist, { recursive: true, force: true })
    await page.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 30) })
    await browser.waitForTarget((t) => t !== worker && t.type() === 'service_worker' && t.url().startsWith(`chrome-extension://${id}/`), { timeout: 10000 }).catch(() => null)
    // Older tabs can hold an old IndexedDB connection until closed. Verify that reopening can upgrade.
    for (const tab of await browser.pages()) await tab.close()
    page = await openPage(url)
    await page.waitForFunction(() => document.querySelector('h1')?.textContent === '全部收藏')
    assert.equal(await page.evaluate(() => chrome.runtime.id), id)
    assert.deepEqual(await page.evaluate((keys) => chrome.storage.local.get(keys), Object.keys(pref)), pref)
    const upgraded = await openDb(page)
    assert.deepEqual(upgraded, { ...initial, version: 4, groups: [] })
    console.log('PASS: same extension ID, v3 → v4; 14 existing bookmarks, folders, pins, pending, settings preserved')
  } else {
    await page.reload()
    await heading(page, '全部收藏')
  }

  await openSidebar(page)
  const peer = await openPage(url)
  await heading(peer, '全部收藏')
  await openSidebar(peer)
  await page.bringToFront()
  inspectedPage = page
  const quick = (title) => byText(page, 'nav[aria-label="快速切换分组"] button', title)
  const side = (title) => page.locator(`nav[aria-label="全部分组"] button[title="${title}"]`)
  const all = () => quick('全部').click()
  await side('原有归档').wait()
  await side('旧子文件夹').click()
  await heading(page, '旧子文件夹')
  await page.waitForFunction(() => document.querySelector('nav[aria-label="快速切换分组"] [aria-current=true]')?.textContent.includes('旧子文件夹'))
  await all()
  await page.locator('button[aria-label="添加分组"]').click()
  await createNamed(page, '设计参考')
  await byText(page, 'nav[aria-label="快速切换分组"] button[aria-current=true]', '设计参考').wait()
  await page.locator('nav[aria-label="全部分组"] button[title="设计参考"][aria-current=true]').wait()
  await peer.locator('nav button[title="设计参考"]').wait()
  await all()
  await drag(page, card(page, 'Zebra Alpha'), side('设计参考'))
  await until(async () => (await openDb(page)).bookmarks.find((b) => b.id === 'sample-0').groupIds?.length === 1)
  await drag(page, card(page, 'Zebra Beta'), quick('设计参考'))
  await until(async () => (await openDb(page)).bookmarks.find((b) => b.id === 'sample-1').groupIds?.length === 1)
  await drag(page, card(page, 'Zebra Gamma'), page.locator('button[aria-label="添加分组"]'))
  await createNamed(page, '拖入新组')
  await card(page, 'Zebra Gamma').wait()
  await all()
  await card(page, 'Zebra Gamma').click({ button: 'right' })
  await menu(page, '加入或移出分组')
  await textElement(page, '[role=dialog] button', '设计参考', 'starts').click()
  await until(async () => (await openDb(peer)).bookmarks.find((b) => b.id === 'sample-2').groupIds?.length === 2)
  await tap(page, '[role=dialog] button', '完成')
  await quick('设计参考').click()
  const before = await openDb(page)
  for (const item of before.bookmarks) {
    const { groupIds: _groups, ...fields } = item
    assert.deepEqual(fields, initial.bookmarks.find((b) => b.id === item.id))
  }
  // Sorting actions in a group do not reorder the original library.
  await drag(page, card(page, 'Zebra Gamma'), card(page, 'Zebra Alpha'))
  // 拖放结束后 dnd-kit 会在 50ms 内吞掉下一次 click（防松手误触）；脚本操作远快于真人，等它解除再做键盘步骤
  await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual((await openDb(page)).bookmarks, before.bookmarks)
  console.log('PASS: sidebar/quick sync, two distinct drag targets, drag-create, right-click and original records/order unchanged')

  // Tab from the sortable card to the app's focusable grouping action.
  const alphaGroup = 'article button[aria-label="管理分组：Zebra Alpha"]'
  await page.$eval(alphaGroup, (button) => button.closest('article').querySelector('button:not([aria-haspopup])').focus())
  await page.keyboard.press('Tab')
  assert(await page.$eval(alphaGroup, (button) => document.activeElement === button))
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role=dialog] button[aria-pressed=true]')
  await page.keyboard.press('Escape')
  await page.waitForFunction((selector) => document.activeElement === document.querySelector(selector), {}, alphaGroup)
  assert.deepEqual(await openDb(page), before)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true')
  await page.keyboard.press('Space')
  await until(async () => (await openDb(page)).bookmarks.find((b) => b.id === 'sample-0').groupIds.length === 0)
  await page.waitForSelector(alphaGroup, { hidden: true })
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement?.matches('h1[data-group-focus-fallback]'))
  assert.equal(await page.$eval('h1', (h) => h.textContent), '设计参考')
  await all()
  await drag(page, card(page, 'Zebra Alpha'), side('设计参考'))
  await until(async () => (await openDb(page)).bookmarks.find((b) => b.id === 'sample-0').groupIds.length === 1)
  assert.deepEqual(await openDb(page), before)
  // 「全部」里把卡片拖到另一张卡片上：不改顺序，也没有「手动」排序
  await drag(page, card(page, 'Zebra Gamma'), card(page, 'Zebra Alpha'))
  await new Promise((r) => setTimeout(r, 300))
  assert.deepEqual(await openDb(page), before)
  assert.deepEqual(await page.$$eval('[role=radiogroup][aria-label="排序方式"] [role=radio]', (els) => els.map((el) => el.textContent)), ['最近打开', '最早收藏', '字母'])

  // Exercise actual touch tap and verify it doesn't open the bookmarked URL.
  const touch = await openPage(url, 768)
  await touch.setViewport({ width: 768, height: 880, hasTouch: true })
  await touch.reload()
  await heading(touch, '全部收藏')
  const pinnedGroup = '[aria-label="置顶书签"] button[aria-label="管理分组：Bookmark 13"]'
  await touch.waitForFunction((s) => matchMedia('(any-pointer:coarse)').matches && getComputedStyle(document.querySelector(s)).opacity === '1', {}, pinnedGroup)
  const openTabsBefore = (await browser.pages()).length
  await touch.tap(pinnedGroup)
  await byText(touch, '[role=dialog] h2', '加入或移出分组').wait()
  const touchDialogGroup = await textElement(touch, '[role=dialog] button', '拖入新组', 'starts').waitHandle()
  await touchDialogGroup.tap()
  const pinnedBefore = before.bookmarks.find((b) => b.id === 'sample-13')
  const touchGroup = before.groups.find((g) => g.name === '拖入新组')
  await until(async () => (await openDb(touch)).bookmarks.find((b) => b.id === pinnedBefore.id).groupIds?.includes(touchGroup.id))
  const pinnedAfter = (await openDb(touch)).bookmarks.find((b) => b.id === pinnedBefore.id)
  assert.deepEqual(pinnedAfter, { ...pinnedBefore, groupIds: [touchGroup.id] })
  assert.equal((await browser.pages()).length, openTabsBefore)
  assert.equal(touch.url(), url)
  await touchDialogGroup.tap()
  await until(async () => (await openDb(touch)).bookmarks.find((b) => b.id === pinnedBefore.id).groupIds.length === 0)
  await touch.close()
  await page.bringToFront()
  console.log('PASS: keyboard Enter/Space, Escape and focus recovery; touch on pinned group control without navigation')

  for (let n = 3; n <= 6; n++) {
    await page.locator('button[aria-label="添加分组"]').click()
    await createNamed(page, `候选组 ${n}`)
  }
  await all()
  const quickIds = await page.$$eval('[data-quick-scope]', (buttons) => buttons.map((b) => b.textContent))
  assert(quickIds.length <= 4)
  await page.locator('button[aria-label^="更多分组"]').click()
  await menu(page, '候选组 6')
  await heading(page, '候选组 6')
  await byText(page, 'nav[aria-label="快速切换分组"] button[aria-current=true]', '候选组 6').wait()
  const narrow = await openPage(url, 375)
  await heading(narrow, '全部收藏')
  assert.equal(await narrow.$('aside[aria-label="分组侧栏"]'), null)
  assert(await narrow.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await narrow.locator('button[aria-label="打开侧导栏"]').click()
  await byText(narrow, 'aside button', '导入书签 HTML').wait()
  await narrow.locator('aside button[title="设计参考"]').click()
  await heading(narrow, '设计参考')
  await narrow.waitForFunction(() => !document.querySelector('aside[aria-label="分组侧栏"]'))
  await narrow.close()
  await page.bringToFront()
  inspectedPage = page

  await side('设计参考').click({ button: 'right' })
  await menu(page, '重命名')
  await page.locator('input[aria-label="分组名称"]').fill('设计回顾')
  await tap(page, '[role=dialog] button', '保存')
  await peer.bringToFront()
  await peer.locator('aside button[title="设计回顾"]').click()
  await heading(peer, '设计回顾')
  await page.bringToFront()
  await side('设计回顾').click({ button: 'right' })
  await menu(page, '解散分组')
  await tap(page, '[role=alertdialog] button', '解散')
  await peer.bringToFront()
  inspectedPage = peer
  await heading(peer, '全部收藏')
  await page.bringToFront()
  inspectedPage = page
  assert.equal((await openDb(page)).bookmarks.length, initial.bookmarks.length)

  await tap(page, 'aside button', '清理空文件夹')
  await until(async () => !(await openDb(page)).folders.some((f) => f.id === 'empty-folder'))
  const data = await openDb(page)
  assert(data.folders.some((f) => f.id === 'old-child' && f.parentId === 'old-root'))
  assert(data.groups.some((g) => g.name === '候选组 6'))
  const html = join(root, 'fixture.html')
  await writeFile(html, `<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>Bookmarks</TITLE>
    <DL><DT><H3>Bookmarks Bar</H3><DL>
      <DT><H3>AB</H3><DL><DT><H3>C</H3><DL>
        <DT><A HREF="https://example.invalid/imported">Imported fixture</A>
      </DL></DL>
      <DT><H3>A</H3><DL><DT><H3>BC</H3><DL>
        <DT><A HREF="https://example.invalid/2">Zebra Gamma</A>
      </DL></DL>
    </DL></DL>`)
  await peer.evaluate(() => {
    void navigator.locks.request('mindtab:library-tree', () => new Promise((resolve) => { window.releaseFixtureLock = resolve }))
  })
  const lockCount = (kind, count) => page.evaluate(async (kind, count) =>
    (await navigator.locks.query())[kind].filter((lock) => lock.name === 'mindtab:library-tree').length === count, kind, count)
  await until(() => lockCount('held', 1))
  const input = await page.$('aside input[type=file]')
  await input.uploadFile(html)
  await until(() => lockCount('pending', 1))
  await peer.bringToFront()
  inspectedPage = peer
  await tap(peer, 'aside button', '清理空文件夹')
  await until(() => lockCount('pending', 2))
  await peer.evaluate(() => window.releaseFixtureLock())
  await until(() => lockCount('held', 0))
  await page.bringToFront()
  inspectedPage = page
  const imported = await openDb(page)
  const first = imported.bookmarks.find((b) => b.title === 'Imported fixture')
  const duplicate = imported.bookmarks.find((b) => b.id === 'sample-2')
  assert(first && duplicate)
  const inFolder = (b) => {
    const child = imported.folders.find((f) => f.id === b.folderId)
    return [imported.folders.find((f) => f.id === child?.parentId)?.name, child?.name]
  }
  assert.deepEqual(inFolder(first), ['AB', 'C'])
  assert.deepEqual(inFolder(duplicate), ['A', 'BC'])
  assert.deepEqual(duplicate.groupIds, data.bookmarks.find((b) => b.id === 'sample-2').groupIds)
  assert(imported.bookmarks.every((b) => b.folderId === null || imported.folders.some((f) => f.id === b.folderId)))
  console.log('PASS: overflow/resize, rename/dissolve, nested HTML import and cross-tab cleanup, no orphan folders or lost groups')

  assert.equal(await page.$('button[aria-label="设置日期卡片"]'), null)
  await page.locator('button[aria-label="设置"]').click()
  await tap(page, '[role=radiogroup][aria-label="首页卡片"] button', '日期倒数')
  await page.waitForSelector('input[aria-label="目标日期"]')
  await page.$eval('input[aria-label="目标日期"]', (el) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '2028-02-29')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await until(async () => await page.evaluate(async () => (await chrome.storage.local.get('mt:homeCard'))['mt:homeCard']?.date === '2028-02-29'))
  await page.keyboard.press('Escape')
  await page.waitForSelector('[role=radiogroup][aria-label="首页卡片"]', { hidden: true })
  const dateCard = page.locator('button[aria-label="设置日期卡片"]')
  await dateCard.click({ button: 'right' })
  await menu(page, '显示北京时间')
  await page.waitForFunction(() => document.querySelector('button[aria-label="设置日期卡片"]')?.textContent.includes('北京时间'))
  await page.reload()
  await dateCard.click({ button: 'right' })
  await menu(page, '显示日期倒数')
  await until(async () => await page.evaluate(async () => {
    const value = (await chrome.storage.local.get('mt:homeCard'))['mt:homeCard']
    return value?.mode === 'countdown' && value.date === '2028-02-29'
  }))
  const search = page.locator('input[placeholder="用自然语言找回收藏…"]')
  await page.keyboard.down('Meta')
  await page.keyboard.press('k')
  await page.keyboard.up('Meta')
  await search.fill('Zebra Alpha')
  await textElement(page, '[data-search-panel] button', 'Zebra Alpha', 'contains').wait()
  await page.keyboard.press('Escape')
  // 搜索框按内容区居中：常驻侧栏（≥1100px）时扣除侧栏宽度
  const pill = await page.$eval('.search-input', (input) => {
    const { left, width, bottom } = input.parentElement.parentElement.getBoundingClientRect()
    const vw = document.documentElement.clientWidth
    const aside = document.querySelector('aside[aria-label="分组侧栏"]')
    const inset = aside && window.innerWidth >= 1100 ? aside.getBoundingClientRect().right : 0
    return { centerOffset: left + width / 2 - (inset + (vw - inset) / 2), bottomOffset: document.documentElement.clientHeight - bottom }
  })
  assert(Math.abs(pill.centerOffset) < 8, JSON.stringify(pill))
  assert(Math.abs(pill.bottomOffset - 24) < 2)

  // 菜单、设置固定在窗口左右上角；「内容类型」与排序器同一行
  const layout = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect()
    const type = box('button[aria-label="按内容类型筛选"]'), sort = box('[role=radiogroup][aria-label="排序方式"]')
    return { menuLeft: box('header button[aria-label="打开侧导栏"]').left - box('header').left, settingsRight: box('header').right - box('header button[aria-label="设置"]').right, rowOffset: type.top - sort.top, gap: type.left - sort.right }
  })
  assert(Math.abs(layout.menuLeft - 24) < 1 && Math.abs(layout.settingsRight - 24) < 1 && Math.abs(layout.rowOffset) < 1 && Math.abs(layout.gap - 8) < 1, JSON.stringify(layout))

  const screenshot = process.env.MINDTAB_SMOKE_PNG
  if (screenshot) {
    await page.locator('main button[aria-label="关闭提示"]').click()
    await page.locator('header button[aria-label^="待确认收藏"]').click()
    await page.locator('button[aria-label="确认归入收藏库"]').click()
    await page.waitForSelector('[aria-label="待确认收藏面板"]', { hidden: true })
    await page.screenshot({ path: screenshot })
  }
  // Test the UI cap without creating dozens of fixture groups through dialogs.
  const partial = await openDb(page)
  const moreGroups = Array.from({ length: 50 - partial.groups.length }, (_, i) => ({
    id: `capacity-${i}`, name: `容量测试 ${i}`, createdAt: 1760000000000 + i,
  }))
  await openDb(page, true, { groups: moreGroups })
  await page.reload()
  await page.waitForSelector('button[aria-label="添加分组"]:disabled')
  await openSidebar(page)
  const gammaGroup = 'article button[aria-label="管理分组：Zebra Gamma"]'
  await page.$eval(gammaGroup, (button) => button.focus())
  await page.keyboard.press('Enter')
  await byText(page, '[role=dialog] button:disabled', '新建分组').wait()
  await page.keyboard.press('Escape')
  assert.equal((await openDb(page)).groups.length, 50)
  console.log('PASS: both creation entry points correctly disable at 50 groups')

  await peer.bringToFront()
  inspectedPage = peer
  await peer.locator('button[aria-label="设置"]').click()
  await tap(peer, 'button', '清空')
  await tap(peer, '[role=alertdialog] button', '取消')
  assert((await openDb(page)).groups.length > 0)
  await tap(peer, 'button', '清空')
  await tap(peer, '[role=alertdialog] button', '确认清空')
  await page.bringToFront()
  inspectedPage = page
  await page.waitForFunction(() => !document.querySelector('nav button[title="拖入新组"]'))
  const cleared = await openDb(page)
  assert.deepEqual(cleared, { version: 4, bookmarks: [], folders: [], groups: [], pending: [] })
  assert.deepEqual(allErrors, [])
  console.log('PASS: optional date/Beijing switch and persistence, original search, cross-tab confirmed reset and cancel')
} catch (error) {
  if (inspectedPage && !inspectedPage.isClosed()) {
    console.error('Browser diagnostics:', await inspectedPage.evaluate(() => ({
      title: document.querySelector('h1')?.textContent,
      dialog: document.querySelector('[role=dialog]')?.textContent?.slice(0, 500),
      body: document.body.innerText?.slice(0, 900),
    })).catch(() => null), allErrors)
  }
  throw error
} finally {
  await browser?.close()
  await rm(root, { recursive: true, force: true })
}
