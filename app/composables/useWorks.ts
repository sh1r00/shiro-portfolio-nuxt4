export interface WorkItem {
  id: number
  title: string
  url: string
  thumbnail: string
  kind: 'live' | 'template' | 'upcoming'
  sort_order: number
}

type WorksPayload = { live: WorkItem[]; templates: WorkItem[]; upcoming: WorkItem[] }

// Shape written by scripts/sync-portfolio.mjs. `sortOrder`, not `sort_order` — the snapshot is
// produced straight from the SQL row, so the adapter below is the one place that difference lives.
type PortfolioSnapshot = { generatedAt: string; source: string; items: (WorkItem & { sortOrder: number })[] }

function fromSnapshot(snapshot: PortfolioSnapshot): WorksPayload {
  const items: WorkItem[] = snapshot.items.map((item) => ({ ...item, sort_order: item.sortOrder }))
  return {
    live: items.filter((item) => item.kind === 'live'),
    upcoming: items.filter((item) => item.kind === 'upcoming'),
    templates: items.filter((item) => item.kind === 'template'),
  }
}

// Public works data — fed from the DB via /api/works at runtime, and from the build-time snapshot
// when the page is being prerendered. Replaces the previously hardcoded arrays in OWorksSection.vue.
//
// Two defects live in this file's history, both found the same way:
//
// 1. `useToastStore()` used to be called at setup, which made this the second composable after
//    `useShare()` to break prerendering: under the `cloudflare_module` preset there is no active
//    Pinia during a prerender, so `useStore` threw `Cannot read properties of undefined (reading
//    '_s')` and the whole route became "[500] Server Error". The store is now resolved inside the
//    watcher, which only ever runs in the browser after a failure.
// 2. Prerendering runs inside the worker sandbox, where TURSO_DATABASE_URL is not present — the
//    Worker gets its secrets from the dashboard, not from the build. So a prerendered route that
//    called /api/works had no database to call. At build time the grid now reads the snapshot that
//    `sync:portfolio` refreshes before every deploy (the same data the /work pages freeze from);
//    at runtime the API stays the source of truth, so a broken database still fails loudly instead
//    of quietly serving a build-time copy.
export function useWorks() {
  const { data, pending, error } = useAsyncData<WorksPayload>('works', async () => {
    if (import.meta.prerender) {
      const { default: snapshot } = await import('~/data/portfolio.snapshot.json')
      return fromSnapshot(snapshot as unknown as PortfolioSnapshot)
    }
    return $fetch<WorksPayload>('/api/works')
  })

  watch(error, (e) => {
    if (import.meta.client && e) {
      const toast = useToastStore()
      toast.error((e as any)?.data?.statusMessage || 'Failed to load projects')
    }
  })

  return {
    live: computed(() => data.value?.live || []),
    templates: computed(() => data.value?.templates || []),
    upcoming: computed(() => data.value?.upcoming || []),
    pending,
  }
}
