// One share behaviour for every card.
//
// The share sheet belongs on touch devices. On desktop `navigator.share` exists in some builds but
// never settles (there is nothing to show), which silently swallows the click — a copyable link is
// what a desktop visitor actually wants.
export function useShare() {
  // The store is resolved inside share(), not at setup. Instantiating a Pinia store during SSR is normally
  // harmless — but this composable is the only one reached by a *prerendered* page that touches a store, and
  // under the Cloudflare preset that made /agent-skills return 500 while every other route built fine. The
  // store is only ever needed on click, which never happens during rendering, so nothing is lost.
  const { t } = useI18n()

  const wantsSheet = () =>
    typeof window !== 'undefined'
    && typeof navigator !== 'undefined'
    && typeof navigator.share === 'function'
    && window.matchMedia('(pointer: coarse)').matches

  async function share(title: string, url: string) {
    if (!url) return
    const toast = useToastStore() // client-only path
    if (wantsSheet()) {
      try {
        await navigator.share({ title, text: `${title} — shiro`, url })
        return
      } catch {
        // cancelled, or the sheet failed — fall through to copying
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t('works.link_copied'))
    } catch {
      toast.error(t('works.share_failed'))
    }
  }

  return { share }
}
