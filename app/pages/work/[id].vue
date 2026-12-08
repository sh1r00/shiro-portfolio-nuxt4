<script setup lang="ts">
// Share landing for one project.
//
// Crawlers keep THIS url and its tags — which is the whole point: an anchor like /#work-7 cannot
// carry per-project Open Graph, because tags are read from the shared URL's HTML and crawlers do not
// run JavaScript. Humans are handed straight to the project in the portfolio, scrolled and ringed.
const route = useRoute()
const siteUrl = useRuntimeConfig().public.siteUrl
const { t } = useI18n()

const id = String(route.params.id)
const { data } = await useAsyncData(`work-share-${id}`, () => $fetch<any>('/api/works'))

const project = computed(() => (data.value?.live || []).find((p: any) => String(p.id) === id) || null)

if (!project.value) {
  throw createError({ statusCode: 404, statusMessage: 'Project not found', fatal: true })
}

const ogImage = computed(() => {
  const thumb = project.value?.thumbnail
  if (!thumb) return `${siteUrl}/img/og-home.png`
  return /^https?:\/\//.test(thumb) ? thumb : `${siteUrl}${thumb.startsWith('/') ? '' : '/'}${thumb}`
})

useHead(() => ({
  title: `${project.value?.title ?? 'Project'} — shiro`,
  meta: [
    { name: 'description', content: `${project.value?.title} — a project by shiro.` },
    { property: 'og:type', content: 'article' },
    { property: 'og:title', content: `${project.value?.title} — shiro` },
    { property: 'og:description', content: `${project.value?.title} — a project by shiro.` },
    { property: 'og:image', content: ogImage.value },
    { property: 'og:url', content: `${siteUrl}/work/${id}` },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'robots', content: 'noindex, follow' },
  ],
}))

// Hand the visitor to the portfolio, at the card that was shared.
onMounted(() => {
  navigateTo(`/#work-${id}`, { replace: true })
})
</script>

<template>
  <main class="share">
    <p class="section-eyebrow">{{ t('works.live_badge') }}</p>
    <h1>{{ project?.title }}</h1>
    <img v-if="project?.thumbnail" :src="project.thumbnail" :alt="project?.title" class="share-image">
    <p class="share-note">
      <NuxtLink :to="`/#work-${id}`" class="share-link">Open it in the portfolio</NuxtLink>
      <a :href="project?.url" target="_blank" rel="noopener noreferrer" class="share-link">{{ t('works.view_site') }} ↗</a>
    </p>
  </main>
</template>

<style scoped>
.share {
  display: grid;
  max-width: 44rem;
  margin: 0 auto;
  padding: 7rem 1.25rem 4rem;
  gap: 1rem;
  justify-items: start;
}

.share h1 {
  color: var(--md-sys-color-on-surface);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(2rem, 5vw, 3rem);
  font-weight: 700;
  letter-spacing: -0.04em;
}

.share-image {
  width: 100%;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1rem;
}

.share-note {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
}

.share-link {
  display: inline-flex;
  min-height: 1.5rem;
  align-items: center;
  color: var(--md-sys-color-primary);
  font-weight: 650;
}

.share-link:hover {
  text-decoration: underline;
}
</style>
