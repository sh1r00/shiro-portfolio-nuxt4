<script setup lang="ts">
// /method — the page that makes every number on the site checkable.
//
// It exists because eight case studies full of figures are worth nothing if the reader cannot find out how
// the figures were taken. Prose lives in markdown (app/data/pages/method.md) and is compiled to JSON by
// scripts/build-content.mjs, the same pipeline as the case studies and blog posts.
import content from '~/data/content.generated.json'

const { t } = useI18n()
const siteUrl = useRuntimeConfig().public.siteUrl
const html = computed(() => renderMarkdown(content.pages.method))

useSeoMeta({
  title: 'How every number on this site is taken — shiro',
  description: 'The measurement method behind every case study: two passes, five server samples, two browser runs, worst-of rules, and where the method itself is weak.',
  ogTitle: 'How every number on this site is taken',
  ogDescription: 'Two passes, five server samples, two browser runs, and an honest list of the method’s own weaknesses.',
  ogImage: `${siteUrl}/img/og-banner.png`,
})
</script>

<template>
  <article class="mx-auto max-w-3xl px-4 py-10 sm:py-14">
    <nav aria-label="Breadcrumb" class="mb-6 text-sm text-[var(--md-sys-color-on-surface-variant)]">
      <NuxtLink to="/" class="hover:text-[var(--md-sys-color-primary)]">{{ t('nav.home') }}</NuxtLink>
      <span aria-hidden="true"> / </span>
      <span>{{ t('method.crumb') }}</span>
    </nav>

    <!-- Prose is rendered from markdown, so the styles must reach v-html: unscoped selectors via :deep. -->
    <div class="method-body" v-html="html" />

    <p class="mt-8 border-t border-[var(--md-sys-color-outline-variant)] pt-4 text-sm text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('method.footer') }}
      <NuxtLink to="/case-studies" class="font-semibold text-[var(--md-sys-color-primary)] hover:underline">
        {{ t('method.footerLink') }}
      </NuxtLink>
    </p>
  </article>
</template>

<style scoped>
/* Scoped CSS compiles to [data-v-…] selectors, and v-html content never carries that attribute — every
   rule below has to be deep, or the whole body renders unstyled. This exact bug cost an afternoon once. */
.method-body :deep(h1) {
  font-size: 2rem;
  line-height: 1.15;
  font-weight: 700;
  color: var(--md-sys-color-on-surface);
  margin: 0 0 1rem;
}
.method-body :deep(h2) {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--md-sys-color-on-surface);
  margin: 2rem 0 0.75rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
}
.method-body :deep(p) {
  margin: 0 0 1rem;
  line-height: 1.7;
  color: var(--md-sys-color-on-surface);
}
.method-body :deep(strong) { font-weight: 700; }
.method-body :deep(ul), .method-body :deep(ol) {
  margin: 0 0 1rem;
  padding-left: 1.25rem;
}
.method-body :deep(li) {
  margin-bottom: 0.5rem;
  line-height: 1.65;
}
.method-body :deep(a) {
  color: var(--md-sys-color-primary);
  text-decoration: underline;
}
.method-body :deep(code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.875em;
  background: var(--md-sys-color-surface-container);
  padding: 0.15rem 0.35rem;
  border-radius: 0.25rem;
}
.method-body :deep(pre) {
  background: var(--md-sys-color-surface-container);
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.75rem;
  padding: 1rem;
  overflow-x: auto;
  margin: 0 0 1.25rem;
}
.method-body :deep(pre code) {
  background: none;
  padding: 0;
  font-size: 0.8125rem;
  line-height: 1.6;
}
.method-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 1.25rem;
  font-size: 0.9375rem;
}
.method-body :deep(th) {
  text-align: left;
  border-bottom: 2px solid var(--md-sys-color-outline-variant);
  padding: 0.5rem 0.75rem 0.5rem 0;
  font-weight: 700;
}
.method-body :deep(td) {
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
  padding: 0.5rem 0.75rem 0.5rem 0;
  vertical-align: top;
}
</style>
