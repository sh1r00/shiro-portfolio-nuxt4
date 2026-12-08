// One share behaviour for every card.
//
// The share sheet belongs on touch devices. On desktop `navigator.share` exists in some builds but
// never settles (there is nothing to show), which silently swallows the click — a copyable link is
// what a desktop visitor actually wants.
export function useShare() {
  const toast = useToastStore()
  const { t } = useI18n()

  const wantsSheet = () =>
    typeof window !== 'undefined'
    && typeof navigator !== 'undefined'
    && typeof navigator.share === 'function'
    && window.matchMedia('(pointer: coarse)').matches

  async function share(title: string, url: string) {
    if (!url) return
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
