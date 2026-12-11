<script setup lang="ts">
// Molecule: Project card for works section.
//
// The card body is a link to the live site; the share control is its SIBLING, not a child. A button
// inside an anchor is invalid HTML and breaks keyboard activation, so this is a wrapper with two
// interactive children rather than one big <a>.
const props = defineProps<{
  title: string
  url: string
  thumbnail?: string
  isLive?: boolean
  isUpcoming?: boolean
  featured?: boolean
  featuredSite?: string
  /** database id — present only for live projects, which are the ones that can be shared */
  workId?: number | string
  /** arrival highlight after following a share link */
  highlighted?: boolean
}>()

const { t } = useI18n()
const toast = useToastStore()
const siteUrl = useRuntimeConfig().public.siteUrl

// Share the project's canonical URL: its case-study page when it has one, else the numeric hop.
const shareUrl = computed(() => (props.workId ? `${siteUrl}${projectPath({ id: props.workId, title: props.title })}` : ''))
const anchorId = computed(() => (props.workId ? `work-${props.workId}` : undefined))

const shareOpen = ref(false)
const shareField = ref<HTMLInputElement | null>(null)

/**
 * The native share sheet belongs on a phone — not on "any device that reports touch".
 *
 * A touchscreen laptop reports `pointer: coarse` while still having a trackpad and a mouse. Routing those to
 * `navigator.share()` is how a desktop visitor ends up clicking Share and getting nothing: on several Chrome
 * builds the sheet never settles, so the promise stays pending, no toast appears, nothing is logged — and the
 * page reads as frozen because the interaction is still hijacked. Require `(hover: none)` as well: a device you
 * point at is a device that wants a copyable link.
 */
const canNativeShare = () =>
  typeof navigator !== 'undefined' &&
  typeof navigator.share === 'function' &&
  window.matchMedia('(pointer: coarse)').matches &&
  window.matchMedia('(hover: none)').matches

/** Clipboard only exists in a secure context; on http:// it is undefined and the old code threw. */
async function copyLink(): Promise<boolean> {
  try {
    if (!window.isSecureContext || !navigator.clipboard) return false
    await navigator.clipboard.writeText(shareUrl.value)
    return true
  } catch {
    return false
  }
}

async function share() {
  if (!shareUrl.value) return

  // 1. A phone with a share sheet gets the share sheet — that is where the destinations live. Raced against a
  //    timer, because a sheet that never settles must not swallow the interaction: the panel is always better
  //    than a dead click.
  if (canNativeShare()) {
    try {
      const settled = await Promise.race([
        navigator.share({ title: props.title, text: `${props.title} — shiro`, url: shareUrl.value }).then(
          () => 'shared',
          () => 'shared', // dismissed or refused — either way it settled
        ),
        new Promise((resolve) => setTimeout(() => resolve('timeout'), 1500)),
      ])
      if (settled === 'shared') return
    } catch {
      // fall through to a path that always does something
    }
  }

  // 2. Desktop (and any secure context) gets the clipboard.
  if (await copyLink()) {
    toast.success(t('works.link_copied'))
    return
  }

  // 3. Everything else gets the URL in a field they can copy by hand. A share button that does nothing
  //    visible is worse than one that shows you the link.
  shareOpen.value = true
  await nextTick()
  shareField.value?.select()
}

async function copyFromPanel() {
  if (await copyLink()) {
    toast.success(t('works.link_copied'))
    shareOpen.value = false
  } else {
    shareField.value?.select() // leave it selected so a long-press / Ctrl+C works
  }
}

function onShareKey(event: KeyboardEvent) {
  if (event.key === 'Escape') shareOpen.value = false
}
</script>

