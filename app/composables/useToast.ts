/**
 * Toast access that survives prerendering.
 *
 * `const toast = useToastStore()` at setup asserts that a Pinia instance is active. During a
 * prerender under the `cloudflare_module` preset there is none, so `useStore` throws
 * `TypeError: Cannot read properties of undefined (reading '_s')` and the whole route fails as
 * "[500] Server Error" — with no route name and no message, which is why the same defect has now
 * been fixed one call site at a time: `useShare()` on 2026-12-08, then `useWorks()` and
 * `OContactSection` on 2026-12-12 when `/` became a prerendered route for the first time.
 *
 * So the access itself is lazy from here on. Calling this composable touches nothing; the store is
 * resolved when a toast is actually shown, which only ever happens from a browser interaction.
 * Components keep the same call shape (`toast.error('…')`), so adopting it is a one-line change.
 *
 * Rule this encodes: **in this repo, no component may touch a Pinia store at setup time.** A store
 * that is genuinely needed during render belongs in a computed or behind `import.meta.client`.
 */
export function useToast() {
  return {
    success: (message: string, duration?: number) => useToastStore().success(message, duration),
    error: (message: string, duration?: number) => useToastStore().error(message, duration),
    warning: (message: string, duration?: number) => useToastStore().warning(message, duration),
    info: (message: string, duration?: number) => useToastStore().info(message, duration),
    remove: (id: number) => useToastStore().remove(id),
  }
}
