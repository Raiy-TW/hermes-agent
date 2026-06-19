class MemoryStorage implements Storage {
  private readonly entries = new Map<string, string>()

  get length() {
    return this.entries.size
  }

  clear() {
    this.entries.clear()
  }

  getItem(key: string) {
    return this.entries.get(key) ?? null
  }

  key(index: number) {
    return Array.from(this.entries.keys())[index] ?? null
  }

  removeItem(key: string) {
    this.entries.delete(key)
  }

  setItem(key: string, value: string) {
    this.entries.set(key, String(value))
  }
}

function installStorage(name: 'localStorage' | 'sessionStorage') {
  const current = window[name]

  if (
    current &&
    typeof current.clear === 'function' &&
    typeof current.getItem === 'function' &&
    typeof current.removeItem === 'function' &&
    typeof current.setItem === 'function'
  ) {
    return
  }

  Object.defineProperty(window, name, {
    configurable: true,
    value: new MemoryStorage()
  })
}

installStorage('localStorage')
installStorage('sessionStorage')

const rafTimers = new Map<number, ReturnType<typeof setTimeout>>()
let rafId = 0

function requestAnimationFrameFallback(callback: FrameRequestCallback) {
  rafId += 1
  const id = rafId
  rafTimers.set(
    id,
    setTimeout(() => {
      rafTimers.delete(id)
      callback(performance.now())
    }, 16)
  )

  return id
}

function cancelAnimationFrameFallback(id: number) {
  const timer = rafTimers.get(id)

  if (!timer) {
    return
  }

  clearTimeout(timer)
  rafTimers.delete(id)
}

if (typeof window.requestAnimationFrame !== 'function') {
  Object.defineProperty(window, 'requestAnimationFrame', {
    configurable: true,
    value: requestAnimationFrameFallback
  })
}

if (typeof window.cancelAnimationFrame !== 'function') {
  Object.defineProperty(window, 'cancelAnimationFrame', {
    configurable: true,
    value: cancelAnimationFrameFallback
  })
}

if (typeof globalThis.requestAnimationFrame !== 'function') {
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true,
    value: window.requestAnimationFrame.bind(window)
  })
}

if (typeof globalThis.cancelAnimationFrame !== 'function') {
  Object.defineProperty(globalThis, 'cancelAnimationFrame', {
    configurable: true,
    value: window.cancelAnimationFrame.bind(window)
  })
}
