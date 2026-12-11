/**
 * sw.js — a kill switch, not a service worker.
 *
 * This site used to register a Workbox service worker that precached 171 entries — 17.8 MB, 16.2 MB of it the
 * original PNG screenshots the pages no longer request. It bought nothing: `navigateFallback` was null, so HTML was
 * never precached and every navigation failed offline anyway (measured), while the edge already serves `_nuxt/*`
 * with `cache-control: immutable` for a year.
 *
 * What it did buy was a failure mode: a returning visitor could keep running an old bundle after a deploy, with
 * every control dead and nothing in the console.
 *
 * So the worker now deletes its caches, unregisters itself, and reloads the tabs it was controlling. Browsers
 * revalidate this URL (`cache-control: max-age=0, must-revalidate`), so an existing registration picks this up on
 * the next visit and removes itself. Nothing registers it, and nothing should: installability comes from
 * manifest.webmanifest alone.
 */
self.addEventListener('install', () => {
  // Take over immediately — the point is to unregister before an old worker serves another stale asset.
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // 1. Drop everything the old worker cached.
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))

      // 2. Remove the registration itself, so no future page is controlled by this script or its predecessor.
      await self.registration.unregister()

      // 3. Reload the open tabs once, so the page stops running under a worker that no longer exists.
      //    `navigate()` is best-effort: some browsers refuse it, and a page left as-is is harmless because the
      //    caches are gone and the registration is cancelled.
      const clientList = await self.clients.matchAll({ type: 'window' })
      for (const client of clientList) {
        try {
          await client.navigate(client.url)
        } catch {
          /* ignore — the caches and the registration are already gone */
        }
      }
    })(),
  )
})
