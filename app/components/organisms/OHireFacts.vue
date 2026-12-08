<script setup lang="ts">
// The four facts a screener needs before they will read anything else: can I hire them,
// where are they, what do they actually work in, and can they talk to the team.
const { t } = useI18n()

const facts = computed(() => [
  { label: t('hire.factWork'), value: t('hire.factWorkValue') },
  { label: t('hire.factStack'), value: 'Nuxt/Vue · TypeScript · Node · Cloudflare · Postgres' },
  { label: t('hire.factLanguages'), value: t('hire.factLanguagesValue') },
  { label: t('hire.factLocation'), value: t('hire.factLocationValue') },
])
</script>

<template>
  <section class="border-t border-[var(--md-sys-color-outline-variant)] py-8">
    <h2 class="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('hire.factsTitle') }}
    </h2>
    <dl class="mt-4 grid gap-3 sm:grid-cols-2">
      <div v-for="fact in facts" :key="fact.label" class="rounded-2xl bg-[var(--md-sys-color-surface-container)] p-4">
        <dt class="text-xs uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">{{ fact.label }}</dt>
        <dd class="mt-1 font-semibold text-[var(--md-sys-color-on-surface)]">{{ fact.value }}</dd>
      </div>
    </dl>
  </section>
</template>
