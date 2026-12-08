<script setup lang="ts">
// /hire — the page the QR code on the resume points to.
//
// Deliberately composition-only: three organisms, no inline sections. It exists because the QR used to
// drop a hiring manager on a portfolio homepage built for clients, where the first thing they saw was
// other people's projects rather than an answer to "can I hire this person".
import { hireProof } from '~/data/hireProof'

const { t } = useI18n()
const siteUrl = useRuntimeConfig().public.siteUrl

useSeoMeta({
  title: () => t('hire.metaTitle'),
  description: () => t('hire.metaDescription'),
  ogTitle: () => t('hire.metaTitle'),
  ogDescription: () => t('hire.metaDescription'),
  ogImage: `${siteUrl}/img/og-banner.png`,
})

// Structured data a recruiter's tooling can read without parsing prose.
useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        mainEntity: {
          '@type': 'Person',
          name: 'Ras Mikael',
          jobTitle: 'Full Stack Engineer',
          email: 'mailto:rasisg@gmail.com',
          url: `${siteUrl}/hire`,
          address: { '@type': 'PostalAddress', addressLocality: 'Alexandria', addressRegion: 'VA', addressCountry: 'US' },
          knowsLanguage: ['English', 'Amharic', 'Italian'],
          knowsAbout: ['Nuxt', 'Vue', 'TypeScript', 'Node.js', 'Cloudflare Workers', 'PostgreSQL'],
        },
        hasPart: hireProof.map((p) => ({
          '@type': 'CreativeWork',
          name: p.name,
          url: `${siteUrl}/work/${p.slug}`,
          description: p.blurb,
        })),
      }),
    },
  ],
})

</script>

<template>
  <div class="mx-auto max-w-4xl px-4 py-10 sm:py-14">
    <OHireHero />
    <OHireProof />
    <OHireFacts />

    <p class="pb-4 text-sm text-[var(--md-sys-color-on-surface-variant)]">
      {{ t('hire.footerNote') }}
    </p>
  </div>
</template>
