<script setup lang="ts">
// Consent banner: three real choices, not two plus a link to nowhere.
//
// Necessary is genuinely necessary (the admin session cookie) and cannot be switched off — offering a
// toggle that does nothing would be worse than not offering it. Analytics is off by default and is the
// only thing the "customise" panel can actually change.
const consent = useConsentStore()
const { t } = useI18n()

const panelOpen = ref(false)
const analyticsOn = ref(false)

onMounted(() => {
  consent.hydrate()
  analyticsOn.value = consent.decision === 'analytics'
  watch(() => consent.bannerOpen, (open) => {
    if (open) analyticsOn.value = consent.decision === 'analytics'
  })
})

async function saveCustom() {
  await consent.choose(analyticsOn.value)
  panelOpen.value = false
}
</script>

<template>
  <aside
    v-if="consent.bannerOpen"
    class="consent"
    role="region"
    :aria-label="t('consent.title')"
  >
    <div class="consent-inner">
      <p class="consent-title">{{ t('consent.title') }}</p>
      <p class="consent-body">{{ t('consent.body') }}</p>

      <fieldset v-if="panelOpen" class="consent-panel">
        <legend class="sr-only">{{ t('consent.customizeTitle') }}</legend>

        <div class="consent-row">
          <div class="consent-row-text">
            <span class="consent-row-label">
              {{ t('consent.necessaryLabel') }}
              <span class="consent-locked">{{ t('consent.alwaysOn') }}</span>
            </span>
            <span class="consent-row-desc">{{ t('consent.necessaryDesc') }}</span>
          </div>
          <input type="checkbox" checked disabled :aria-label="t('consent.necessaryLabel')" />
        </div>

        <div class="consent-row">
          <div class="consent-row-text">
            <label class="consent-row-label" for="consent-analytics">{{ t('consent.analyticsLabel') }}</label>
            <span class="consent-row-desc">{{ t('consent.analyticsDesc') }}</span>
          </div>
          <input id="consent-analytics" v-model="analyticsOn" type="checkbox" />
        </div>
      </fieldset>

      <div class="consent-actions">
        <template v-if="panelOpen">
          <button type="button" class="consent-btn consent-btn--primary" @click="saveCustom">
            {{ t('consent.saveChoices') }}
          </button>
          <button type="button" class="consent-btn" @click="panelOpen = false">
            {{ t('consent.cancel') }}
          </button>
        </template>
        <template v-else>
          <button type="button" class="consent-btn consent-btn--primary" @click="consent.choose(true)">
            {{ t('consent.accept') }}
          </button>
          <button type="button" class="consent-btn" @click="consent.choose(false)">
            {{ t('consent.necessary_only') }}
          </button>
          <button type="button" class="consent-btn consent-btn--ghost" @click="panelOpen = true">
            {{ t('consent.customize') }}
          </button>
        </template>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.consent {
  position: fixed;
  left: 1rem;
  right: 1rem;
  bottom: 1rem;
  z-index: 80;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.consent-inner {
  pointer-events: auto;
  width: min(40rem, 100%);
  padding: 1.1rem 1.2rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1rem;
  background: var(--md-sys-color-surface-container-high);
  box-shadow: 0 12px 40px rgb(0 0 0 / 18%);
}
.consent-title { margin: 0 0 0.35rem; font-weight: 700; font-size: 0.95rem; color: var(--md-sys-color-on-surface); }
.consent-body { margin: 0 0 0.85rem; font-size: 0.85rem; line-height: 1.6; color: var(--md-sys-color-on-surface); }
.consent-actions { display: flex; flex-wrap: wrap; gap: 0.55rem; }
.consent-btn {
  min-height: 2.6rem;
  padding: 0.5rem 1rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}
.consent-btn--primary { background: var(--md-sys-color-primary); border-color: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); }
.consent-btn--ghost { border-style: dashed; }
.consent-btn:focus-visible { outline: 2px solid var(--md-sys-color-primary); outline-offset: 2px; }

.consent-panel { border: 0; margin: 0 0 0.9rem; padding: 0; display: grid; gap: 0.75rem; }
.consent-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.consent-row-text { display: grid; gap: 0.15rem; }
.consent-row-label { font-size: 0.87rem; font-weight: 650; color: var(--md-sys-color-on-surface); }
.consent-row-desc { font-size: 0.78rem; line-height: 1.5; color: var(--md-sys-color-on-surface-variant); }
.consent-locked { font-weight: 500; font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--md-sys-color-primary); }
.consent-row input { margin-top: 0.2rem; width: 1.15rem; height: 1.15rem; accent-color: var(--md-sys-color-primary); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
