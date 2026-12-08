<script setup lang="ts">
// Recruiter landing page hero. Two actions only: write to me, or take the resume.
// One ask per surface — the whole point of /hire is that a hiring manager does not have to hunt.
const { t } = useI18n()

const EMAIL = 'rasisg@gmail.com'
const mailto = computed(() =>
  `mailto:${EMAIL}?subject=${encodeURIComponent('Full stack role — saw your portfolio')}`,
)
</script>

<template>
  <section class="border-b border-[var(--md-sys-color-outline-variant)] pb-8">
    <p class="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--md-sys-color-primary)]">
      {{ t('hire.kicker') }}
    </p>
    <h1 class="mt-3 max-w-3xl text-4xl font-bold leading-tight text-[var(--md-sys-color-on-surface)] sm:text-5xl">
      {{ t('hire.title') }}
    </h1>
    <p class="mt-4 max-w-2xl text-lg leading-relaxed text-[var(--md-sys-color-on-surface)]">
      {{ t('hire.lede') }}
    </p>

    <div class="mt-6 flex flex-wrap items-center gap-3">
      <a
        :href="mailto"
        class="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] px-6 font-semibold text-[var(--md-sys-color-on-primary)] transition-transform hover:scale-[1.02]"
      >
        <AIcon name="mail" size="sm" />
        {{ t('hire.ctaPrimary') }}
      </a>
      <a
        href="/resume-ras-mikael.pdf"
        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--md-sys-color-outline-variant)] px-6 font-semibold text-[var(--md-sys-color-on-surface)] transition-colors hover:border-[var(--md-sys-color-primary)]"
        download
      >
        <AIcon name="download" size="sm" />
        {{ t('hire.ctaSecondary') }}
      </a>
    </div>
  </section>
</template>
