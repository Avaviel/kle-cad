// Node 26 defines a globalThis.localStorage getter that returns undefined without
// --localstorage-file, shadowing jsdom's Storage implementation. Provide an
// in-memory Storage shim whenever localStorage is missing or incomplete.
if (typeof globalThis.localStorage?.getItem !== 'function') {
  const storage = new Map<string, string>()
  const memoryStorage: Storage = {
    get length() {
      return storage.size
    },
    clear() {
      storage.clear()
    },
    getItem(key: string) {
      return storage.has(key) ? storage.get(key)! : null
    },
    key(index: number) {
      return Array.from(storage.keys())[index] ?? null
    },
    removeItem(key: string) {
      storage.delete(key)
    },
    setItem(key: string, value: string) {
      storage.set(String(key), String(value))
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  })
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem !== 'function') {
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    })
  }
}

// Mock matchMedia for tests; jsdom does not implement it, and useTheme() queries
// prefers-color-scheme as soon as any component using it mounts.
globalThis.matchMedia =
  globalThis.matchMedia ||
  ((query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList)

// Mock ResizeObserver for tests
globalThis.ResizeObserver = class ResizeObserver implements ResizeObserver {
  observe(): void {
    // Mock observe method
  }
  unobserve(): void {
    // Mock unobserve method
  }
  disconnect(): void {
    // Mock disconnect method
  }
}
