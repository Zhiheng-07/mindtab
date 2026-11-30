/** Simulate an unpacked Chrome update/recovery, never using the signed Store item or the real profile. */
import puppeteer from 'puppeteer'
import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [baseline, bridge, feature] = process.argv.slice(2).map((arg) => resolve(arg))
assert(baseline && bridge && feature, 'Usage: node scripts/compatible-recovery-smoke.mjs <v0.2.8 dist> <v0.2.9 dist> <v0.3.0 dist>')
const dir = await mkdtemp(join(tmpdir(), 'mindtab-compatible-recovery-'))
const dist = join(dir, 'extension')
const manifestVersion = '0.2.8'
const pref = { 'mt:darkMode': 'dark', 'mt:privacyAgreed': 'agreed', 'mt:aiGuideShown': true, 'mt:importGuideShown': true, 'mt:lastSeenVersion': manifestVersion, 'mt:recoveryProbe': 'sentinel' }
const item = {
  id: 'old-item', url: 'https://example.invalid/old', title: 'Existing collection item', favicon: '',
  domain: 'example.invalid', tags: ['fixture'], summary: 'A saved summary', contentType: '文章',
  folderId: 'child', pinnedIn: ['all', 'child'], createdAt: 1760000000000,
  lastOpenedAt: 1760000000000, order: 1, indexStatus: 'done',
}
const fixture = {
  bookmarks: [item],
  pending: [{ ...item, id: 'old-pending', url: 'https://example.invalid/pending' }],
  folders: [
    { id: 'parent', parentId: null, name: '既有父文件夹', order: 1, createdAt: item.createdAt },
    { id: 'child', parentId: 'parent', name: '既有子文件夹', order: 2, createdAt: item.createdAt },
  ],
}
const group = { id: 'used-group', name: '已使用分组', createdAt: item.createdAt }
const empty = { id: 'empty-group', name: '未使用分组', createdAt: item.createdAt }
const readManifest = async (path) => JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'))
const manifest = await readManifest(baseline)
for (const source of [bridge, feature]) {
  const other = await readManifest(source)
  for (const field of ['permissions', 'optional_permissions', 'host_permissions', 'optional_host_permissions']) {
    assert.deepEqual(other[field], manifest[field], field)
  }
}

let browser
let page
let id
let url
const errors = []
const db = (data) => page.evaluate(async (payload) => {
  const connection = await new Promise((resolveDb, reject) => {
    const request = indexedDB.open('mindtab')
    request.onsuccess = () => resolveDb(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    const names = [...connection.objectStoreNames]
    return await new Promise((resolveData, reject) => {
      const tx = connection.transaction(names, payload ? 'readwrite' : 'readonly')
      const requests = names.map((name) => {
        const store = tx.objectStore(name)
        for (const item of payload?.[name] ?? []) store.put(item)
        return [name, store.getAll()]
      })
      tx.onabort = () => reject(tx.error)
      tx.oncomplete = () => resolveData({
        version: connection.version,
        ...Object.fromEntries(requests.map(([name, request]) => [name, request.result])),
      })
    })
  } finally { connection.close() }
}, data)

async function stage(source, version) {
  await cp(source, dist, { recursive: true, force: true })
  await writeFile(join(dist, 'manifest.json'), JSON.stringify({ ...await readManifest(source), version }))
}

async function navigate(version) {
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('button[aria-label="设置"]')
  assert.deepEqual(await page.evaluate(() => [chrome.runtime.id, chrome.runtime.getManifest().version]), [id, version])
  page.on('pageerror', (e) => errors.push(e.message))
  // 真实发布包（如 0.2.9）会弹版本更新窗口，遮罩会吃掉后续点击：出现就点「知道了」
  await new Promise((r) => setTimeout(r, 600))
  await page.evaluate(() => {
    const ok = [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === '知道了')
    ok?.click()
  })
  await new Promise((r) => setTimeout(r, 300))
}

async function swap(source, version) {
  await stage(source, version)
  // Chrome can close extension tabs during reload; opening a new page need not
  // wait for a worker that might remain idle until the new page issues a message.
  await page.evaluate(() => setTimeout(() => chrome.runtime.reload(), 30))
  await new Promise((r) => setTimeout(r, 800))
  const old = page
  page = await browser.newPage()
  page.setDefaultTimeout(7000)
  if (!old.isClosed()) await old.close().catch((error) => {
    if (!old.isClosed() && !error.message.includes('No target with given id')) throw error
  })
  await navigate(version)
}

async function clickText(selector, label) {
  const button = (await page.waitForFunction((selector, label) =>
    [...document.querySelectorAll(selector)].find((el) => el.textContent.trim() === label && el.getBoundingClientRect().width > 0),
  {}, selector, label)).asElement()
  await button.click()
  await button.dispose()
}

async function until(fn) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (await fn()) return
    await new Promise((r) => setTimeout(r, 100))
  }
  assert.fail('Timed out waiting for persisted state')
}

