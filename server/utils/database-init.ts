import bcrypt from 'bcryptjs'
import type { H3Event } from 'h3'
import { exec, get, run } from './db'
import { getAdminSecret } from './session'
import { getRequestEnvironmentValue, isCloudflareRuntime } from './runtime-env'

const SEED: { title: string; url: string; thumbnail: string; kind: 'live' | 'template' | 'upcoming' }[] = [
  { title: 'Shop Tulu', url: 'https://shop-tulu.pages.dev', thumbnail: '/img/shop-tulu.png', kind: 'live' },
  { title: 'kPhone Marketing', url: 'https://marketing-gen.pages.dev', thumbnail: '/img/kphone-marketing.png', kind: 'live' },
  { title: 'Credit Wiz', url: 'https://credit-wizard.pages.dev', thumbnail: '/img/credit-wizard.png', kind: 'live' },
  { title: 'Money Conversion SPA', url: 'https://trading-bot-dxt.pages.dev', thumbnail: '/img/trading-bot.png', kind: 'live' },
  { title: 'Mehari Global Solutions', url: 'https://meti-site.onrender.com', thumbnail: '/img/meti-site.png', kind: 'live' },
  { title: 'Skilled Trades Marketplace', url: 'https://skilled-trades-marketplace.vercel.app', thumbnail: '/img/skilled-trades.png', kind: 'live' },
  { title: 'Dice Arena', url: 'https://sh1r00-dice-arena.rasisg.workers.dev', thumbnail: '/img/dice-arena.png', kind: 'live' },
  { title: 'SH1R00 Portfolio', url: 'https://shiro-portfolio.rasisg.workers.dev', thumbnail: '/img/shiro-portfolio.svg', kind: 'live' },
  { title: 'Yack-Shack', url: 'https://yack-shack.pages.dev', thumbnail: '/img/yak-banner.svg', kind: 'upcoming' },
  { title: 'Savora Restaurant', url: 'https://restaurant-editable.netlify.app', thumbnail: '/img/restaurant-editable.png', kind: 'template' },
  { title: 'Terra & Flame', url: 'https://restaurant-horizontal.netlify.app', thumbnail: '/img/restaurant-horizontal.png', kind: 'template' },
  { title: 'Restaurant Vertical', url: 'https://restaurant-vertical.netlify.app', thumbnail: '/img/restaurant-vertical.png', kind: 'template' },
  { title: 'SH1R00 Construction', url: 'https://construct-site-sh1r00-239.netlify.app', thumbnail: '/img/construction-site.png', kind: 'template' },
  { title: 'Realty Creditors', url: 'https://realty-creditors.netlify.app', thumbnail: '/img/realty-creditors.png', kind: 'template' },
  { title: 'Sh1r00 Digital', url: 'https://landing-page-sh1r00-946.netlify.app', thumbnail: '/img/editable-landing-page.png', kind: 'template' },
  { title: 'Affiliate Page', url: 'https://affiliate-page-sh1r00-691.netlify.app', thumbnail: '/img/affiliate-page.png', kind: 'template' },
  { title: 'Medical Site', url: 'https://medical-site-sh1r00-972.netlify.app', thumbnail: '/img/medical-site.png', kind: 'template' },
  { title: 'Photography Site', url: 'https://photo-site-sh1r00-427.netlify.app', thumbnail: '/img/photography-site.png', kind: 'template' },
  { title: 'DevBlog', url: 'https://your-blog-sh1r00-623.netlify.app', thumbnail: '/img/your-blog.png', kind: 'template' },
  { title: 'Bael Template', url: 'https://bael-template-sh1r00-814.netlify.app', thumbnail: '/img/bael-template.png', kind: 'template' },
  { title: 'Urban Ride Bikes', url: 'https://bike-store-sh1r00-817.netlify.app', thumbnail: '/img/bike-store.png', kind: 'template' },
]

const CONTENT_SEED: { key: string; value: string }[] = [
  { key: 'about_bio', value: 'I build fast, accessible web experiences with Nuxt 4, Vue 3, and a sharp eye for design — from concept to deployment.' },
  { key: 'contact_email', value: 'joedoe98210@gmail.com' },
  { key: 'contact_phone', value: '' },
  { key: 'contact_location', value: '' },
]

let initialization: Promise<void> | undefined

