<script setup lang="ts">
// Consent banner. Deliberately not a modal: it must never block reading the page, and it must be
// dismissable without granting anything.
const consent = useConsentStore()
const { t } = useI18n()

onMounted(() => consent.hydrate())
</script>

<template>
  <div v-if="consent.bannerOpen" class="consent" role="region" :aria-label="t('consent.title')">
    <div class="consent-inner">
      <div class="consent-copy">
        <p class="consent-title">{{ t('consent.title') }}</p>
        <p class="consent-body">{{ t('consent.body') }}</p>
        <details class="consent-details">
          <summary>{{ t('consent.details') }}</summary>
          <ul>
            <li><strong>{{ t('consent.necessary') }}:</strong> {{ t('consent.necessary_list') }}</li>
            <li><strong>{{ t('consent.analytics') }}:</strong> {{ t('consent.analytics_list') }}</li>
          </ul>
        </details>
      </div>

      <div class="consent-actions">
        <button type="button" class="btn btn-solid" @click="consent.choose(true)">
          {{ t('consent.accept') }}
        </button>
        <button type="button" class="btn btn-ghost" @click="consent.choose(false)">
          {{ t('consent.necessary_only') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.consent {
  position: fixed;
  z-index: 90;
  inset: auto 0 0 0;
  padding: 0.75rem;
  background: var(--md-sys-color-surface-container-high);
  border-top: 1px solid var(--md-sys-color-outline-variant);
  box-shadow: 0 -8px 32px rgb(0 0 0 / 18%);
}

.consent-inner {
  display: flex;
  max-width: 72rem;
  margin: 0 auto;
  gap: 1rem;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
}

.consent-copy { flex: 1 1 22rem; min-width: 16rem; }

.consent-title {
  color: var(--md-sys-color-on-surface);
  font-weight: 700;
  font-size: 0.9rem;
}

.consent-body {
  margin-top: 0.25rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.8rem;
  line-height: 1.55;
}

.consent-details {
  margin-top: 0.4rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.78rem;
}

.consent-details summary { cursor: pointer; color: var(--md-sys-color-primary); font-weight: 650; min-height: 1.5rem; }

.consent-details ul { margin: 0.4rem 0 0 1rem; list-style: disc; display: grid; gap: 0.25rem; }

.consent-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }

.btn {
  min-height: 2.75rem;
  padding: 0 1rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-solid {
  border: 1px solid var(--md-sys-color-primary);
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}

.btn-ghost {
  border: 1px solid var(--md-sys-color-outline-variant);
  background: transparent;
  color: var(--md-sys-color-on-surface);
}

.btn:focus-visible { outline: 2px solid var(--md-sys-color-primary); outline-offset: 2px; }

@media (max-width: 640px) {
  .consent-actions { width: 100%; }
  .btn { flex: 1 1 8rem; }
}
</style>
