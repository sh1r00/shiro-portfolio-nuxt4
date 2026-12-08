import { createHash } from 'node:crypto'
import { run } from '../../utils/db'
import { getAdminSecret } from '../../utils/session'
import { sanitizePath, referrerHost, uaShape } from '../../utils/analytics-rules'

// Collector. Deliberately narrow:
//   - the path must be a same-site path, so the table cannot be filled with arbitrary URLs
//   - the referrer is reduced to its HOST, so no query strings leak in
//   - the IP is never stored; without consent it is hashed with a secret and the UTC day, which
//     makes it useless tomorrow and useless across sites today
const OK_KINDS = new Set(['pageview', 'vital'])


export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event).catch(() => null)
  if (!body) throw createError({ statusCode: 400, statusMessage: 'Body required' })

  const kind = typeof body.kind === 'string' && OK_KINDS.has(body.kind) ? body.kind : 'pageview'
  const path = sanitizePath(body.path)
  if (!path) throw createError({ statusCode: 400, statusMessage: 'Invalid path' })

  const refHost = referrerHost(body.referrer)

  const consented = Boolean(getCookie(event, 'vg_vid'))
  const ua = String(getHeader(event, 'user-agent') || '')
  const ip = getRequestIP(event, { xForwardedFor: true }) || ''
  const day = new Date().toISOString().slice(0, 10)

  // Without consent: a hash that changes every UTC day, so today's visitor is unlinkable tomorrow.
  const hashed = `h:${createHash('sha256').update(`${ip}|${ua}|${day}|${getAdminSecret(event)}`).digest('hex').slice(0, 32)}`
  const cookieId = getCookie(event, 'vg_vid')
  const visitor = consented && cookieId ? `c:${cookieId}` : hashed

  const shape = uaShape(ua)
  const metric = kind === 'vital' && typeof body.metric === 'string' ? body.metric.slice(0, 12) : ''
  const value = typeof body.value === 'number' && Number.isFinite(body.value) ? body.value : null

  await run(
    event,
    `INSERT INTO analytics_events
      (visitor, consented, kind, path, referrer_host, country, device, browser, os, lang, viewport, metric, value, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      visitor,
      consented ? 1 : 0,
      kind,
      path,
      refHost,
      String(getHeader(event, 'cf-ipcountry') || '').slice(0, 4),
      shape.device,
      shape.browser,
      shape.os,
      typeof body.lang === 'string' ? body.lang.slice(0, 12) : '',
      typeof body.viewport === 'string' ? body.viewport.slice(0, 16) : '',
      metric,
      value,
      Date.now(),
    ],
  )

  setHeader(event, 'cache-control', 'no-store')
  return { ok: true }
})
