import { randomUUID } from 'node:crypto'

// Consent endpoint. Two jobs: mint/retire the analytics cookie, and record the decision so the
// banner does not ask again.
//
// The cookie is HttpOnly and server-set on purpose: a token the page script cannot read is one an
// injected script cannot exfiltrate. The client sends no identifier at all — the browser attaches it.
const COOKIE = 'vg_vid'
const DECISION = 'vg_consent'
const YEAR = 60 * 60 * 24 * 365

export default defineEventHandler(async (event) => {
  const body = await readBody<{ analytics?: boolean }>(event).catch(() => ({}) as { analytics?: boolean })
  const analytics = body?.analytics === true
  const secure = process.env.NODE_ENV === 'production'

  if (analytics) {
    // Re-use an existing id if one is already present, so re-consenting does not reset the history.
    const existing = getCookie(event, COOKIE)
    const id = existing && /^[0-9a-f-]{36}$/.test(existing) ? existing : randomUUID()
    setCookie(event, COOKIE, id, { httpOnly: true, sameSite: 'lax', secure, maxAge: YEAR, path: '/' })
    setCookie(event, DECISION, 'analytics', { httpOnly: false, sameSite: 'lax', secure, maxAge: YEAR, path: '/' })
  } else {
    deleteCookie(event, COOKIE, { path: '/' })
    setCookie(event, DECISION, 'necessary', { httpOnly: false, sameSite: 'lax', secure, maxAge: YEAR, path: '/' })
  }

  setHeader(event, 'cache-control', 'no-store')
  return { analytics, decided: true }
})
