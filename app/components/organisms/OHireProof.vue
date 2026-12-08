<script setup lang="ts">
// Four projects, each with the one number that matters and a link to the measurement behind it.
// A hiring manager gets proof in ten seconds; a sceptic gets the full case study in one click.
import { hireProof } from '~/data/hireProof'

const { t } = useI18n()
</script>

<template>
  <section class="py-8">
    <h2 class="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('hire.proofTitle') }}
    </h2>

    <div class="mt-4 grid gap-3 sm:grid-cols-2">
      <NuxtLink
        v-for="item in hireProof"
        :key="item.slug"
        :to="`/work/${item.slug}`"
        class="group rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-4 transition-colors hover:border-[var(--md-sys-color-primary)]"
      >
        <div class="flex items-baseline justify-between gap-3">
          <span class="font-semibold text-[var(--md-sys-color-on-surface)]">{{ item.name }}</span>
          <span class="text-2xl font-bold tabular-nums text-[var(--md-sys-color-primary)]">{{ item.metric }}</span>
        </div>
        <p class="mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">{{ item.metricLabel }}</p>
        <p class="mt-2 text-sm leading-relaxed text-[var(--md-sys-color-on-surface)]">{{ item.blurb }}</p>
        <p class="mt-2 text-xs font-mono text-[var(--md-sys-color-on-surface-variant)]">{{ item.stack }}</p>
        <span class="mt-2 inline-block text-sm font-semibold text-[var(--md-sys-color-primary)] group-hover:underline">
          {{ t('hire.proofLink') }} →
        </span>
      </NuxtLink>
    </div>

    <p class="mt-4 text-sm text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('hire.proofNote') }}
    </p>
  </section>
</template>
