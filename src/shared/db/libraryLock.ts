// Folder paths are created across multiple IndexedDB transactions during HTML import.
// Serialize operations that can invalidate those paths across same-origin extension tabs.
export const withLibraryTreeLock = <T>(fn: () => Promise<T>): Promise<T> =>
  navigator.locks.request('mindtab:library-tree', fn)