try {
  await stage(baseline, '0.2.8')
  browser = await puppeteer.launch({
    executablePath: process.env.MINDTAB_CHROME || await puppeteer.executablePath(),
    userDataDir: join(dir, 'profile'), pipe: true, enableExtensions: [dist],
    args: ['--disable-sync', '--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND'],
  })
  const target = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
  id = new URL(target.url()).hostname
  url = `chrome-extension://${id}/src/newtab/index.html`
  page = await browser.newPage()
  page.setDefaultTimeout(7000)
  await navigate('0.2.8')
  await page.evaluate((data) => chrome.storage.local.set(data), pref)
  // The app's own hydrate creates the schema; fixtures never perform a schema migration.
  await until(async () => (await db()).version === 3)
  const older = await db(fixture)
  assert.equal(older.version, 3)
  const extensions = await browser.newPage()
  await extensions.goto('chrome://extensions/')
  const devMode = await extensions.waitForSelector('extensions-manager >>> extensions-toolbar >>> cr-toggle#devMode')
  if (!await devMode.evaluate((control) => control.checked)) await devMode.click()
  await extensions.waitForFunction(() => document.querySelector('extensions-manager')?.shadowRoot
    ?.querySelector('extensions-toolbar')?.shadowRoot?.querySelector('#devMode')?.checked === true)
  await extensions.close()

  await swap(bridge, '0.2.9')
  assert.deepEqual(await db(), older)
  // 「已看过的版本」会随关闭更新弹窗而变化，其余偏好必须原样保留
  const { 'mt:lastSeenVersion': _seen, ...kept } = pref
  assert.deepEqual(await page.evaluate((keys) => chrome.storage.local.get(keys), Object.keys(kept)), kept)
  assert.equal(await page.$('nav[aria-label="快速切换分组"]'), null)
  await swap(baseline, '0.2.10')
  assert.deepEqual(await db(), older)
  await page.waitForFunction(() => document.body.innerText.includes('Existing collection item'))
  await swap(bridge, '0.2.11')
  assert.deepEqual(await db(), older)
  await swap(feature, '0.2.12')
  assert.deepEqual(await db(), { ...older, version: 4, groups: [] })
  await page.waitForSelector('nav[aria-label="快速切换分组"]')
  console.log('PASS: same-ID v0.2.8 → bridge → old package → bridge stays v3; feature alone migrates to v4 with data and preferences intact')

  const grouped = { ...item, groupIds: [group.id], pinnedIn: [...item.pinnedIn, `group:${group.id}`] }
  const snapshot = await db({ groups: [group, empty], bookmarks: [grouped] })
  await swap(bridge, '0.2.13')
  assert.equal(await page.$('nav[aria-label="快速切换分组"]'), null)
  assert.deepEqual(await db(), snapshot)
  await page.waitForFunction(() => document.body.innerText.includes('Existing collection item'))

  const newTitle = 'New save during recovery';
  assert.equal((await page.evaluate((title) => chrome.runtime.sendMessage({ type: 'mt:save-url',
    payload: { url: 'https://example.invalid/recovery-save', title } }), newTitle)).ok, true)
  await until(async () => [...(await db()).bookmarks, ...(await db()).pending].some((b) => b.url === 'https://example.invalid/recovery-save'))

  const html = join(dir, 'duplicate.html')
  await writeFile(html, `<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>Bookmarks</TITLE>
    <DL><DT><H3>Bookmarks Bar</H3><DL><DT><H3>新导入父夹</H3><DL><DT><H3>新导入子夹</H3><DL>
    <DT><A HREF="${item.url}">Existing duplicate</A>
    <DT><A HREF="https://example.invalid/import-new">New import</A>
    </DL></DL></DL></DL>`)
  await page.locator('button[aria-label="设置"]').click()
  await (await page.waitForSelector('input[type=file]')).uploadFile(html)
  await until(async () => (await db()).bookmarks.some((b) => b.url === 'https://example.invalid/import-new'))
  await clickText('button', '清空')
  await clickText('[role=alertdialog] button', '取消')
  const afterImport = await db()
  assert.deepEqual(afterImport.groups, snapshot.groups)
  const renamedParent = afterImport.folders.find((f) => f.name === '新导入父夹')
  const renamedChild = afterImport.folders.find((f) => f.name === '新导入子夹')
  assert.equal(renamedChild.parentId, renamedParent.id)
  assert.deepEqual(afterImport.bookmarks.find((b) => b.id === item.id), { ...grouped, folderId: renamedChild.id })
  assert(afterImport.pending.some((b) => b.id === 'old-pending'))
  assert.deepEqual(await db(), afterImport)
  await swap(feature, '0.2.14')
  assert.deepEqual(await db(), afterImport)
  await page.waitForFunction(() => [...document.querySelectorAll('[data-quick-scope]')].some((b) => b.textContent === '已使用分组'))
  console.log('PASS: feature → tested recovery bridge → feature; real save and duplicate HTML preserve new/old data, pins and populated/empty groups')

  await swap(bridge, '0.2.15')
  const beforeClear = await db()
  await page.locator('button[aria-label="设置"]').click()
  await clickText('button', '清空')
  await clickText('[role=alertdialog] button', '取消')
  assert.deepEqual(await db(), beforeClear)
  await clickText('button', '清空')
  await clickText('[role=alertdialog] button', '确认清空')
  const cleared = { version: 4, bookmarks: [], folders: [], groups: [], pending: [] }
  await until(async () => !(await db()).groups.length)
  assert.deepEqual(await db(), cleared)
  await page.reload()
  assert.deepEqual(await db(), cleared)
  await swap(feature, '0.2.16')
  assert.deepEqual(await db(), cleared)
  assert.deepEqual(errors, [])
  console.log('PASS: reset cancel preserves snapshot; confirm clears all four stores; neither recovery nor feature resurrects any record')
} catch (error) {
  if (page && !page.isClosed()) console.error('Recovery smoke page:', await page.evaluate(() => ({
    body: document.body.innerText.slice(0, 500), dialogs: [...document.querySelectorAll('[role=dialog]')].map((e) => e.textContent.slice(0, 180)),
  })).catch(() => null))
  throw error
} finally {
  await browser?.close()
  await rm(dir, { force: true, recursive: true })
}
