const DEFAULT_MAX_ENTRIES = 60

export function createScrollMemory(maxEntries = DEFAULT_MAX_ENTRIES) {
  const positions = new Map()
  let pendingTarget = null
  const listeners = new Set()

  function save(key, top) {
    if (!key) return
    const safeTop = Number.isFinite(top) && top > 0 ? Math.round(top) : 0
    if (positions.has(key)) positions.delete(key)
    positions.set(key, safeTop)
    while (positions.size > maxEntries) {
      const oldest = positions.keys().next().value
      positions.delete(oldest)
    }
  }

  function get(key) {
    return positions.get(key) ?? 0
  }

  function prepareRestore(key, hasSavedPosition) {
    const top = hasSavedPosition ? get(key) : 0
    pendingTarget = { key, top }
    for (const listener of listeners) {
      listener(key, top)
    }
    return top
  }

  function onPrepareRestore(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function peekRestore(key) {
    if (!pendingTarget) return null
    if (key && pendingTarget.key !== key) return null
    return pendingTarget.top
  }

  function consumeRestore(key) {
    if (!pendingTarget) return null
    if (key && pendingTarget.key !== key) return null
    const top = pendingTarget.top
    pendingTarget = null
    return top
  }

  function cancelPending() {
    pendingTarget = null
  }

  function clear() {
    positions.clear()
    pendingTarget = null
  }

  return {
    save,
    get,
    prepareRestore,
    onPrepareRestore,
    peekRestore,
    consumeRestore,
    cancelPending,
    clear,
  }
}

export const layoutScrollMemory = createScrollMemory()

let scrollContainerGetter = null

export function registerScrollContainer(getter) {
  scrollContainerGetter = getter
  return () => {
    if (scrollContainerGetter === getter) scrollContainerGetter = null
  }
}

export function getScrollContainer() {
  return scrollContainerGetter ? scrollContainerGetter() : null
}

export function scrollContainerToTop(behavior = 'smooth') {
  const el = getScrollContainer()
  if (el && typeof el.scrollTo === 'function') {
    el.scrollTo({ top: 0, behavior })
    return
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior })
  }
}
