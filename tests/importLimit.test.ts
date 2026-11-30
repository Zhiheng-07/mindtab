// Issue #10：导入超过单次上限时，未导入的条目必须计数并提示；再次导入同一文件能继续
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let parsed: { title: string; url: string; addedAt: number; folderPath: string[] }[] = []
vi.mock('../src/features/sidebar/lib/bookmarkParser', () => ({ parseBookmarkHtml: () => parsed }))

const make = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ title: `T${i}`, url: `https://ex.com/${i}`, addedAt: 1700000000000 + i, folderPath: [] }))

async function freshImporter() {
  globalThis.indexedDB = new IDBFactory()
  Object.defineProperty(globalThis.navigator, 'locks', {
    configurable: true,
    value: { request: (_name: string, fn: () => Promise<unknown>) => fn() },
  })
  vi.resetModules()
  return import('../src/features/sidebar/lib/importer')
}

describe('HTML 导入的单次上限', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it.each([
    [1999, 1999, 0],
    [2000, 2000, 0],
    [2001, 2000, 1],
  ])('%i 条：新增 %i，超限未导入 %i', async (n, written, over) => {
    const { runImport } = await freshImporter()
    parsed = make(n)
    const r = await runImport('')
    expect(r.total).toBe(n)
    expect(r.written).toBe(written)
    expect(r.overLimit).toBe(over)
  }, 60_000)

  it('2001 条：再次导入同一文件会导入剩下的 1 条', async () => {
    const { runImport } = await freshImporter()
    parsed = make(2001)
    await runImport('')
    const second = await runImport('')
    expect(second.written).toBe(1)
    expect(second.overLimit).toBe(0)
  }, 60_000)

  it('结果文案说明发现总数、超限条数和继续方法', async () => {
    const { describeImportResult } = await freshImporter()
    const msg = describeImportResult({ total: 2001, written: 2000, reassigned: 0, skipped: 0, failed: 0, overLimit: 1, done: true })
    expect(msg.level).toBe('warning')
    expect(msg.text).toContain('共发现 2001 条')
    expect(msg.text).toContain('另有 1 条超过单次 2000 条上限未导入')
    expect(msg.text).toContain('再导入一次同一文件即可继续')
  })
})
