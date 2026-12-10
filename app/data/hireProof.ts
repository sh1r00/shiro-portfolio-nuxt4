// Proof for the recruiter page. Every number here was measured against the live site and appears in
// that project's case study — nothing reaches /hire that is not defensible on /work/<slug>.
export interface HireProof {
  slug: string
  name: string
  stack: string
  metric: string
  metricLabel: string
  blurb: string
}

export const hireProof: HireProof[] = [
  {
    slug: 'kphone-marketing',
    name: 'kPhone Marketing',
    stack: 'Nuxt 4 · Hapi.js · MongoDB · Stripe · OpenAI API',
    metric: '0.142s',
    metricLabel: 'median server response, 439ms to interactive',
    blurb: 'AI campaign generator with pay-per-run credits: research pipeline, credit metering, transactional email and error monitoring.',
  },
  {
    slug: 'dice-arena',
    name: 'Dice Arena',
    stack: 'Nuxt · Cloudflare Workers · Postgres · Better Auth',
    metric: '0.0035',
    metricLabel: 'layout shift, against a 0.1 failure line',
    blurb: 'Turn-based PvP game — matchmaking, character stats and authenticated sessions on edge compute talking to Postgres.',
  },
  {
    slug: 'skilled-trades',
    name: 'Skilled Trades Marketplace',
    stack: 'Nuxt/Vue · Vercel · server-rendered',
    metric: '0.113s',
    metricLabel: 'median time to first byte, 27-URL sitemap',
    blurb: 'Two-sided marketplace for trade services: server-rendered listings for search, filtered search and state on the client.',
  },
  {
    slug: 'yieldgrid-research',
    name: 'YieldGrid Research',
    stack: 'Nuxt · Cloudflare · live market data',
    metric: '302',
    metricLabel: 'pages declared in a sitemap that actually resolves',
    blurb: 'Betting-analysis platform with live prices, four calculators and closing-line-value tracking, behind a deny-by-default content policy.',
  },
]
