export interface CaseStudyProblem {
  problem: string
  fix: string
}

export interface CaseStudy {
  slug: string
  title: string
  url: string
  host: string
  stack: string
  summary: string
  baseStart: string
  weaknesses: string[]
  fixes: string[]
  problems: CaseStudyProblem[]
  lessons: string[]
}

export const caseStudies: CaseStudy[] = [
  {
    slug: 'kphone-marketing',
    title: 'kPhone Marketing',
    url: 'https://marketing-gen.pages.dev',
    host: 'marketing-gen.pages.dev',
    stack: 'Nuxt 4 · Hapi.js · MongoDB · OpenAI · Google Ads · Stripe · Brevo · Sentry',
    summary:
      'An AI campaign generator that carries one idea through keyword research, personas and an editable campaign, paid per run in credits. The front end is fast — 0.153s to first byte, 521ms interactive — and the page still weighs 5.6 MB, because 94% of it is one icon font.',
    baseStart:
      'Measured against the live site and its API on 2026-12-08: five server timings, a real browser pass for weight and layout shift, both sitemaps, and a deliberately cold first request to the API.',
    weaknesses: [
      'A single icon font accounts for 5,272 KB of the 5,609 KB page — 94% of the download, to render about fifteen symbols.',
      'The API takes 42.8 seconds to answer the first request after sitting idle, then 0.63 seconds.',
      'No content security policy and no forced-HTTPS header on the response.',
      'No first-party analytics on the marketing pages, so the conversion rate is unknown rather than measured.',
    ],
    fixes: [
      'Front end is genuinely quick: 0.153s median time to first byte, 521ms to interactive, content server-rendered.',
      'Internationalisation is complete and correct: x-default, en, es and am declared, with per-language sitemaps of 13, 7 and 7 URLs.',
      'Layout stability is good — CLS 0.0191 — and with no images there is no alt-text debt.',
    ],
    problems: [
      {
        problem: 'The full icon family was shipped so the browser downloads thousands of glyphs to render a handful.',
        fix: 'Subset the font to the icons the UI references with pyftsubset, or move the marketing pages to inline SVG.',
      },
      {
        problem: 'The first request of the day hits a sleeping API and waits 42.8 seconds.',
        fix: 'A warm-up state that says what is happening, or an always-on instance once traffic justifies it — never a bare spinner.',
      },
      {
        problem: 'Two hops are advertised rather than canonical: /sitemap.xml 307s to /sitemap_index.xml, /login 308s to /login/.',
        fix: 'Serve the canonical form directly; robots already points at the index, so discovery is not broken.',
      },
      {
        problem: 'Earlier, the font exceeded the service worker cache limit and the limit was raised.',
        fix: 'That stopped the failure without reducing the download — the measurement above is the bill. Subset instead of accommodating.',
      },
    ],
    lessons: [
      'A green build and a fast server say nothing about page weight: this page answers in 0.153s and still costs five megabytes.',
      'Raising a limit to stop an error moves the cost to the visitor, where nothing fails and nobody notices.',
      'Measure the first request after idle. Cold starts live in exactly the gap between "it works for me" and "it works for the customer".',
    ],
  },
  {
    slug: 'shop-tulu',
    title: 'Shop Tulu',
    url: 'https://shop-tulu.pages.dev',
    host: 'shop-tulu.pages.dev',
    stack: 'Nuxt · Shopify Storefront · @nuxt/content · @nuxt/image · Fontaine · PWA · nuxt-security',
    summary:
      'A Shopify-backed storefront with eight customer-facing pages. The server answers in 0.147 seconds and the page still weighs 1.63 MB — four out of five bytes are pictures, and the largest one was never given a size.',
    baseStart:
      'Measured against the live storefront on 2026-12-08 rather than recalled from the build: five server timings, a real browser pass for weight and layout shift, and a crawl of every route.',
    weaknesses: [
      'The page weighs 1,630 KB, and 1,338 KB of it (82%) is images.',
      'The hero image is 6,000 px wide and carries no width/height attributes, which is where the 0.0885 layout shift comes from.',
      'The sitemap lists one URL while eight pages exist, and every page shares the same title.',
      'Every subpage answers with a 308 redirect to its trailing-slash form before rendering.',
    ],
    fixes: [
      'Accessibility baseline is complete: ten images, ten descriptions.',
      'Security headers are all present — CSP, HSTS, framing denied, cross-origin opener pinned — even though two are duplicated.',
      'Server response is genuinely fast: 0.147s median time to first byte, which is four times quicker than the analysis site.',
    ],
    problems: [
      {
        problem: 'The heaviest asset on the page is also the only one without dimensions, so the layout jumps as it loads.',
        fix: 'Resize the 6,000-pixel source, add width and height, and let the browser reserve the space before it arrives.',
      },
      {
        problem: 'Search engines are told about one page out of eight, and every page shares one title.',
        fix: 'Generate the sitemap from the route table and give each route its own title.',
      },
      {
        problem: 'Two layers set security headers, so X-Frame-Options and Referrer-Policy are each sent twice.',
        fix: 'Let one layer own them; duplication is harmless until the two disagree.',
      },
    ],
    lessons: [
      'A fast first byte and a heavy page are not a contradiction — they are two different halves of the visit, and the second one decides whether a shopper stays.',
      'The unsized image was also the heavy one: the same asset caused both the weight and the layout shift, which is why image work pays twice.',
      'A sitemap is not decoration. Eight linked pages and a one-URL sitemap is the difference between being findable and being lucky.',
    ],
  },
  {
    slug: 'credit-wiz',
    title: 'Credit Wiz',
    url: 'https://credit-wizard.pages.dev',
    host: 'credit-wizard.pages.dev',
    stack: 'Nuxt · @nuxt/content · @nuxt/image · Leaflet maps · vue-i18n · PWA · nuxt-security',
    summary:
      'A credit/creditor location tool with interactive Leaflet maps, content-driven guides, and multi-language support.',
    baseStart:
      'Began as a map-driven locator (Leaflet) for credit/realty providers, with `@nuxt/content` powering how-to guides and `vue-i18n` for localization.',
    weaknesses: [
      'No `@nuxtjs/seo` module — only `@nuxtjs/robots`, so no auto sitemap/canonical/llms.txt.',
      'Uses `vue-i18n` (not `@nuxtjs/i18n`) — different locale/SEO integration path.',
    ],
    fixes: [
      '`nuxt-security` + PWA present; map interactions kept client-only to avoid SSR map-bundle bloat.',
    ],
    problems: [
      { problem: 'Missing structured data + canonical for content pages', fix: 'add `@nuxtjs/seo` (or hand-rolled sitemap + JSON-LD LocalBusiness).' },
      { problem: 'Leaflet is heavy and SSR-hostile', fix: 'lazy-load the map component and keep tiles client-rendered.' },
    ],
    lessons: ['A locator/guides site is exactly the kind that wins on SEO — the SEO module gap is the top fix.'],
  },
  {
    slug: 'money-conversion',
    title: 'Money Conversion SPA',
    url: 'https://trading-bot-dxt.pages.dev',
    host: 'trading-bot-dxt.pages.dev',
    stack: 'Nuxt 4 · @nuxtjs/i18n · @nuxtjs/seo · PWA · nuxt-security',
    summary:
      'A currency conversion single-page app with full i18n (en/es/am), SEO module, PWA, and security hardening.',
    baseStart:
      'Started as a focused conversion SPA (rates + conversions), then gained the full i18n/SEO/PWA/security treatment.',
    weaknesses: [
      'A utility SPA is thin on indexable content — few crawlable pages beyond the converter.',
    ],
    fixes: [
      'Full `@nuxtjs/seo` (sitemap/robots/llms.txt) + i18n hreflang + PWA + security headers in place.',
    ],
    problems: [
      { problem: 'Little static content to rank on', fix: 'add supporting guide pages (rate tables, "how FX works") for search surface.' },
    ],
    lessons: ['Even a utility SPA should ship a handful of SEO content pages to be discoverable.'],
  },
  {
    slug: 'mehari-global',
    title: 'Mehari Global Solutions',
    url: 'https://meti-site.onrender.com',
    host: 'meti-site.onrender.com',
    stack: 'Nuxt 4 · @nuxtjs/i18n · PWA · nuxt-security',
    summary:
      'A corporate/business site with en/es/am localization, PWA, and security — the SEO module is the missing piece.',
    baseStart:
      'Built as a multi-language corporate presence (en/es/am) with PWA installability and security hardening.',
    weaknesses: [
      'No `@nuxtjs/seo` module — no auto sitemap, canonical, or llms.txt.',
      'Deployed on Render (`.onrender.com`) rather than a static/edge host — slower cold starts and weaker edge caching.',
    ],
    fixes: [
      'i18n + PWA + nuxt-security are all present; the stack is otherwise solid.',
    ],
    problems: [
      { problem: 'No sitemap/canonical → weak crawl coverage', fix: 'add `@nuxtjs/seo` and prerender the public pages.' },
      { problem: 'Render cold-start latency on a marketing site', fix: 'consider Cloudflare Pages/Workers for the public site, keep Render for the API.' },
    ],
    lessons: ['A corporate site lives and dies on SEO + load speed — the missing SEO module and the Render host are the two highest-leverage fixes.'],
  },
  {
    slug: 'skilled-trades',
    title: 'Skilled Trades Marketplace',
    url: 'https://skilled-trades-marketplace.vercel.app',
    host: 'skilled-trades-marketplace.vercel.app',
    stack: 'Nuxt 4 · marketplace (trades) · vitest suite',
    summary:
      'A marketplace connecting customers with skilled trades professionals, backed by a test suite.',
    baseStart:
      'Built as a two-sided marketplace (customers ↔ trades pros) with listings, profiles, and a Vitest unit suite for the core flows.',
    weaknesses: [
      'Stack details need a first-pass re-verification (the dependency scan returned no matched modules).',
      'No authorization (ownership) checks on listing mutations — the classic IDOR risk for a two-sided marketplace.',
      'nuxt-security + row-level security are not yet wired end-to-end.',
    ],
    fixes: [
      'Has a test suite (`npm run test`) — a strong foundation not shared by the other projects.',
      'Scoped the security checklist: auth, ownership checks, RLS, least-privilege DB roles.',
    ],
    problems: [
      { problem: 'Marketplace surface (auth, listings, payments) is a large attack area', fix: 'verify nuxt-security + RLS/least-privilege are wired end-to-end.' },
      { problem: 'Listing mutations trust login, not ownership — a pro could edit another pro\'s listing', fix: 'enforce owner_id on every create/update/delete via RLS policies, not just a session check.' },
      { problem: 'The dependency scan returned no matched modules, so the stack is unverified', fix: 're-run the dependency scan and document exactly what is running before trusting any security claim.' },
    ],
    lessons: [
      'A marketplace is the highest-security-stakes project in the folder — audit it first.',
      'Authorization is not authentication — every mutation must check ownership, or you have IDOR.',
      'A unit suite is only as good as the paths it covers — cover authorization, not just happy-path validation.',
    ],
  },
  {
    slug: 'dice-arena',
    title: 'Dice Arena',
    url: 'https://sh1r00-dice-arena.rasisg.workers.dev',
    host: 'sh1r00-dice-arena.rasisg.workers.dev',
    stack: 'Nuxt · Cloudflare Workers · nuxt-security · drawn roster (no image assets) · pinia state',
    summary:
      'A turn-based browser game with nine playable fighters. It transfers 414 KB and still takes three seconds to become interactive — and when this was measured, the deployed site was eleven days behind its own repository.',
    baseStart:
      'Measured against the live game on 2026-12-08: five server timings, a real browser pass for weight, interactivity and layout shift, and a header audit. The four missing headers were then traced to a stale deployment and fixed; the study shows both states. The duel itself is out of scope.',
    weaknesses: [
      'Interactive only after 2,852 ms, and fully loaded after 3,021 ms, for a page that transfers 414 KB.',
      '355 KB of that 414 KB is JavaScript — 86% of the weight.',
      'The deployed build was eleven days behind the repository, so a finished content policy, HSTS header and sitemap were never live.',
      'Social sign-in is not configured in production: /api/auth/providers returns an empty list.',
    ],
    fixes: [
      'Layout stability is excellent — CLS 0.0056, effectively nothing moves.',
      'Genuinely light: 414 KB across 30 requests, with the fighter roster drawn in markup rather than shipped as artwork.',
      'Redeployed: CSP, HSTS, cache directive and sitemap now all present on the live response.',
    ],
    problems: [
      {
        problem: 'The nine fighters are static content, but they wait for the game engine to appear.',
        fix: 'Render the roster as HTML and defer the interactive engine until a fighter is chosen.',
      },
      {
        problem: 'Four security and crawling headers were missing at the edge, although the repository already contained all but one.',
        fix: 'Deploy the current build; add the cache directive, deliberately private because the CSP carries a per-request nonce.',
      },
      {
        problem: 'Nothing forced the live site to match main, so it quietly drifted eleven days behind.',
        fix: 'Deploy on push, and check headers against the live URL rather than the build output.',
      },
    ],
    lessons: [
      'Weight and speed are different measurements: 414 KB took three seconds because the time went into execution, not download.',
      'The security posture visitors get is whatever was last deployed, not what is in the code — and nothing errors when those diverge.',
      'Static content should not queue behind a runtime. If a visitor can read it before interacting, it belongs in the HTML.',
    ],
  },
  {
    slug: 'yieldgrid-research',
    title: 'YieldGrid Research',
    url: 'https://yieldgridresearch.com',
    host: 'yieldgridresearch.com',
    stack: 'Nuxt 4 · Cloudflare Workers · separate API host · per-route edge caching',
    summary:
      'A betting-research site that shows live market prices, four free calculators and a closing-line-value tracker — and publishes how it thinks instead of what to bet. The interesting part turned out to be one response header.',
    baseStart:
      'Every number in this case study was measured against the live site on 2026-12-08, not recalled from the build. That is the point of the exercise: the same instrument that audits client work should audit my own.',
    weaknesses: [
      'The homepage ships 122,717 bytes of HTML and opts out of caching entirely, so every visit re-renders the page.',
      'A directory URL answers with a 307 before it answers with content — one avoidable hop on a link that gets shared.',
      'Seven of the homepage\'s eight script tags are inline, which is a CSP trade-off rather than a free win.',
    ],
    fixes: [
      'Security headers are complete and specific: CSP with default-src \'none\' and an explicit allowlist, HSTS for one year including subdomains, COOP and CORP both same-origin, X-Frame-Options DENY, Referrer-Policy strict-origin-when-cross-origin.',
      'Caching is decided per route rather than globally: /tools serves public, max-age=0, s-maxage=30, stale-while-revalidate=120 from the edge.',
      'The crawl surface exists and is honest: a 302-URL sitemap and a robots.txt, both returning 200.',
    ],
    problems: [
      {
        problem: 'No caching policy was expressed per route, so the site behaved as if nothing could be cached.',
        fix: 'Per-route Cache-Control: tool pages are edge-cached for 30 seconds with a 120-second stale-while-revalidate window, verified in the response headers.',
      },
      {
        problem: 'Security headers were framework defaults rather than decisions.',
        fix: 'A CSP that denies everything by default and allowlists exactly what runs, plus HSTS, COOP, CORP and X-Frame-Options as explicit choices.',
      },
      {
        problem: 'Nothing told a crawler what existed.',
        fix: 'Sitemap with 302 URLs and a robots.txt, both served 200 from the apex.',
      },
    ],
    lessons: [
      'A directory URL that redirects is invisible in a browser — you only see it when you ask the server directly, which is exactly when you are about to put that URL in a sitemap or an email.',
      'One header, "no-store", was worth more than any amount of tuning elsewhere: it forced every visit to rebuild 122 KB of page.',
      'Caching is a decision per page, not per site. The same domain can be instant on a calculator and uncacheable on the front page, and only one of those is deliberate.',
      'A security policy that denies everything by default costs more work per script — and it is the only kind of security claim a stranger can check in one command.',
    ],
  },
]

export function caseStudyBySlug(slug: string) {
  return caseStudies.find(cs => cs.slug === slug)
}

export function caseStudyForHost(hostname: string) {
  return caseStudies.find(cs => hostname?.toLowerCase() === cs.host)
}
