// Toast host, mounted once, for the whole app.
//
// Why a plugin and not a component in the layout: the CSP on prerendered pages is a list of hashes, one per inline
// <script>, and the eight /work/* pages sit at 1998 of Cloudflare's 2000-character limit for a _headers line.
// Putting a component in the layout costs ~148 characters there (measured — 1998 → 2146, deploy rejected), so the
// host could only ever exist on pages short enough to afford it. That is how the contact form ended up raising
// toasts nobody could see.
//
// A plugin adds no inline script: it is bundled into the already-hashed entry chunk, so it costs the CSP nothing
// and works on every route. It renders the existing MToast component through Vue's standalone `render`, so there
// is still exactly one piece of toast markup in the codebase.
//
// The DOM is created after mount and outside the hydration tree, so it cannot cause a hydration mismatch — which
// is the other reason this could not simply be a component in the layout.
import { h, render, watch } from 'vue'
import MToast from '~/components/molecules/MToast.vue'
import type { Toast } from '~/stores/toast'

export default defineNuxtPlugin(() => {
  const store = useToastStore()

  let container: HTMLElement | null = null
  const nodes = new Map<number, HTMLElement>()

  /**
   * One live region for the whole app. `role="status"` announces politely; it is not a dialog, because a toast must
   * never steal focus from what the visitor is doing.
   */
  function ensureContainer(): HTMLElement {
    if (container?.isConnected) return container
    container = document.createElement('div')
    container.className = 'toast-host'
    container.setAttribute('role', 'status')
    container.setAttribute('aria-live', 'polite')
    container.setAttribute('data-toast-host', '')
    document.body.appendChild(container)
    return container
  }

  function sync(toasts: Toast[]) {
    const root = ensureContainer()

    // drop the ones the store has already removed
    for (const [id, node] of nodes) {
      if (!toasts.some((t) => t.id === id)) {
        render(null, node)
        node.remove()
        nodes.delete(id)
      }
    }

    // render or update the rest, keeping the store's order
    toasts.forEach((toast, index) => {
      let node = nodes.get(toast.id)
      if (!node) {
        node = document.createElement('div')
        nodes.set(toast.id, node)
        root.appendChild(node)
      }
      render(h(MToast, { toast, onDismiss: () => store.remove(toast.id) }), node)
      const current = root.children[index]
      if (current !== node) root.insertBefore(node, current ?? null)
    })
  }

  watch(() => store.toasts, (value) => sync([...value]), { deep: true, immediate: true })
})
