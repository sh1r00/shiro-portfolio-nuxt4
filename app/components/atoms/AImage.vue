<script setup lang="ts">
// Atom: responsive image.
//
// Mobile-first by construction: the smallest width is what a phone picks, and the browser is told the
// rendered width with `sizes` so it can choose. Before this, every card fetched a 1280x800 PNG — one of them
// 1,282 KB painted into 284 pixels.
//
// WebP comes from `<source>`; the PNG stays as the `src` fallback for anything that cannot decode WebP
// (Safari < 14). A browser that supports WebP never touches the PNG.
import variants from '~/data/image-variants.json'

const props = withDefaults(
  defineProps<{
    src: string
    alt?: string
    aspectRatio?: string
    rounded?: boolean
    cover?: boolean
    /** how wide the image renders at each breakpoint — the browser picks its file from this */
    sizes?: string
    /** above-the-fold images only: eager + high priority, everything else stays lazy */
    priority?: boolean
  }>(),
  {
    alt: '',
    aspectRatio: '16/9',
    rounded: true,
    cover: true,
    sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px',
    priority: false,
  },
)

const set = computed(
  () => (variants as Record<string, { w: number; src: string }[]>)[props.src] ?? [],
)
const srcset = computed(() => set.value.map((v) => `${v.src} ${v.w}w`).join(', '))
</script>

<template>
  <div :class="['overflow-hidden', rounded ? 'rounded-2xl' : '']" :style="{ aspectRatio }">
    <picture>
      <source v-if="srcset" type="image/webp" :srcset="srcset" :sizes="sizes" />
      <img
        :src="src"
        :alt="alt"
        :sizes="sizes"
        :loading="priority ? 'eager' : 'lazy'"
        :fetchpriority="priority ? 'high' : 'auto'"
        decoding="async"
        width="1280"
        height="800"
        :class="['w-full h-full', cover ? 'object-cover' : 'object-contain']"
      />
    </picture>
  </div>
</template>