<template>
  <article
    :id="anchorId"
    class="project-card group block h-full"
    :class="{ 'project-card-featured': featured, 'is-target': highlighted }"
  >
    <a
      :href="url"
      target="_blank"
      rel="noopener noreferrer"
      class="project-card-hit block h-full"
    >
      <div class="project-card-inner">
        <div class="project-card-image">
          <AImage
            v-if="thumbnail"
            :src="thumbnail"
            :alt="title"
            :priority="featured"
            :sizes="featured ? '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 760px' : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px'"
          />
          <div v-else-if="featuredSite" class="project-card-featured-art" aria-hidden="true">
            <span class="project-card-art-label">MARKETING-GEN</span>
            <span class="project-card-art-orbit project-card-art-orbit-one" />
            <span class="project-card-art-orbit project-card-art-orbit-two" />
            <span class="project-card-art-mark">M</span>
            <span class="project-card-art-domain">{{ featuredSite }}</span>
          </div>
          <div v-else class="aspect-video flex items-center justify-center">
            <span class="opacity-20"><AIcon name="image" size="lg" /></span>
          </div>
          <div v-if="isLive" class="project-card-live">
            <span class="project-card-live-dot" />
            {{ $t('works.live_badge') }}
          </div>
          <div v-else-if="isUpcoming" class="project-card-upcoming">
            <span class="project-card-upcoming-dot" />
            {{ $t('works.upcoming_badge') }}
          </div>
        </div>

        <div class="project-card-copy">
          <div>
            <h3 class="project-card-title">{{ title }}</h3>
            <p v-if="featuredSite" class="project-card-domain">{{ featuredSite }}</p>
            <span class="project-card-link">
              {{ $t('works.view_site') }}
              <span aria-hidden="true">↗</span>
            </span>
          </div>
          <span class="project-card-arrow" aria-hidden="true">↗</span>
        </div>
      </div>
    </a>

    <button
      v-if="workId"
      type="button"
      class="project-card-share"
      :aria-label="$t('works.share_aria', { title })"
      @click.stop="share"
    >
      <AIcon name="share" size="sm" />
      <span class="project-card-share-label">{{ $t('works.share') }}</span>
    </button>

    <!-- The fallback that makes the control honest: when there is no share sheet and no clipboard (http://,
         a locked-down browser, an older phone), the link appears instead of the button doing nothing. -->
    <div
      v-if="shareOpen"
      class="project-card-share-panel"
      role="dialog"
      :aria-label="$t('works.share')"
      @keydown="onShareKey"
    >
      <label class="project-card-share-panel-label" :for="`share-url-${workId}`">{{ $t('works.share') }}</label>
      <input
        :id="`share-url-${workId}`"
        ref="shareField"
        class="project-card-share-panel-input"
        :value="shareUrl"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
      />
      <div class="project-card-share-panel-actions">
        <button type="button" class="project-card-share-panel-btn" @click="copyFromPanel">
          {{ $t('works.copy_link') }}
        </button>
        <button
          type="button"
          class="project-card-share-panel-btn project-card-share-panel-btn--ghost"
          @click="shareOpen = false"
        >
          {{ $t('works.close') }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.project-card {
  position: relative;
}

.project-card-hit:focus-visible {
  border-radius: 1.25rem;
  outline: 3px solid var(--md-sys-color-primary);
  outline-offset: 4px;
}

/* arrival ring: the card someone shared is obvious for a moment, then it fades back */
.project-card.is-target .project-card-inner {
  border-color: var(--md-sys-color-primary);
  box-shadow: 0 0 0 4px rgb(0 0 0 / 32%);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--md-sys-color-primary) 32%, transparent);
}

.project-card-share {
  position: absolute;
  top: 0.85rem;
  left: 0.85rem;
  z-index: 2;
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.7rem;
  border: 1px solid rgb(255 255 255 / 36%);
  border-radius: 999px;
  /* Solid, not translucent: this control sits over arbitrary screenshots, so its legibility must not
     depend on what is behind it — and a semi-transparent pill cannot be contrast-measured at all. */
  background: #101014;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 180ms ease, border-color 180ms ease;
}

.project-card-share:hover {
  background: #1c1c22;
  border-color: rgb(255 255 255 / 62%);
}

.project-card-share:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

/* Share fallback panel. Mobile-first: it spans the card on a phone (thumb reach, no hover), and becomes a
   compact card from 640px up. Every control is ≥44px, and the URL field is readonly + auto-selected so a
   long-press copy works on a device that never gave us a clipboard. */
