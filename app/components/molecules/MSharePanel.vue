<script setup lang="ts">
// The share sheet.
//
// It used to be a URL field with a Copy button — technically never silent, but not what "share" means to anyone
// holding a phone. A share sheet is a list of destinations: WhatsApp, Telegram, X, LinkedIn, Facebook, email, plus
// copy-link for everything else. This is that list, and it works on desktop too (where no native sheet exists).
//
// The tiles use the site's own Material Symbols icon set plus the network name, rather than redrawn brand logos:
// a wrong-looking WhatsApp mark is worse than a clearly-labelled row, and it keeps the panel consistent with the
// rest of the design system.
const props = withDefaults(
  defineProps<{
    url: string
    title?: string
    copied?: boolean
    label?: string
  }>(),
  { title: '', copied: false, label: '' },
)

const emit = defineEmits<{ close: [] }>()
const { copy } = useShare()
const { t } = useI18n()

const field = ref<HTMLInputElement | null>(null)
const justCopied = ref(props.copied)

onMounted(() => void nextTick().then(() => field.value?.select()))

const enc = (s: string) => encodeURIComponent(s)
const text = computed(() => (props.title ? `${props.title} — shiro` : 'shiro'))

/** Destinations, in the order a phone shows them: messaging first, then networks, then email. */
const targets = computed(() => [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: 'chat',
    href: `https://wa.me/?text=${enc(`${text.value} ${props.url}`)}`,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'send',
    href: `https://t.me/share/url?url=${enc(props.url)}&text=${enc(text.value)}`,
  },
  {
    id: 'x',
    name: 'X',
    icon: 'alternate_email',
    href: `https://twitter.com/intent/tweet?url=${enc(props.url)}&text=${enc(text.value)}`,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: 'work',
    href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(props.url)}`,
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: 'groups',
    href: `https://www.facebook.com/sharer/sharer.php?u=${enc(props.url)}`,
  },
  {
    id: 'email',
    name: 'Email',
    icon: 'mail',
    href: `mailto:?subject=${enc(props.title || 'shiro')}&body=${enc(`${text.value}\n\n${props.url}`)}`,
  },
])

const canNativeSheet = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function'

async function nativeMore() {
  try {
    await navigator.share({ title: props.title || 'shiro', text: text.value, url: props.url })
    emit('close')
  } catch {
    // dismissed — the panel stays, which is the point
  }
}

async function copyNow() {
  if (await copy(props.url)) justCopied.value = true
  else field.value?.select()
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
</script>

<template>
  <div class="share-panel" role="dialog" :aria-label="label || t('works.share')" @keydown="onKey">
    <p class="share-panel-title">
      {{ t('works.share') }}<template v-if="title"> · {{ title }}</template>
    </p>

    <ul class="share-targets">
      <li v-for="target in targets" :key="target.id">
        <a
          class="share-target"
          :href="target.href"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`${target.name}`"
          @click="emit('close')"
        >
          <span class="share-target-icon"><AIcon :name="target.icon" size="md" /></span>
          <span class="share-target-name">{{ target.name }}</span>
        </a>
      </li>
      <li v-if="canNativeSheet()">
        <button type="button" class="share-target" @click="nativeMore">
          <span class="share-target-icon"><AIcon name="more_horiz" size="md" /></span>
          <span class="share-target-name">{{ t('works.share_more') }}</span>
        </button>
      </li>
    </ul>

    <div class="share-copy">
      <p class="share-copy-label">
        {{ justCopied ? t('works.link_copied') : t('works.copy_link') }}
      </p>
      <div class="share-copy-row">
        <input
          ref="field"
          class="share-copy-input"
          :value="url"
          readonly
          @focus="($event.target as HTMLInputElement).select()"
        />
        <button type="button" class="share-copy-btn" @click="copyNow">{{ t('works.copy_link') }}</button>
      </div>
    </div>

    <button type="button" class="share-close" @click="emit('close')">{{ t('works.close') }}</button>
  </div>
</template>

<style scoped>
/* Mobile-first: a sheet that fills the card on a phone and becomes a compact card from 640px up. Every target is
   a ≥48px row so a thumb hits it, and the grid is 2 columns on a phone, 3 from 640px. */
.share-panel {
  display: grid;
  gap: 0.75rem;
  padding: 0.85rem;
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 1rem;
  background: var(--md-sys-color-surface-container-high);
  box-shadow: 0 18px 40px -20px rgb(0 0 0 / 45%);
}

.share-panel-title {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--md-sys-color-on-surface-variant);
}

.share-targets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 640px) {
  .share-targets {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.share-target {
  display: flex;
  width: 100%;
  min-height: 3rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.7rem;
  background: var(--md-sys-color-surface);
  color: var(--md-sys-color-on-surface);
  font-size: 0.82rem;
  font-weight: 600;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease;
}

.share-target:hover {
  border-color: var(--md-sys-color-primary);
  background: var(--md-sys-color-surface-container);
}

.share-target:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.share-target-icon {
  display: inline-flex;
  color: var(--md-sys-color-primary);
}

.share-target-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-copy {
  display: grid;
  gap: 0.3rem;
}

.share-copy-label {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--md-sys-color-on-surface-variant);
}

.share-copy-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.4rem;
}

.share-copy-input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.6rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.6rem;
  background: var(--md-sys-color-surface);
  color: inherit;
  font-size: 0.8rem;
}

.share-copy-btn {
  min-height: 2.75rem;
  padding: 0 0.9rem;
  border: 1px solid var(--md-sys-color-primary);
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.share-close {
  min-height: 2.75rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.share-copy-btn:focus-visible,
.share-close:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}
</style>
