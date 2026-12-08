<script setup lang="ts">
import catalogue from '~/data/agentSkills.json'

const { t, locale } = useI18n()
const head = useLocaleHead({ seo: true })
const siteUrl = useRuntimeConfig().public.siteUrl
const route = useRoute()

// Shared packs arrive as /agent-skills#pack-<slug>. The page is prerendered, so the browser's own
// hash scrolling is unreliable on hydration — scroll and highlight deliberately instead.
function applyPackHash() {
  const match = /^#pack-(.+)$/.exec(route.hash || '')
  if (!match) return
  nextTick(() => {
    const el = document.getElementById(`pack-${match[1]}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.add('is-target')
    setTimeout(() => el.classList.remove('is-target'), 2600)
  })
}

onMounted(() => {
  applyPackHash()
  watch(() => route.hash, applyPackHash)
})

const items = catalogue.items
const soon = catalogue.marketplaceUrl === '#'
const href = catalogue.marketplaceUrl
const freeCount = items.filter((i) => i.priceValue === 0).length
const lowestPaid = Math.min(...items.filter((i) => i.priceValue > 0).map((i) => i.priceValue))

const steps = [
  { key: 'step1', title: 'how.step1.t', body: 'how.step1.d' },
  { key: 'step2', title: 'how.step2.t', body: 'how.step2.d' },
  { key: 'step3', title: 'how.step3.t', body: 'how.step3.d' },
]

// ItemList, not Product: there is no purchasable URL yet, and claiming `offers`/`availability` we
// cannot honour is the same lie as the disabled button this page used to have.
const itemListSchema = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: t('agentSkills.title'),
  numberOfItems: items.length,
  itemListElement: items.map((item, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: item.title,
    description: item.blurb,
    url: `${siteUrl}${locale.value === 'en' ? '' : '/' + locale.value}/agent-skills#${item.slug}`,
  })),
}))

useHead(() => ({
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(itemListSchema.value) }],
  title: `${t('agentSkills.landing.kicker')} — shiro`,
  meta: [
    { name: 'description', content: t('agentSkills.subtitle') },
    ...(head.value.meta || []),
    { property: 'og:title', content: `${t('agentSkills.landing.kicker')} — shiro` },
    { property: 'og:description', content: t('agentSkills.subtitle') },
    { property: 'og:url', content: `${siteUrl}${locale.value === 'en' ? '' : '/' + locale.value}/agent-skills` },
  ],
  link: [...(head.value.link || [])],
  htmlAttrs: { ...(head.value.htmlAttrs || {}), lang: locale.value },
}))
</script>

<template>
  <div class="packs">
    <header class="packs-hero">
      <NuxtLink to="/" class="packs-back">← {{ t('agentSkills.landing.back') }}</NuxtLink>
      <p class="section-eyebrow">{{ t('agentSkills.landing.kicker') }}</p>
      <h1>{{ t('agentSkills.landing.title') }}</h1>
      <p class="packs-lede">{{ t('agentSkills.landing.subtitle') }}</p>

      <dl class="packs-stats">
        <div>
          <dt>{{ t('agentSkills.stats.count') }}</dt>
          <dd>{{ items.length }}</dd>
        </div>
        <div>
          <dt>{{ t('agentSkills.stats.free') }}</dt>
          <dd>{{ freeCount }}</dd>
        </div>
        <div>
          <dt>{{ t('agentSkills.stats.from') }}</dt>
          <dd>${{ lowestPaid }}</dd>
        </div>
      </dl>
    </header>

    <section class="packs-excerpt">
      <h2 class="packs-h2">{{ t('agentSkills.excerptCaption', { pack: catalogue.excerpt.packTitle }) }}</h2>
      <pre class="packs-pre">{{ catalogue.excerpt.text }}</pre>
    </section>

    <section class="packs-why">
      <h2>{{ t('agentSkills.why.title') }}</h2>
      <p>{{ t('agentSkills.why.body') }}</p>
      <AButton v-if="soon" :href="`mailto:${catalogue.inquiryEmail}?subject=${encodeURIComponent('Agent skills — question')}`" variant="outlined" size="md">
        {{ t('agentSkills.ctaPack') }}
      </AButton>
      <AButton v-else :href="href" variant="filled" size="md">{{ t('agentSkills.ctaBuy') }}</AButton>
    </section>

    <section class="packs-grid-wrap" aria-labelledby="packs-list">
      <h2 id="packs-list" class="packs-h2">{{ t('agentSkills.title') }}</h2>
      <p class="packs-bridge">
        {{ t('agentSkills.bridge') }}
        <NuxtLink to="/#works" class="packs-bridge-link">{{ t('works.live_projects') }} ↓</NuxtLink>
      </p>
      <div class="packs-grid">
        <MAgentSkillCard
          v-for="item in items"
          :key="item.slug"
          :item="item"
          :href="href"
          :soon="soon"
          :featured="item.featured"
          :email="catalogue.inquiryEmail"
        />
      </div>
      <p class="packs-note">{{ t('agentSkills.note') }}</p>
    </section>

    <section class="packs-runtimes" aria-labelledby="packs-runtimes-title">
      <h2 id="packs-runtimes-title" class="packs-h2">{{ catalogue.runtimes.title }}</h2>
      <p class="runtimes-claim">{{ catalogue.runtimes.claim }}</p>
      <ul class="runtimes-list">
        <li v-for="rt in catalogue.runtimes.items" :key="rt.name" class="runtimes-row">
          <span class="runtimes-name">{{ rt.name }}</span>
          <span class="runtimes-loader">{{ rt.loader }}</span>
          <span :class="['runtimes-status', `runtimes-status--${rt.status}`]">
            {{ rt.status === 'verified' ? t('agentSkills.verified') : t('agentSkills.expected') }}
          </span>
        </li>
      </ul>
      <p class="runtimes-note">{{ catalogue.runtimes.note }}</p>
    </section>

    <section class="packs-how">
      <h2 class="packs-h2">{{ t('agentSkills.how.title') }}</h2>
      <ol class="packs-steps">
        <li v-for="(step, i) in steps" :key="step.key">
          <span class="packs-step-num">{{ String(i + 1).padStart(2, '0') }}</span>
          <h3>{{ t(`agentSkills.${step.title}`) }}</h3>
          <p>{{ t(`agentSkills.${step.body}`) }}</p>
        </li>
      </ol>
    </section>

    <section class="packs-inquiry">
      <MInquiryForm :email="catalogue.inquiryEmail" />
    </section>
  </div>
