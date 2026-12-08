<script setup lang="ts">
const darkMode = useDarkModeStore()

// Apply persisted dark mode on mount (toggle() already applies the class on change)
onMounted(() => {
  darkMode.initialize()
})
</script>

<template>
  <div>
    <!-- Skip to content — accessibility -->
    <a href="#main-content" class="skip-to-content">
      Skip to content
    </a>

    <ONavbar />

    <main id="main-content">
      <slot />
    </main>

    <OFooter />

    <!-- Consent sits outside <main> so it never interrupts the document flow a screen reader reads.
         ClientOnly is required, not cosmetic: the banner's visibility depends on a cookie the server
         cannot see during prerender, and rendering it in one place only is what stops Vue reporting a
         hydration mismatch. -->
    <ClientOnly>
      <OConsentBanner />
    </ClientOnly>
  </div>
</template>
