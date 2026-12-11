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
   * Performs the share and reports what happened. It never calls a toast: `OToast` is mounted only in the admin
   * layout, so on public pages a toast is written to the store and rendered nowhere — which is precisely how a
   * successful copy used to look like nothing at all. Callers render `MSharePanel` for every outcome except
   * `shared`.
   */
  async function share(title: string, url: string): Promise<ShareOutcome> {
    if (!url) return 'manual'

    if (wantsSheet()) {
      const settled = await Promise.race([
        navigator.share({ title, text: `${title} — shiro`, url }).then(
          () => 'shared' as const,
          () => 'shared' as const, // dismissed or refused — either way it settled
        ),
        new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 1500)),
      ])
      if (settled === 'shared') return 'shared'
    }

    return (await copy(url)) ? 'copied' : 'manual'
  }

  return { share, copy }
}