</template>

<style scoped>
.packs {
  background: var(--md-sys-color-surface);
  padding: 6.5rem 0 5rem;
}

.packs-hero,
.packs-grid-wrap,
.packs-how,
.packs-why {
  max-width: 72rem;
  margin: 0 auto;
  padding: 0 1.25rem;
}

.packs-back {
  display: inline-flex;
  align-items: center;
  min-height: 1.5rem;
  margin-bottom: 2rem;
  color: var(--md-sys-color-primary);
  font-size: 0.85rem;
  font-weight: 650;
}

.packs-hero h1 {
  margin-top: 0.6rem;
  max-width: 46rem;
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(2.4rem, 6vw, 4rem);
  font-weight: 700;
  letter-spacing: -0.055em;
  line-height: 1.02;
}

.packs-lede {
  margin-top: 1.1rem;
  max-width: 40rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 1.05rem;
  line-height: 1.65;
}

.packs-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 2.5rem;
  margin-top: 2rem;
  padding: 1.1rem 0;
  border-top: 1px solid var(--md-sys-color-outline-variant);
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
}

.packs-stats dt {
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.packs-stats dd {
  margin-top: 0.25rem;
  color: var(--md-sys-color-on-surface);
  font-size: 1.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.packs-grid-wrap {
  margin-top: 4rem;
}

.packs-h2 {
  margin-bottom: 1.5rem;
  color: var(--md-sys-color-on-surface);
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.packs-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(17.5rem, 1fr));
}

.packs-note {
  margin-top: 1.25rem;
  max-width: 40rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.78rem;
  line-height: 1.6;
}

.packs-how {
  margin-top: 4.5rem;
}

.packs-steps {
  display: grid;
  gap: 1.25rem;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

.packs-steps li {
  padding: 1.35rem 1.25rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1.15rem;
  background: var(--md-sys-color-surface-container-low);
}

.packs-step-num {
  color: var(--md-sys-color-primary);
  font-size: 0.75rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.08em;
}

.packs-steps h3 {
  margin: 0.5rem 0 0.4rem;
  color: var(--md-sys-color-on-surface);
  font-size: 1rem;
  font-weight: 700;
}

.packs-steps p {
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.86rem;
  line-height: 1.6;
}

.packs-inquiry {
  max-width: 72rem;
  margin: 4.5rem auto 0;
  padding: 0 1.25rem;
}

.packs-why {
  /* sits directly under the hero now: the argument comes before the catalogue */
  padding-top: 0;
}

.packs-bridge {
  max-width: 40rem;
  margin: -0.5rem 0 1.25rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.9rem;
  line-height: 1.6;
}

.packs-bridge-link {
  display: inline-flex;
  min-height: 1.5rem;
  align-items: center;
  color: var(--md-sys-color-primary);
  font-weight: 700;
}

.packs-bridge-link:hover {
  text-decoration: underline;
}

.packs-runtimes { margin: 0 auto; max-width: 62rem; padding: 0 1.25rem 3rem; }
.runtimes-claim {
  font-size: 1.05rem;
  line-height: 1.6;
  color: var(--md-sys-color-on-surface);
  max-width: 60ch;
  margin: 0 0 1.5rem;
}
.runtimes-list { list-style: none; padding: 0; margin: 0 0 1.25rem; border-top: 1px solid var(--md-sys-color-outline-variant); }
.runtimes-row {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.4fr) auto;
  gap: 1rem;
  align-items: baseline;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
}
.runtimes-name { font-weight: 650; color: var(--md-sys-color-on-surface); }
.runtimes-loader { font-size: 0.85rem; color: var(--md-sys-color-on-surface-variant); }
.runtimes-status {
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  white-space: nowrap;
}
.runtimes-status--verified { background: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); }
.runtimes-status--expected { border: 1px solid var(--md-sys-color-outline); color: var(--md-sys-color-on-surface); }
.runtimes-note { font-size: 0.85rem; line-height: 1.65; color: var(--md-sys-color-on-surface); max-width: 62ch; margin: 0; }
@media (max-width: 640px) {
  .runtimes-row { grid-template-columns: 1fr auto; row-gap: 0.25rem; }
  .runtimes-loader { grid-column: 1 / -1; }
}

.packs-excerpt {
  max-width: 72rem;
  margin: 4.5rem auto 0;
  padding: 0 1.25rem;
}

.packs-pre {
  overflow-x: auto;
  margin: 0;
  padding: 1.25rem 1.35rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1rem;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.8rem;
  line-height: 1.65;
  tab-size: 2;
}

.packs-why h2 {
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(1.6rem, 3.5vw, 2.2rem);
  font-weight: 700;
  letter-spacing: -0.03em;
}

.packs-why p {
  margin: 0.9rem 0 1.5rem;
  max-width: 42rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.95rem;
  line-height: 1.7;
}
</style>
