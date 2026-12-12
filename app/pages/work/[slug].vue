<script setup lang="ts">
import { caseStudies, caseStudyBySlug } from '~/data/caseStudies'
import { caseStudyBodies } from '~/data/caseStudyBodies'
import { renderMarkdown } from '~/utils/renderMarkdown'

// validate() runs on navigation, so an unknown slug is a real 404 rather than a 200 whose body
// happens to say "not found" (a soft 404 is worse than no page: crawlers index the error).
definePageMeta({
  validate: (route) => Boolean(caseStudyBySlug(String(route.params.slug))),
})

const route = useRoute()
const cs = computed(() => caseStudyBySlug(String(route.params.slug)))
const { locale, t } = useI18n()
const siteUrl = useRuntimeConfig().public.siteUrl

// This page IS the project's canonical URL now: /blog/<slug> 301s here (server/middleware/
// work-routes.ts), so it carries the share tags itself and is indexable.
const pageUrl = computed(() => `${siteUrl}${locale.value === 'en' ? '' : '/' + locale.value}/work/${cs.value?.slug ?? ''}`)
// Thumbnails live in the database, not in caseStudies.ts: the prerender reads the snapshot that
// `npm run sync:portfolio` writes, so there is one source and no drift to police.
const ogImage = computed(() => projectImage(cs.value?.title ?? '', siteUrl))

const projectSchema = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'CreativeWork',
  name: cs.value?.title,
  description: cs.value?.summary,
  url: pageUrl.value,
  image: ogImage.value,
  about: cs.value?.stack,
}))

useHead(() => ({
  title: cs.value ? `${cs.value.title} — Case Study` : 'Case Study',
  meta: [
    { name: 'description', content: cs.value?.summary || 'Project case study' },
    { property: 'og:type', content: 'article' },
    { property: 'og:title', content: `${cs.value?.title ?? 'Project'} — shiro` },
    { property: 'og:description', content: cs.value?.summary || '' },
    { property: 'og:image', content: ogImage.value },
    { property: 'og:url', content: pageUrl.value },
    { name: 'twitter:card', content: 'summary_large_image' },
    { tagPriority: 'low', name: 'robots', content: 'index, follow' },
  ],
  link: [{ rel: 'canonical', href: pageUrl.value }],
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(projectSchema.value) }],
}))

const others = computed(() => caseStudies.filter(c => c.slug !== cs.value?.slug))

const bodyHtml = computed(() => {
  const body = cs.value ? caseStudyBodies[cs.value.slug] : ''
  return body ? renderMarkdown(body) : ''
})

// A breadcrumb describes WHERE YOU ARE — hierarchy, identical for every visitor.
// "Back" describes WHERE YOU CAME FROM — session history, different for a visitor arriving from a
// search result than for one arriving from the index. Overloading one control with both jobs is what
// made the old hardcoded link feel wrong: it looked like navigation and was a fixed destination.
//
// So the breadcrumb is absolute and always rendered; the back button exists only when there is a
// same-site page to return to.
const cameFromHere = ref(false)
const referrerLabel = ref('')

onMounted(() => {
  const ref = document.referrer
  if (!ref) return
  try {
    const url = new URL(ref)
    if (url.origin !== window.location.origin) return
    cameFromHere.value = true
    referrerLabel.value = url.pathname === '/' || url.pathname.startsWith('/case-studies')
      ? 'the index'
      : 'the previous page'
  } catch {
    // malformed referrer — no back button, the breadcrumb still works
  }
})

function goBack() {
  // history.back() preserves the visitor's actual path and scroll position; navigating to a fixed URL
  // would not.
  if (window.history.length > 1) window.history.back()
  else navigateTo('/case-studies')
}
</script>

