<script setup lang="ts">
// Admin analytics, v1. Aggregates only — no per-visitor lookup by design.
const { data, error, refresh, pending } = await useFetch('/api/admin/analytics', { server: false })

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString()
const pct = (n: number, total: number) => (total > 0 ? `${Math.round((n / total) * 100)}%` : '—')
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-[var(--md-sys-color-on-surface-variant)]">
        Last 7 and 30 days. Anonymous rows use a hash that changes daily; consented rows use the
        first-party visit id.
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
