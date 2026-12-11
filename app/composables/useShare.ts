// One share behaviour for every card.
//
// This is the ONLY implementation. It previously existed twice — here and inline in MProjectCard — and fixing
// one left the other broken, which is exactly how "share still doesn't work" survived a fix: the homepage was
// repaired while /agent-skills kept the original defect.
//
// The defect, for the record: `navigator.share()` returns a promise that never settles on several desktop Chrome
// builds. Awaiting it forever means no toast, no panel, no console error — the click simply disappears. So the
// sheet is (a) only offered to devices that are genuinely pointer-driven, and (b) raced against a timer.
//
// `manual` is the outcome that guarantees the caller can render something: a share control must never be able to
// do nothing at all.
export type ShareOutcome = 'shared' | 'copied' | 'manual'

export function useShare() {
  const { t } = useI18n()

  /**
   * A phone has a share sheet; a touchscreen laptop has a share sheet *name* but a trackpad in its hand.
   * Requiring `(hover: none)` as well as `(pointer: coarse)` keeps desktop visitors on the copyable-link path.
   */
  const wantsSheet = () =>
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.matchMedia('(hover: none)').matches

  /** Clipboard only exists in a secure context; on http:// it is undefined and the old code threw. */
  async function copy(url: string): Promise<boolean> {
    try {
      if (!window.isSecureContext || !navigator.clipboard) return false
      await navigator.clipboard.writeText(url)
      return true
    } catch {
      return false
    }
  }

  /**
   * @param onManual renders a fallback (a panel with the URL) when neither the sheet nor the clipboard works.
   *                 Without it the caller still gets a toast, so the interaction is never silent.
   */
  async function share(title: string, url: string, onManual?: () => void): Promise<ShareOutcome> {
    if (!url) {
      // Nothing to share is a data problem, not a UI one — say so rather than swallowing the click.
      useToastStore().error(t('works.share_failed'))
      return 'manual'
    }

    if (wantsSheet()) {
      const settled = await Promise.race([
        navigator.share({ title, text: `${title} — shiro`, url }).then(
          () => 'shared' as const,
          () => 'shared' as const, // dismissed or refused — either way it settled
        ),
        new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 1500)),
      ])
      if (settled === 'shared') return 'shared'
      // else: the sheet never settled — fall through instead of hanging
    }

    if (await copy(url)) {
      useToastStore().success(t('works.link_copied'))
      return 'copied'
    }

    if (onManual) {
      onManual()
      return 'manual'
    }

    useToastStore().error(t('works.share_failed'))
    return 'manual'
  }

  return { share, copy }
}