<template>
  <div v-if="cs" class="case-study">
    <header class="cs-hero">
      <nav class="cs-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><NuxtLink to="/">Home</NuxtLink></li>
          <li aria-hidden="true">/</li>
          <li><NuxtLink to="/case-studies">Case studies</NuxtLink></li>
          <li aria-hidden="true">/</li>
          <li><span aria-current="page">{{ cs.title }}</span></li>
        </ol>
      </nav>
      <button v-if="cameFromHere" type="button" class="cs-back" @click="goBack">
        ← Back to {{ referrerLabel }}
      </button>
      <p class="cs-kicker">CASE STUDY</p>
      <h1 class="cs-title">{{ cs.title }}</h1>
      <p class="cs-subtitle">{{ cs.summary }}</p>
      <div class="cs-meta">
        <span>{{ cs.stack }}</span>
        <a :href="cs.url" target="_blank" rel="noopener noreferrer">Live site ↗</a>
      </div>

    </header>

    <!-- Bodies are authored in English only. Marked so a screen reader stops reading them with the
         page's locale phonetics; the chrome translation (this file's "CASE STUDY" kicker included) is
         TODO.md item 2, because the i18n lockstep test cannot see a hardcoded English string. -->
    <section v-if="bodyHtml" class="cs-section cs-body" lang="en" v-html="bodyHtml"></section>

    <p class="cs-section text-sm text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('caseStudies.methodNote') }}
      <NuxtLink to="/method" class="font-semibold text-[var(--md-sys-color-primary)] hover:underline">
        {{ t('caseStudies.methodLink') }}
      </NuxtLink>
    </p>

    <section class="cs-section">
      <h2>Weaknesses</h2>
      <ul>
        <li v-for="w in cs.weaknesses" :key="w">{{ w }}</li>
      </ul>
    </section>

    <section class="cs-section">
      <h2>Fixes</h2>
      <ul>
        <li v-for="f in cs.fixes" :key="f">{{ f }}</li>
      </ul>
    </section>

    <section class="cs-section">
      <h2>Problems & how they were fixed</h2>
      <div class="cs-failpoints">
        <div v-for="p in cs.problems" :key="p.problem" class="cs-failpoint">
          <p class="cs-fp-symptom">{{ p.problem }}</p>
          <p class="cs-fp-fix"><span>Fix</span> {{ p.fix }}</p>
        </div>
      </div>
    </section>

    <section v-if="cs.lessons.length" class="cs-section">
      <h2>Lessons</h2>
      <ul>
        <li v-for="l in cs.lessons" :key="l">{{ l }}</li>
      </ul>
    </section>

    <section class="cs-section">
      <h2>More projects</h2>
      <div class="cs-more">
        <NuxtLink v-for="o in others" :key="o.slug" :to="`/work/${o.slug}`" class="cs-more-card">
          <span class="cs-more-title">{{ o.title }}</span>
          <span aria-hidden="true">↗</span>
        </NuxtLink>
      </div>
    </section>
  </div>

</template>

<style scoped>
.case-study {
  padding: 8rem 0 6rem;
  background: var(--md-sys-color-surface);
}
.cs-hero {
  max-width: 46rem;
  margin: 0 auto 3rem;
  padding: 0 1.25rem;
}
.cs-crumbs ol {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  list-style: none;
  padding: 0;
  margin: 0 0 1.1rem;
  font-size: 0.8rem;
  color: var(--md-sys-color-on-surface-variant);
}
.cs-crumbs a { color: var(--md-sys-color-primary); text-decoration: none; }
.cs-crumbs a:hover { text-decoration: underline; }
.cs-crumbs [aria-current="page"] { color: var(--md-sys-color-on-surface); font-weight: 600; }

