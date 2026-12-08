<script setup lang="ts">
// Molecule: a curated grid with the rest behind "View more".
//
// Two slots rather than one: `featured` gets the lead cards (which are allowed to be bigger) and
// `item` gets the rest. That is what makes the 1 / 3 / 5 thresholds and the size hierarchy possible
// without three near-identical components.
const props = withDefaults(defineProps<{
  items: any[]
  featuredCount: number
  size?: 'lg' | 'md' | 'sm'
  /** key field — database rows have `id`, the pack catalogue has `slug` */
  keyField?: string
}>(), { size: 'md', keyField: 'id' })

const { t } = useI18n()

const expanded = ref(false)

const featured = computed(() => props.items.slice(0, props.featuredCount))
const rest = computed(() => props.items.slice(props.featuredCount))
const keyOf = (item: any) => item[props.keyField ?? 'id'] ?? item.slug
</script>

<template>
  <div class="expandable" :class="`tier-${size}`">
    <div class="expandable-grid">
      <slot v-for="item in featured" :key="keyOf(item)" name="featured" :item="item" />
      <template v-if="expanded">
        <slot v-for="item in rest" :key="keyOf(item)" name="item" :item="item" />
      </template>
    </div>

    <button
      v-if="rest.length"
      type="button"
      class="expandable-toggle"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? t('common.showLess') : t('common.viewMore') }}
      <span aria-hidden="true">{{ expanded ? '↑' : '↓' }}</span>
      <span class="expandable-count">{{ expanded ? items.length : featured.length }}/{{ items.length }}</span>
    </button>
  </div>
</template>

<style scoped>
.expandable-grid {
  display: grid;
  gap: 1rem;
}

/* The three tiers. The hierarchy is the point: showcase cards read as the marquee, templates as a
   shelf. Measured in the audit script — do not collapse these into one size. */
.tier-lg .expandable-grid { grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr)); }
.tier-md .expandable-grid { grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); }
.tier-sm .expandable-grid { grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); }

.expandable-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  margin-top: 1.5rem;
  padding: 0.6rem 1.3rem;
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-primary);
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.expandable-toggle:hover {
  background: var(--md-sys-color-primary-container);
  border-color: var(--md-sys-color-primary);
}

.expandable-toggle:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.expandable-count {
  color: var(--md-sys-color-on-surface-variant);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
