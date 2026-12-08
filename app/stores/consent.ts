import { defineStore } from 'pinia'

// Consent state. The decision itself lives in a first-party cookie so it survives navigation and is
// readable by the banner (unlike the identifier cookie, which is HttpOnly on purpose).
type Decision = 'analytics' | 'necessary' | null

const COOKIE = 'vg_consent'

function readDecision(): Decision {
  if (import.meta.server) return null
  const raw = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`))
  if (!raw) return null
  const value = decodeURIComponent(raw.split('=').slice(1).join('='))
  return value === 'analytics' || value === 'necessary' ? value : null
}

export const useConsentStore = defineStore('consent', () => {
  const decision = ref<Decision>(null)
  const bannerOpen = ref(false)
  const hydrated = ref(false)

  function hydrate() {
    if (import.meta.server || hydrated.value) return
    decision.value = readDecision()
    // Only open the banner when there is no decision yet — never nag someone who has answered.
    bannerOpen.value = decision.value === null
    hydrated.value = true
  }

  async function choose(analytics: boolean) {
    try {
      await $fetch('/api/analytics/consent', { method: 'POST', body: { analytics } })
    } catch {
      // A failed write must not leave the UI claiming a decision that was not stored.
      return
    }
    decision.value = analytics ? 'analytics' : 'necessary'
    bannerOpen.value = false
  }

  function reopen() {
    bannerOpen.value = true
  }

  return { decision, bannerOpen, hydrated, hydrate, choose, reopen }
})
