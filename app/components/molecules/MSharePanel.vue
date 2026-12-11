<script setup lang="ts">
// The visible outcome of a share attempt — and the reason share can never be a silent no-op.
//
// It exists as its own molecule because the feedback must not depend on a toast: `OToast` is mounted only in the
// admin layout, so on public pages every toast is written to the store and rendered nowhere. Rather than have the
// share flow rely on a host that may not be there, both cards render this panel, and it reports what happened
// (`copied` vs `manual`) inline.
const props = withDefaults(
  defineProps<{
    url: string
    copied?: boolean
    label?: string
  }>(),
  { copied: false, label: '' },
)

const emit = defineEmits<{ close: [] }>()
const { copy } = useShare()
const { t } = useI18n()
const field = ref<HTMLInputElement | null>(null)
const justCopied = ref(props.copied)

onMounted(() => void nextTick().then(() => field.value?.select()))

async function copyNow() {
  if (await copy(props.url)) {
    justCopied.value = true
  } else {
    field.value?.select() // leave it selected so a long-press / Ctrl+C works
  }
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
</script>

<template>
  <div class="share-panel" role="dialog" :aria-label="label || t('works.share')" @keydown="onKey">
    <p class="share-panel-label">
      {{ justCopied ? t('works.link_copied') : t('works.share') }}
    </p>
    <input ref="field" class="share-panel-input" :value="url" readonly @focus="($event.target as HTMLInputElement).select()" />
    <div class="share-panel-actions">
      <button type="button" class="share-panel-btn" @click="copyNow">{{ t('works.copy_link') }}</button>
      <button type="button" class="share-panel-btn share-panel-btn--ghost" @click="emit('close')">
        {{ t('works.close') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Mobile-first: the panel spans its container on a phone (thumb reach, no hover) and becomes a compact card from
   640px up. Every control is ≥44px and the URL field is readonly + auto-selected, so a long-press copy works on a
   device that never gave us a clipboard. */
.share-panel {
  display: grid;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 1rem;
  background: var(--md-sys-color-surface-container-high);
  box-shadow: 0 18px 40px -20px rgb(0 0 0 / 45%);
}

.share-panel-label {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--md-sys-color-on-surface-variant);
}

.share-panel-input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.6rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.6rem;
  background: var(--md-sys-color-surface);
  color: inherit;
  font-size: 0.85rem;
}

.share-panel-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.share-panel-btn {
  min-height: 2.75rem;
  border: 1px solid var(--md-sys-color-primary);
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.share-panel-btn--ghost {
  background: transparent;
  color: var(--md-sys-color-primary);
}

.share-panel-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}
</style>