async function initializeDatabase(event: H3Event): Promise<void> {
  const secret = getAdminSecret(event)
  const production = isCloudflareRuntime(event)
    || getRequestEnvironmentValue(event, 'NODE_ENV') === 'production'

  if (production && (secret.length < 32 || secret.startsWith('dev-only-'))) {
    throw new Error('NUXT_ADMIN_SECRET must be set to a random value (32+ chars) in production.')
  }

  await exec(event, `CREATE TABLE IF NOT EXISTS portfolio_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    thumbnail TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'template',
    sort_order INTEGER NOT NULL DEFAULT 0
  )`)

  await exec(event, `CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER
  )`)

  await exec(event, `CREATE TABLE IF NOT EXISTS contact_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`)

  // Analytics: one row per event. `visitor` is either a consented cookie id ("c:<uuid>") or a
  // daily-rotating hash ("h:<sha256>"), so the table never holds an IP and the two populations
  // can be counted separately.
  // Federated reports: one row per site per day. Sites push a daily summary; the portfolio stores it
  // under a name derived from the reporting origin, so adding a ninth project needs no code change
  // and no hand-typed label that can disagree with the sender.
  await exec(event, `
    CREATE TABLE IF NOT EXISTS analytics_site_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site_key TEXT NOT NULL,
      site_name TEXT NOT NULL,
      day TEXT NOT NULL,
      pageviews INTEGER NOT NULL DEFAULT 0,
      visitors INTEGER NOT NULL DEFAULT 0,
      paths TEXT NOT NULL DEFAULT '[]',
      referrers TEXT NOT NULL DEFAULT '[]',
      devices TEXT NOT NULL DEFAULT '[]',
      countries TEXT NOT NULL DEFAULT '[]',
      vitals TEXT NOT NULL DEFAULT '{}',
      received_at TEXT NOT NULL,
      -- 'report' = a nightly summary pushed by the site; 'beacon' = counted continuously from the browser.
      -- They differ in what they can know: a beacon never sees a returning device, so it cannot count visitors.
      mode TEXT NOT NULL DEFAULT 'report',
      UNIQUE (site_key, day)
    )
  `)
  // Raw per-path counters for beacon-driven sites. A sibling with no database of its own sends one request per
  // pageview; storing those in the JSON `paths` column would mean a read-modify-write race on every hit, so
  // each path gets its own row and the upsert does the adding.
  await exec(event, `CREATE TABLE IF NOT EXISTS analytics_site_paths (
    site_key TEXT NOT NULL,
    day TEXT NOT NULL,
    path TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (site_key, day, path)
  )`)
  await exec(event, `CREATE INDEX IF NOT EXISTS idx_site_paths_day ON analytics_site_paths (day)`)

  // Older databases predate the mode column; adding it is safe and idempotent.
  try {
    await exec(event, `ALTER TABLE analytics_site_reports ADD COLUMN mode TEXT NOT NULL DEFAULT 'report'`)
  } catch {
    // already present
  }

  await exec(event, `CREATE INDEX IF NOT EXISTS idx_site_reports_day ON analytics_site_reports (day)`)
  await exec(event, `CREATE INDEX IF NOT EXISTS idx_site_reports_site ON analytics_site_reports (site_name, day)`)

  await exec(event, `CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor TEXT NOT NULL,
    consented INTEGER NOT NULL DEFAULT 0,
    kind TEXT NOT NULL DEFAULT 'pageview',
    path TEXT NOT NULL,
    referrer_host TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    device TEXT NOT NULL DEFAULT '',
    browser TEXT NOT NULL DEFAULT '',
    os TEXT NOT NULL DEFAULT '',
    lang TEXT NOT NULL DEFAULT '',
    viewport TEXT NOT NULL DEFAULT '',
    metric TEXT NOT NULL DEFAULT '',
    value REAL,
    created_at INTEGER NOT NULL
  )`)

  await exec(event, 'CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events (created_at)')
  await exec(event, 'CREATE INDEX IF NOT EXISTS idx_analytics_visitor ON analytics_events (visitor, created_at)')
  await exec(event, 'CREATE INDEX IF NOT EXISTS idx_analytics_path ON analytics_events (path, created_at)')

  await exec(event, `CREATE TABLE IF NOT EXISTS site_content (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  )`)

  const count = (await get<{ n: number }>(event, 'SELECT COUNT(*) AS n FROM portfolio_items'))?.n ?? 0
  if (count === 0) {
    for (const [index, item] of SEED.entries()) {
      await run(
        event,
        'INSERT INTO portfolio_items (title, url, thumbnail, kind, sort_order) VALUES (?, ?, ?, ?, ?)',
        [item.title, item.url, item.thumbnail, item.kind, index],
      )
    }
  }

  const adminCount = (await get<{ n: number }>(event, 'SELECT COUNT(*) AS n FROM admin_users'))?.n ?? 0
  if (adminCount === 0) {
    const username = getRequestEnvironmentValue(event, 'NUXT_ADMIN_USERNAME')
    const password = getRequestEnvironmentValue(event, 'NUXT_ADMIN_PASSWORD')
    if (username && password) {
      const hash = bcrypt.hashSync(password, 12)
      await run(event, 'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)', [username, hash])
    }
  }

  const contentCount = (await get<{ n: number }>(event, 'SELECT COUNT(*) AS n FROM site_content'))?.n ?? 0
  if (contentCount === 0) {
    for (const content of CONTENT_SEED) {
      await run(event, 'INSERT INTO site_content (key, value) VALUES (?, ?)', [content.key, content.value])
    }
  }
}

export function ensureDatabaseInitialized(event: H3Event): Promise<void> {
  if (!initialization) {
    initialization = initializeDatabase(event).catch((error: unknown) => {
      initialization = undefined
      throw error
    })
  }

  return initialization
}
