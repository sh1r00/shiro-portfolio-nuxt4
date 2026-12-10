<script setup lang="ts">
// Admin analytics, v1. Aggregates only — no per-visitor lookup by design.
const { data, error, refresh, pending } = await useFetch('/api/admin/analytics', { server: false })

// Sub-tabs appear only when a sibling site has actually reported. With zero reporters this stays the
// single page it always was, which is the whole point of deriving the list from data rather than config.
const activeTab = ref('self')
const sites = computed(() => (data.value as { sites?: Array<{ name: string, key: string, lastDay: string, pageviews: number, visitors: number, days: number, stale: boolean, mode: string }> })?.sites ?? [])
const activeSite = computed(() => sites.value.find((s) => s.key === activeTab.value))

type SiteDetail = { day: string, paths: Array<{ label: string, count: number }>, referrers: Array<{ label: string, count: number }>, devices: Array<{ label: string, count: number }>, countries: Array<{ label: string, count: number }>, vitals: Record<string, number> }

// One shape for every group so the template stays a loop; order is by importance to the reader.
const detailGroups = (d: SiteDetail) => [
  { label: 'Top paths', items: d.paths ?? [] },
  { label: 'Referrers', items: d.referrers ?? [] },
  { label: 'Devices', items: d.devices ?? [] },
  { label: 'Countries', items: d.countries ?? [] },
]

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString()
const pct = (n: number, total: number) => (total > 0 ? `${Math.round((n / total) * 100)}%` : '—')
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-[var(--md-sys-color-on-surface-variant)]">
        Last 7 and 30 days. Sibling sites report two ways: a <strong>nightly summary</strong> they push, or
        <strong>beacons</strong> counted live from the browser. A beacon sends no identifier, so it can know
        pageviews and paths but never visitors.
      </p>
      <button
        type="button"
        class="min-h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] px-4 text-sm font-semibold"
        :disabled="pending"
        @click="refresh()"
      >
        {{ pending ? 'Loading…' : 'Refresh' }}
      </button>
    </div>

    <p v-if="error" class="rounded-2xl bg-[var(--md-sys-color-error-container)] p-3 text-sm">
      Could not load analytics: {{ error.message }}
    </p>

    <div v-if="sites.length" class="flex flex-wrap gap-1.5 border-b border-[var(--md-sys-color-outline-variant)] pb-2">
      <button
        type="button"
        class="min-h-9 rounded-full px-3 text-sm font-semibold"
        :class="activeTab === 'self'
          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
          : 'text-[var(--md-sys-color-on-surface-variant)]'"
        @click="activeTab = 'self'"
      >
        This site
      </button>
      <button
        v-for="s in sites"
        :key="s.key"
        type="button"
        class="min-h-9 rounded-full px-3 text-sm font-semibold"
        :class="activeTab === s.key
          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
          : 'text-[var(--md-sys-color-on-surface-variant)]'"
        @click="activeTab = s.key"
      >
        {{ s.name }}
        <span v-if="s.stale" class="ml-1 text-xs" title="No report in the last seven days">·  stale</span>
      </button>
    </div>

    <div v-if="activeSite" class="space-y-4">
      <p class="text-sm text-[var(--md-sys-color-on-surface-variant)]">
        <template v-if="activeSite.mode === 'beacon'">
          Counted live by <code>{{ activeSite.key }}</code> — last day with traffic
          <strong>{{ activeSite.lastDay }}</strong>, {{ activeSite.days }} day(s) in the last 30. No cookies and
          no identifiers, so visitors cannot be measured; pageviews and top paths are exact.
        </template>
        <template v-else>
          Reported by <code>{{ activeSite.key }}</code> — last daily summary
          <strong>{{ activeSite.lastDay }}</strong>, {{ activeSite.days }} day(s) received in the last 30.
        </template>
      </p>
      <p v-if="activeSite.stale" class="rounded-2xl bg-[var(--md-sys-color-error-container)] p-3 text-sm">
        Nothing has arrived from this site for more than seven days. The numbers below are the last day it
        recorded, not today's.
      </p>
      <div class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Pageviews, 30 days</p>
          <p class="mt-1 text-2xl font-bold">{{ fmt(activeSite.pageviews) }}</p>
        </div>
        <div class="rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Visitors, 30 days</p>
          <template v-if="activeSite.mode === 'beacon'">
            <p class="mt-1 text-2xl font-bold" title="A beacon carries no identifier, so visits cannot be counted">
              —
            </p>
            <p class="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
              not measurable without identifiers
            </p>
          </template>
          <p v-else class="mt-1 text-2xl font-bold">{{ fmt(activeSite.visitors) }}</p>
        </div>
      </div>
      <div v-if="activeSite.latest" class="grid gap-4 sm:grid-cols-2">
        <div v-for="group in detailGroups(activeSite.latest)" :key="group.label" class="rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">{{ group.label }}</p>
          <ul class="mt-2 space-y-1 text-sm">
            <li v-for="item in group.items" :key="item.label" class="flex justify-between gap-3">
              <span class="truncate">{{ item.label }}</span>
              <span class="font-semibold">{{ fmt(item.count) }}</span>
            </li>
            <li v-if="!group.items.length" class="text-[var(--md-sys-color-on-surface-variant)]">none reported</li>
          </ul>
        </div>
      </div>
      <p v-else class="text-xs text-[var(--md-sys-color-on-surface-variant)]">
        <template v-if="activeSite.mode === 'beacon'">
          No paths recorded yet — the beacon writes a path on each pageview, so this fills in as traffic arrives.
        </template>
        <template v-else>
          No detailed breakdown in the last report — the sender reported totals only.
        </template>
      </p>
    </div>

    <template v-else-if="data">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-2xl bg-[var(--md-sys-color-surface-container)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Pageviews · 7d</p>
          <p class="mt-1 text-2xl font-bold">{{ fmt(data.pageviews7) }}</p>
        </div>
        <div class="rounded-2xl bg-[var(--md-sys-color-surface-container)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Pageviews · 30d</p>
          <p class="mt-1 text-2xl font-bold">{{ fmt(data.pageviews30) }}</p>
        </div>
        <div class="rounded-2xl bg-[var(--md-sys-color-surface-container)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Consented visitors · 30d</p>
          <p class="mt-1 text-2xl font-bold">{{ fmt(data.uniques.consented) }}</p>
        </div>
        <div class="rounded-2xl bg-[var(--md-sys-color-surface-container)] p-4">
          <p class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">Anonymous visitors · 30d</p>
          <p class="mt-1 text-2xl font-bold">{{ fmt(data.uniques.anonymous) }}</p>
          <p class="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">counted per day, not across days</p>
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <section>
          <h3 class="mb-2 text-sm font-bold">Top pages · 30d</h3>
          <p v-if="!data.topPaths.length" class="text-sm text-[var(--md-sys-color-on-surface-variant)]">No pageviews recorded yet.</p>
          <ul v-else class="space-y-1 text-sm">
            <li v-for="row in data.topPaths" :key="row.path" class="flex items-baseline justify-between gap-3">
              <code class="truncate">{{ row.path }}</code>
              <span class="tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{{ fmt(row.n) }}</span>
            </li>
          </ul>
        </section>

        <section>
          <h3 class="mb-2 text-sm font-bold">Referrers · 30d</h3>
          <p v-if="!data.referrers.length" class="text-sm text-[var(--md-sys-color-on-surface-variant)]">Direct traffic only so far.</p>
          <ul v-else class="space-y-1 text-sm">
            <li v-for="row in data.referrers" :key="row.referrer_host" class="flex items-baseline justify-between gap-3">
              <span class="truncate">{{ row.referrer_host }}</span>
              <span class="tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{{ fmt(row.n) }}</span>
            </li>
          </ul>
        </section>

        <section>
          <h3 class="mb-2 text-sm font-bold">Countries · 30d</h3>
          <p v-if="!data.countries.length" class="text-sm text-[var(--md-sys-color-on-surface-variant)]">No country data (only available on Cloudflare).</p>
          <ul v-else class="space-y-1 text-sm">
            <li v-for="row in data.countries" :key="row.country" class="flex items-baseline justify-between gap-3">
              <span>{{ row.country }}</span>
              <span class="tabular-nums text-[var(--md-sys-color-on-surface-variant)]">{{ fmt(row.n) }}</span>
            </li>
          </ul>
        </section>

        <section>
          <h3 class="mb-2 text-sm font-bold">Devices · 30d</h3>
          <ul class="space-y-1 text-sm">
            <li v-for="row in data.devices" :key="row.device" class="flex items-baseline justify-between gap-3">
              <span>{{ row.device || 'unknown' }}</span>
              <span class="tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                {{ fmt(row.n) }} · {{ pct(row.n, data.pageviews30) }}
              </span>
            </li>
          </ul>
        </section>
      </div>

      <section v-if="data.vitals.length">
        <h3 class="mb-2 text-sm font-bold">Core Web Vitals · 30d</h3>
        <p class="mb-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
          Average and worst observed value. Not a p75 — that needs a percentile query this database cannot do yet.
        </p>
        <ul class="space-y-1 text-sm">
          <li v-for="row in data.vitals" :key="row.metric" class="flex items-baseline justify-between gap-3">
            <span class="uppercase">{{ row.metric }}</span>
            <span class="tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
              avg {{ Math.round(row.avg * 100) / 100 }} · worst {{ Math.round(row.max * 100) / 100 }} · n={{ fmt(row.n) }}
            </span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
