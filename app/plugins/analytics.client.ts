// Analytics collector (client).
//
// Always sends page views: the server decides identity, and without consent it stores a daily-rotating
// hash instead of any identifier. Nothing is written to the device unless the visitor accepted
// analytics — which happens in the consent endpoint, not here.
export default defineNuxtPlugin((nuxtApp) => {
  const consent = useConsentStore()
  consent.hydrate()

  const send = (payload: Record<string, unknown>) => {
    // keepalive so the last event survives a navigation away
    $fetch('/api/analytics/collect', { method: 'POST', body: payload, keepalive: true }).catch(() => {})
  }

  const viewport = () => `${window.innerWidth}x${window.innerHeight}`

  const pageview = () => {
    const route = useRoute()
    send({
      kind: 'pageview',
      path: route.fullPath.split('?')[0],
      referrer: document.referrer || '',
      lang: navigator.language || '',
      viewport: viewport(),
    })
  }

  // First page, then every client-side navigation.
  nuxtApp.hook('app:mounted', () => setTimeout(pageview, 0))
  nuxtApp.hook('page:finish', () => pageview())

  // Core Web Vitals, reported as metric events. INP is not measured here — it needs a full
  // interaction-observer implementation, and a wrong INP is worse than a missing one.
  if (!('PerformanceObserver' in window)) return

  let lcp = 0
  let cls = 0

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as any[]) lcp = entry.startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
  } catch { /* unsupported */ }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as any[]) {
        if (!entry.hadRecentInput) cls += entry.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
  } catch { /* unsupported */ }

  const flush = () => {
    const route = useRoute()
    const path = route.fullPath.split('?')[0]
    if (lcp > 0) send({ kind: 'vital', metric: 'lcp', value: Math.round(lcp), path })
    if (cls > 0) send({ kind: 'vital', metric: 'cls', value: Number(cls.toFixed(4)), path })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  window.addEventListener('pagehide', flush, { once: true })
})
