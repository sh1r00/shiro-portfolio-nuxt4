<script setup lang="ts">
// Live vitals: is this project actually up right now, and how fast does it answer?
//
// Deliberately client-side. The page is prerendered, so a build-time status would be a snapshot sold
// as current — the opposite of what this block is for.
const props = defineProps<{ slug: string }>()

const { t } = useI18n()

type Vitals = { ok: boolean, status: number, ms: number, checkedAt: string, reason?: string }

const vitals = ref<Vitals | null>(null)
const state = ref<'loading' | 'ready' | 'failed'>('loading')

async function check() {
  state.value = 'loading'
  try {
    vitals.value = await $fetch<Vitals>(`/api/projects/${props.slug}/status`)
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}

onMounted(check)
</script>

<template>
  <div class="vitals" aria-live="polite">
    <template v-if="state === 'loading'">
      <span class="vitals-dot is-unknown" aria-hidden="true" />
      <span class="vitals-label">{{ $t('works.vitals_checking') }}</span>
    </template>

    <template v-else-if="state === 'failed'">
      <span class="vitals-dot is-unknown" aria-hidden="true" />
      <span class="vitals-label">{{ $t('works.vitals_unknown') }}</span>
    </template>

    <template v-else-if="vitals?.ok">
      <span class="vitals-dot is-up" aria-hidden="true" />
      <span class="vitals-label">{{ $t('works.vitals_up') }}</span>
      <span class="vitals-meta">{{ vitals.status }} · {{ vitals.ms }} ms</span>
    </template>

    <template v-else>
      <span class="vitals-dot is-down" aria-hidden="true" />
      <span class="vitals-label">{{ $t('works.vitals_down') }}</span>
      <span class="vitals-meta">{{ vitals?.reason === 'timeout' ? $t('works.vitals_timeout') : (vitals?.status || '—') }}</span>
    </template>

    <button type="button" class="vitals-refresh" :disabled="state === 'loading'" @click="check">
      {{ $t('works.vitals_refresh') }}
    </button>
  </div>
</template>

<style scoped>
.vitals {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
  padding: 0.4rem 0.5rem 0.4rem 0.75rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  font-size: 0.78rem;
}

.vitals-dot {
  width: 0.5rem;
  height: 0.5rem;
  flex: 0 0 auto;
  border-radius: 50%;
}

.vitals-dot.is-up { background: #2fae6a; }
.vitals-dot.is-down { background: #d94f4f; }
.vitals-dot.is-unknown { background: var(--md-sys-color-outline); }

.vitals-label {
  color: var(--md-sys-color-on-surface);
  font-weight: 650;
}

.vitals-meta {
  color: var(--md-sys-color-on-surface-variant);
  font-variant-numeric: tabular-nums;
}

.vitals-refresh {
  min-height: 1.75rem;
  padding: 0.15rem 0.6rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-primary);
  font-size: 0.72rem;
  font-weight: 650;
  cursor: pointer;
}

.vitals-refresh:hover { border-color: var(--md-sys-color-primary); }
.vitals-refresh:disabled { opacity: 0.55; cursor: wait; }

.vitals-refresh:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}
</style>
