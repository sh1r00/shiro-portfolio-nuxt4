<script setup lang="ts">
const { locale } = useI18n()
const head = useLocaleHead({ seo: true })
const siteUrl = useRuntimeConfig().public.siteUrl
const TITLE = 'shiro — where style meets function'
const DESCRIPTION = 'Full-stack web development portfolio — Nuxt 4, Vue 3, M3 Design, production apps and ready-to-use templates'

// Structured data: who this site belongs to. No `knowsAbout` list — that copy already exists in the
// skills section, and a second hand-maintained copy would drift.
const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'shiro',
  url: `${siteUrl}/`,
  jobTitle: 'Full-stack developer',
  sameAs: ['https://github.com/sh1r00'],
}

useHead(() => ({
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(personSchema) }],
  title: TITLE,
  meta: [
    { name: 'description', content: DESCRIPTION },
    ...(head.value.meta || []),
    { property: 'og:title', content: TITLE },
    { property: 'og:description', content: DESCRIPTION },
    { property: 'og:url', content: `${siteUrl}/` },
  ],
  link: [...(head.value.link || [])],
  htmlAttrs: { ...(head.value.htmlAttrs || {}), lang: locale.value },
}))
</script>

<template>
  <OHeroSection />
  <MMarquee />
  <OStatsSection v-reveal />
  <OWorksSection v-reveal />
  <OCaseStudiesSection v-reveal />
  <OScreenshotsCarousel v-reveal />
  <OSkillsSection v-reveal />
  <OAgentSkillsSection v-reveal />
  <OAboutSection v-reveal />
  <OContactSection v-reveal />
</template>