.cs-back {
  display: inline-block;
  margin-bottom: 2rem;
  color: var(--md-sys-color-primary);
  font-size: 0.85rem;
  font-weight: 650;
}
.cs-kicker {
  margin-bottom: 0.5rem;
  color: var(--md-sys-color-primary);
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.18em;
}
.cs-title {
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(2.6rem, 6vw, 4.5rem);
  font-weight: 700;
  letter-spacing: -0.06em;
  line-height: 1;
}
.cs-subtitle {
  margin-top: 1.25rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: clamp(1.05rem, 2vw, 1.25rem);
  line-height: 1.65;
}
.cs-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1.5rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.78rem;
}
.cs-meta a { color: var(--md-sys-color-primary); font-weight: 650; }
.cs-section {
  /* 46rem is ~95 characters at this size — too wide to read. 68ch is the upper end of comfortable. */
  max-width: 68ch;
  margin: 0 auto 3rem;
  padding: 0 1.25rem;
}
.cs-section h2 {
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(1.6rem, 3.5vw, 2.2rem);
  font-weight: 700;
  letter-spacing: -0.04em;
  margin-bottom: 1rem;
}
.cs-section p {
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.75;
  margin-bottom: 1rem;
}
.cs-section ul {
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.7;
  padding-left: 1.25rem;
  display: grid;
  gap: 0.5rem;
}
.cs-failpoints { display: grid; gap: 0.75rem; margin-top: 1.25rem; }
.cs-failpoint {
  padding: 1rem 1.1rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.9rem;
  background: var(--md-sys-color-surface-container-low);
}
.cs-fp-symptom { color: var(--md-sys-color-on-surface); font-weight: 700; margin-bottom: 0.4rem; }
.cs-fp-fix { color: var(--md-sys-color-on-surface-variant); font-size: 0.85rem; margin: 0; }
.cs-fp-fix span {
  display: inline-block;
  margin-right: 0.4rem;
  color: var(--md-sys-color-primary);
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cs-more { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-top: 1.25rem; }
.cs-more-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.1rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.9rem;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-weight: 650;
  transition: border-color 180ms ease, background 180ms ease;
}
.cs-more-card:hover { border-color: var(--md-sys-color-primary); }
.cs-more-card span:last-child { color: var(--md-sys-color-primary); }

/* Long-form body (markdown-rendered) */
.cs-body :deep(h2),
.cs-body :deep(h3) {
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.2;
  margin: 2.25rem 0 1rem;
}
.cs-body :deep(h2) { font-size: 1.55rem; }
.cs-body :deep(h3) { font-size: 1.25rem; }
.cs-body :deep(p) {
  color: var(--md-sys-color-on-surface);
  line-height: 1.8;
  margin-bottom: 1.3rem;
  font-size: 1.02rem;
}
.cs-body :deep(ul),
.cs-body :deep(ol) {
  color: var(--md-sys-color-on-surface);
  line-height: 1.75;
  padding-left: 1.35rem;
  display: grid;
  gap: 0.55rem;
  margin-bottom: 1.3rem;
}
.cs-body :deep(ul) { list-style: disc; }
.cs-body :deep(strong) { color: var(--md-sys-color-on-surface); font-weight: 700; }
.cs-body :deep(p > code), .cs-body :deep(li > code) { color: var(--md-sys-color-on-surface); }

/* Tables: the case studies compare measurements, and a wall of pipes is not a comparison */
.cs-body :deep(.md-table) {
  margin: 1.6rem 0;
  overflow-x: auto;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.85rem;
}
.cs-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  color: var(--md-sys-color-on-surface);
}
.cs-body :deep(th),
.cs-body :deep(td) {
  padding: 0.6rem 0.85rem;
  text-align: left;
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
  vertical-align: top;
}
.cs-body :deep(th) {
  background: var(--md-sys-color-surface-container-high);
  font-weight: 700;
  white-space: nowrap;
}
.cs-body :deep(tbody tr:last-child td) { border-bottom: none; }
.cs-body :deep(td code) { white-space: nowrap; }
.cs-body :deep(pre) {
  margin: 1.5rem 0;
  padding: 1.1rem 1.25rem;
  border-radius: 0.75rem;
  background: var(--md-sys-color-surface-container-high);
  overflow-x: auto;
  font-family: ui-monospace, 'SF Mono', 'Cascadia Code', Consolas, monospace;
  font-size: 0.82rem;
  line-height: 1.6;
  color: var(--md-sys-color-on-surface);
}
.cs-body :deep(code) {
  font-family: ui-monospace, 'SF Mono', 'Cascadia Code', Consolas, monospace;
  font-size: 0.85em;
  background: var(--md-sys-color-surface-container-high);
  padding: 0.1em 0.35em;
  border-radius: 0.3em;
}
.cs-body :deep(pre code) { background: transparent; padding: 0; font-size: inherit; }
.cs-body :deep(a) { color: var(--md-sys-color-primary); font-weight: 650; }
.cs-notfound { max-width: 46rem; margin: 0 auto; padding: 10rem 1.25rem; }
@media (max-width: 640px) {
  .cs-more { grid-template-columns: minmax(0, 1fr); }
}
</style>