.project-card-share-panel {
  position: absolute;
  top: 3.4rem;
  left: 0.5rem;
  right: 0.5rem;
  z-index: 5;
  display: grid;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 1rem;
  background: var(--md-sys-color-surface-container-high);
  box-shadow: 0 18px 40px -20px rgb(0 0 0 / 45%);
}

@media (min-width: 640px) {
  .project-card-share-panel {
    left: 0.85rem;
    right: auto;
    width: min(22rem, 90%);
  }
}

.project-card-share-panel-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--md-sys-color-on-surface-variant);
}

.project-card-share-panel-input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.6rem;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 0.6rem;
  background: var(--md-sys-color-surface);
  color: inherit;
  font-size: 0.85rem;
}

.project-card-share-panel-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.project-card-share-panel-btn {
  min-height: 2.75rem;
  border: 1px solid var(--md-sys-color-primary);
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.project-card-share-panel-btn--ghost {
  background: transparent;
  color: var(--md-sys-color-primary);
}

.project-card-share-panel-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.project-card-share-label {
  display: none;
}

@media (min-width: 640px) {
  .project-card-share-label {
    display: inline;
  }
}

.project-card-inner {
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 1.25rem;
  background: var(--md-sys-color-surface);
  transition: transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease;
}

.project-card:hover .project-card-inner {
  transform: translateY(-5px);
  border-color: var(--md-sys-color-outline-variant);
  border-color: color-mix(in srgb, var(--md-sys-color-primary) 52%, var(--md-sys-color-outline-variant));
  box-shadow: 0 1.5rem 3rem -2rem rgb(0 0 0 / 35%);
  box-shadow: 0 1.5rem 3rem -2rem color-mix(in srgb, var(--md-sys-color-on-surface) 35%, transparent);
}

.project-card-image {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background: var(--md-sys-color-surface-container-high);
}

.project-card-featured-art {
  position: relative;
  display: grid;
  height: 100%;
  min-height: 12rem;
  overflow: hidden;
  place-items: center;
  background:
    radial-gradient(ellipse at 74% 35%, rgb(183 125 255 / 54%), transparent 29%),
    radial-gradient(ellipse at 20% 100%, rgb(84 55 193 / 75%), transparent 46%),
    linear-gradient(125deg, #17132d, #30205d 58%, #1a1637);
  color: #fff;
}

.project-card-art-label,
.project-card-art-domain {
  position: absolute;
  z-index: 1;
  font-size: 0.65rem;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.project-card-art-label {
  top: 1.5rem;
  left: 1.75rem;
  color: rgb(255 255 255 / 72%);
}

.project-card-art-domain {
  right: 1.75rem;
  bottom: 1.5rem;
  color: rgb(255 255 255 / 68%);
  letter-spacing: 0.04em;
}

.project-card-art-orbit {
  position: absolute;
  width: min(52vw, 22rem);
  aspect-ratio: 1;
  border: 1px solid rgb(255 255 255 / 19%);
  border-radius: 50%;
}

.project-card-art-orbit-one {
  transform: scaleX(0.48) rotate(38deg);
}

.project-card-art-orbit-two {
  transform: scaleX(0.48) rotate(-38deg);
}

.project-card-art-mark {
  display: grid;
  width: clamp(5rem, 11vw, 8rem);
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 38%);
  border-radius: 1.8rem;
  background: linear-gradient(145deg, rgb(255 255 255 / 21%), rgb(255 255 255 / 5%));
  box-shadow: 0 1.5rem 4rem rgb(0 0 0 / 24%), inset 0 1px rgb(255 255 255 / 28%);
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(2.5rem, 6vw, 4.5rem);
  font-weight: 700;
}

.project-card-image :deep(img) {
  transition: transform 400ms ease;
}

.project-card:hover .project-card-image :deep(img) {
  transform: scale(1.035);
}

.project-card-live {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.65rem;
  border: 1px solid rgb(255 255 255 / 28%);
  border-radius: 999px;
  background: rgb(20 30 27 / 78%);
  color: white;
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  backdrop-filter: blur(8px);
}

.project-card-live-dot {
  width: 0.4rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #79e4a4;
  box-shadow: 0 0 0 3px rgb(121 228 164 / 18%);
}

.project-card-upcoming {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.65rem;
  border: 1px solid rgb(255 255 255 / 28%);
  border-radius: 999px;
  background: rgb(41 28 10 / 78%);
  color: white;
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  backdrop-filter: blur(8px);
}

.project-card-upcoming-dot {
  width: 0.4rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #f5c66b;
  box-shadow: 0 0 0 3px rgb(245 198 107 / 18%);
}

.project-card-copy {
  display: flex;
  min-height: 7rem;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.15rem 1.25rem;
}

.project-card-kicker {
  margin-bottom: 0.3rem;
  color: var(--md-sys-color-primary);
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.project-card-title {
  color: var(--md-sys-color-on-surface);
  font-size: 1.15rem;
  font-weight: 750;
  letter-spacing: -0.035em;
  transition: color 180ms ease;
}

.project-card-domain {
  margin-top: 0.45rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.78rem;
}

.project-card:hover .project-card-title {
  color: var(--md-sys-color-primary);
}

.project-card-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.4rem;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 0.78rem;
}

.project-card-link span,
.project-card-arrow {
  color: var(--md-sys-color-primary);
}

.project-card-arrow {
  display: grid;
  width: 2.4rem;
  aspect-ratio: 1;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 50%;
  transition: color 180ms ease, background 180ms ease, transform 180ms ease;
}

.project-card:hover .project-card-arrow {
  transform: rotate(45deg);
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}

/*
 * Featured is the marquee, and it says so with space rather than with a word.
 *
 * The label used to read "Featured project" in 12px uppercase above the title while the card itself was
 * 284×272 — the same box as every other card. A caption that says "featured" on an identically-sized card
 * spends real estate to assert something the layout contradicts. So: the card takes the whole grid row, gets
 * a serif display title, an accent edge, a deeper shadow, and a slow sheen. Remove the label, and the only
 * thing that changed for a reader is that they can see it.
 */
.project-card-featured {
  grid-column: 1 / -1;
  position: relative;
  overflow: hidden;
  border: 1px solid rgb(0 0 0 / 38%);
  border: 1px solid color-mix(in srgb, var(--md-sys-color-primary) 38%, transparent);
  box-shadow: 0 22px 70px -28px rgb(0 0 0 / 55%);
  box-shadow: 0 22px 70px -28px color-mix(in srgb, var(--md-sys-color-primary) 55%, transparent);
}

/* One slow sweep, long enough to read as "this one breathes" and not as a loading state. Transform only,
   so it costs the compositor nothing. */
.project-card-featured::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    105deg,
    transparent 38%,
    color-mix(in srgb, var(--md-sys-color-primary) 10%, transparent) 50%,
    transparent 62%
  );
  transform: translateX(-130%);
  animation: featured-sheen 11s ease-in-out 3s infinite;
}

@keyframes featured-sheen {
  0%,
  68% {
    transform: translateX(-130%);
  }
  100% {
    transform: translateX(130%);
  }
}

.project-card-featured .project-card-inner {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(15rem, 0.65fr);
}

.project-card-featured .project-card-image {
  aspect-ratio: 16 / 8;
}

.project-card-featured .project-card-copy {
  min-height: auto;
  padding: clamp(1.25rem, 4vw, 3rem);
}

.project-card-featured .project-card-title {
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(1.75rem, 3vw, 2.7rem);
  line-height: 1.1;
}

@media (max-width: 640px) {
  .project-card-featured .project-card-inner {
    grid-template-columns: minmax(0, 1fr);
  }

  .project-card-featured .project-card-image {
    aspect-ratio: 16 / 9;
  }
}

@media (prefers-reduced-motion: reduce) {
  .project-card-inner,
  .project-card-image :deep(img),
  .project-card-arrow {
    transition: none;
  }

  .project-card-featured::after {
    animation: none;
  }
}
</style>
