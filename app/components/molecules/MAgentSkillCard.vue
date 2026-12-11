<script setup lang="ts">
export interface AgentSkill {
  slug: string
  title: string
  price: string
  priceValue: number
  blurb: string
  tags: string[]
  ships: string
  featured?: boolean
}

const { locale } = useI18n()

const props = withDefaults(defineProps<{
  item: AgentSkill
  href?: string
  soon?: boolean
  featured?: boolean
  email?: string
}>(), { href: '#', soon: true, featured: false, email: '' })

// While the store URL is a placeholder the honest action is not "buy" — it is "ask me about it".
// Same mailto plumbing as the enquiry form, with the pack name in the subject.
const packMailto = computed(() => {
  const subject = encodeURIComponent(`Question about ${props.item.title}`)
  return `mailto:${props.email}?subject=${subject}`
})

// A pack has no page of its own, so the share target is the landing page plus this pack's anchor.
// The recipient lands scrolled to the same card, which is the thing being recommended.
const siteUrl = useRuntimeConfig().public.siteUrl
const shareUrl = computed(() => `${siteUrl}/agent-skills#pack-${props.item.slug}`)
const shareOpen = ref(false)
const shareCopied = ref(false)
const { share: runShare } = useShare()

async function share() {
  const outcome = await runShare(props.item.title, shareUrl.value)
  if (outcome === 'shared') return
  shareCopied.value = outcome === 'copied'
  shareOpen.value = true
}
</script>

<template>
  <article :id="`pack-${item.slug}`" class="pack" :class="{ 'pack--featured': featured }">
    <header class="pack-top">
      <h3 class="pack-title">{{ item.title }}</h3>
      <span class="pack-price" :class="item.priceValue === 0 ? 'is-free' : 'is-paid'">{{ item.price }}</span>
      <button
        type="button"
        class="pack-share"
        :aria-label="$t('works.share_aria', { title: item.title })"
        @click="share"
      >
        <AIcon name="share" size="sm" />
      </button>
    </header>

    <!-- Every outcome except the native sheet renders here — a click can never produce nothing. -->
    <div v-if="shareOpen" class="pack-share-slot" @keydown.esc="shareOpen = false">
      <MSharePanel :url="shareUrl" :title="item.title" :copied="shareCopied" @close="shareOpen = false" />
    </div>

    <p class="pack-blurb" :lang="locale === 'en' ? undefined : 'en'">{{ item.blurb }}</p>

    <p class="pack-ships">
      <span class="pack-ships-label">{{ $t('agentSkills.ships') }}</span>
      {{ item.ships }}
    </p>

    <ul class="pack-tags">
      <li v-for="tag in item.tags" :key="tag">{{ tag }}</li>
    </ul>

    <footer class="pack-foot">
      <a v-if="soon" :href="packMailto" class="pack-link">{{ $t('agentSkills.ctaPack') }}</a>
      <a v-else :href="href" target="_blank" rel="noopener noreferrer" class="pack-link">
        {{ $t('agentSkills.ctaBuy') }} <span aria-hidden="true">→</span>
      </a>
    </footer>
  </article>
</template>

<style scoped>
.pack {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 1.35rem 1.25rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1.15rem;
  background: var(--md-sys-color-surface-container-low);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.pack:hover {
  border-color: var(--md-sys-color-primary);
  transform: translateY(-2px);
}

.pack-share-slot {
  position: relative;
  z-index: 5;
  margin-top: 0.75rem;
}

.pack-share {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  margin-left: auto;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
}

.pack-share:hover { border-color: var(--md-sys-color-primary); color: var(--md-sys-color-primary); }

/* arrival ring after following a shared /agent-skills#pack-<slug> link */
.pack.is-target {
  border-color: var(--md-sys-color-primary);
  box-shadow: 0 0 0 3px var(--md-sys-color-primary-container);
}
.pack-share:focus-visible { outline: 2px solid var(--md-sys-color-primary); outline-offset: 2px; }

.pack--featured {
  background: var(--md-sys-color-surface-container);
  border-color: rgb(0 0 0 / 35%);
  border-color: color-mix(in srgb, var(--md-sys-color-primary) 35%, transparent);
}

.pack-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.pack-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--md-sys-color-on-surface);
}

.pack-price {
  flex-shrink: 0;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.pack-price.is-free {
  background: rgb(0 0 0 / 18%);
  background: color-mix(in srgb, var(--md-sys-color-tertiary) 18%, transparent);
  color: var(--md-sys-color-tertiary);
}

.pack-price.is-paid {
  background: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
}

.pack-blurb {
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.88rem;
  line-height: 1.55;
}

.pack-ships {
  font-size: 0.76rem;
  color: var(--md-sys-color-on-surface-variant);
}

.pack-ships-label {
  color: var(--md-sys-color-primary);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  font-size: 0.68rem;
  margin-right: 0.35rem;
}

.pack-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pack-tags li {
  padding: 0.12rem 0.5rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  font-size: 0.68rem;
  color: var(--md-sys-color-on-surface-variant);
}

.pack-foot {
  margin-top: auto;
  padding-top: 0.35rem;
}

.pack-soon {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--md-sys-color-on-surface-variant);
  opacity: 0.75;
}

.pack-link {
  /* A text link is still a tap target: 20px tall fails WCAG 2.2 AA (24x24), and these 11 links
     were exactly the regression the audit script caught after the CTA change. */
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--md-sys-color-primary);
}

.pack-link:hover {
  text-decoration: underline;
}
</style>
