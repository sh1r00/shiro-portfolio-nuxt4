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

    <!-- Every public page needs somewhere for a toast to appear. OToast used to be mounted only in the admin
         layout, so "link copied", the contact-form result and the consent acknowledgement were all written into
         the store and rendered nowhere — a silent no-op that reads as a broken button.

         ClientOnly is load-bearing: useToastStore() at setup during prerender returns 500 under the Cloudflare
         preset (the same trap documented in app/useShare.ts). Toasts only exist after a click, so rendering them
         client-side costs nothing. -->
    <ClientOnly>
      <OToast />
    </ClientOnly>

    <!-- Consent sits outside <main> so it never interrupts the document flow a screen reader reads.
         ClientOnly is required, not cosmetic: the banner's visibility depends on a cookie the server
         cannot see during prerender, and rendering it in one place only is what stops Vue reporting a
         hydration mismatch. -->
    <ClientOnly>
      <OConsentBanner />
    </ClientOnly>
  </div>
</template>
