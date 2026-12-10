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
      'An AI campaign generator that carries one idea through keyword research, personas and an editable campaign, paid per run in credits. The front end is fast — 0.142s to first byte, 439ms interactive — and the page still weighs 5.6 MB, because 94% of it is one icon font.',
    baseStart:
      'Measured against the live site on 2026-12-10: five server timings and a real browser pass for weight and layout shift. The API cold-start figures are from the 8 December pass and are dated as such.',
    weaknesses: [
      'A single icon font accounts for 5,272 KB of the 5,600 KB page — 94% of the download, to render about fifteen symbols.',
      'The API takes 42.8 seconds to answer the first request after sitting idle, then 0.63 seconds.',
      'No content security policy and no forced-HTTPS header on the response.',
      'No first-party analytics on the marketing pages, so the conversion rate is unknown rather than measured.',
    ],
    fixes: [
      'Front end is genuinely quick: 0.142s median time to first byte, 439ms to interactive, content server-rendered.',
      'Internationalisation is complete and served: x-default, en, es and am declared, and the three locale sitemaps (13, 7 and 7 URLs) all answer as XML. They were briefly served the page fallback on 10 December until the prerender list was fixed.',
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
        problem: '/sitemap.xml and /robots.txt answered 200 with the application HTML, so the generated index and its three locale sitemaps were unreachable. Fixed 10 December 2026 by emitting the crawl files; unknown paths now return 404 instead of a false 200.',
        fix: 'List the crawl files in nitro.prerender.routes — a static export answers anything it did not emit with the homepage and a success code.',
      },
      {
        problem: 'Earlier, the font exceeded the service worker cache limit and the limit was raised.',
        fix: 'That stopped the failure without reducing the download — the measurement above is the bill. Subset instead of accommodating.',
      },
    ],
    lessons: [
      'A green build and a fast server say nothing about page weight: this page answers in 0.142s and still costs five megabytes.',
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
      'A Shopify-backed storefront with eight customer-facing pages. The server answers in 0.139 seconds and the page still weighs 1.63 MB — four out of five bytes are pictures, and the largest one was never given a size.',
    baseStart:
      'Measured against the live storefront on 2026-12-10 rather than recalled from the build: five server timings, a real browser pass for weight and layout shift, and a crawl of every route.',
    weaknesses: [
      'The page weighs 1,629 KB, and 1,339 KB of it (82%) is images.',
      'The hero image is 6,000 px wide and carries no width/height attributes, which is where the 0.0916 layout shift comes from.',
      'The sitemap listed ten URLs and every one pointed at https://localhost:3000 — an address that exists only on the build machine. Fixed 10 December 2026; every page still shares one title.',
      'Every subpage answers with a 308 redirect to its trailing-slash form before rendering.',
    ],
    fixes: [
      'Accessibility baseline is complete: ten images, ten descriptions.',
      'Security headers are all present — CSP, HSTS, framing denied, cross-origin opener pinned — even though six of them are each sent twice.',
      'Server response is genuinely fast: 0.139s median time to first byte, which is four times quicker than the analysis site.',
    ],
    problems: [
      {
        problem: 'The heaviest asset on the page is also the only one without dimensions, so the layout jumps as it loads.',
        fix: 'Resize the 6,000-pixel source, add width and height, and let the browser reserve the space before it arrives.',
      },
      {
        problem: 'The sitemap declared ten pages at localhost:3000, so every entry pointed somewhere unreachable. The sitemap is fixed; every page still shares one title.',
        fix: 'Set the site base URL explicitly so absolute URLs are built from it, regenerate, and give each route its own title.',
      },
      {
        problem: 'Two layers set security headers, so six of them are each sent twice — referrer policy, content-type options, download options, framing, permitted cross-domain policies and XSS protection.',
        fix: 'Let one layer own them; duplication is harmless until the two disagree.',
      },
    ],
    lessons: [
      'A fast first byte and a heavy page are not a contradiction — they are two different halves of the visit, and the second one decides whether a shopper stays.',
      'The unsized image was also the heavy one: the same asset caused both the weight and the layout shift, which is why image work pays twice.',
      'A build that trusts whatever origin the environment names will publish a development hostname. Ten confident URLs pointing at localhost are worse than no sitemap: they are wrong in a way that looks finished.',
    ],
  },
  {
    slug: 'credit-wiz',
    title: 'Credit Wiz',
    url: 'https://credit-wizard.pages.dev',
    host: 'credit-wizard.pages.dev',
    stack: 'Nuxt · Cloudflare Pages · server-rendered · lead generation',
    summary:
      'A personal-loan lead page that shows the real cost of borrowing before you apply. Technically the cleanest site here — 0.123s to first byte, 281 KB, near-zero layout shift — and the one thing that was stopping it being found, a missing sitemap, is now fixed.',
    baseStart:
      'Measured against the live site on 2026-12-10: five server timings, a real browser pass, and a crawl of robots.txt and sitemap.xml.',
    weaknesses: [
      '/sitemap.xml returned 404 until 9 December 2026; it now serves 15 URLs, so the pages are enumerable.',
      'Six headers are each sent twice by two layers — framing among them, which is the one that matters here.',
      'Framing is allowed from the same origin (SAMEORIGIN) on a page that captures loan enquiries.',
    ],
    fixes: [
      'Fast and light: 0.123s median time to first byte, 660ms to load, 281 KB across 37 requests.',
      'Layout stability is effectively perfect — CLS 0.0047.',
      'Content security policy is real, and the single image carries alt text.',
    ],
    problems: [
      {
        problem: 'Search is the entire acquisition model and there is no map for it.',
        fix: 'Generate a sitemap from the route list; robots already allows crawl, so this is a file, not a project.',
      },
      {
        problem: 'Six headers are duplicated because two layers both set them.',
        fix: 'Let one layer own security headers; harmless until the two disagree.',
      },
      {
        problem: 'A lead-capture form can be framed by the same origin.',
        fix: 'DENY plus frame-ancestors none — clickjacking a loan form is a real attack.',
      },
    ],
    lessons: [
      'A fast page that cannot be enumerated is a fast car with no road: performance and discoverability are separate audits.',
      'Two layers setting the same header is invisible until they conflict — the duplicate is the smoke, not the fire.',
      'The cleanest technical profile still has a commercial single point of failure, and it is usually the boring file nobody owns.',
    ],
  },
  {
    slug: 'money-conversion',
    title: 'Money Conversion SPA',
    url: 'https://trading-bot-dxt.pages.dev',
    host: 'trading-bot-dxt.pages.dev',
    stack: 'Nuxt · Cloudflare Pages · client-rendered app',
    summary:
      'A curated resource site for making and saving money. The lightest page in the portfolio at 241 KB with the best layout stability measured — and its browser title says "SPA", while the page itself carries 888 characters of text.',
    baseStart:
      'Measured against the live site on 2026-12-10: five server timings, a real browser pass, and a crawl. The findings are editorial rather than architectural, which is why they were easy to miss.',
    weaknesses: [
      'The page title contains "SPA" — an implementation term shipped to every browser tab and search result.',
      'Only 888 characters of text on a page whose product is curation.',
      'JavaScript is 216 KB of 241 KB total — 89% of everything the visitor waits for.',
      '/login answers 308 to /login/ before rendering.',
    ],
    fixes: [
      'Lightest page measured: 241 KB across 46 requests.',
      'Best layout stability of all eight projects — CLS 0.0006.',
      'Sitemap index resolves to three locale sitemaps holding 21 URLs; robots.txt is correct.',
    ],
    problems: [
      {
        problem: 'Internal vocabulary leaked into a public surface: the title reads "Money Conversion SPA".',
        fix: 'Name what the product does. One string — and re-read titles, empty states and error copy for jargon.',
      },
      {
        problem: 'A content page with 888 characters gives neither a reader nor a crawler enough to work with.',
        fix: 'Writing work: summarise the guides that already exist on the landing page.',
      },
      {
        problem: '89% of the transfer is JavaScript for a page whose job is reading.',
        fix: 'Render the landing content as HTML; hydrate only the interactive parts.',
      },
    ],
    lessons: [
      'Tiny and thin are different measurements, and only one of them is fixed by a build setting.',
      'Implementation terms leak through the surfaces nobody re-reads: titles, meta descriptions, empty states.',
      'A perfect CLS score says the page does not move; it says nothing about whether there is anything on it.',
    ],
  },
  {
    slug: 'mehari-global',
    title: 'Mehari Global Solutions',
    url: 'https://meti-site.onrender.com',
    host: 'meti-site.onrender.com',
    stack: 'Nuxt · Render · Cloudflare in front · server-rendered',
    summary:
      'A BPO site that a prospective client lands on before trusting a team they will never meet. The most thoroughly hardened of the eight — and its first visitor of the day waits 28.9 seconds, then watches the page rearrange itself.',
    baseStart:
      'Measured against the live site on 2026-12-10, five server probes: one of them caught the sleeping instance at 18.7 s.',
    weaknesses: [
      'The first request after idle took 28.9 seconds on one pass and 18.7 seconds on another; the second took 0.43 seconds.',
      'Layout shift measured 0.2395 on the latest pass and 0.2794 on the first — past the 0.1 failure line both times, and the worst in the portfolio.',
      'Weight is not its problem: 594 KB across 51 requests, of which 433 KB is CSS — and the response carries no cache directive.',
      'Framing is restricted to the same origin rather than denied.',
    ],
    fixes: [
      'Security is complete rather than nominal: CSP, one year of enforced HTTPS including subdomains, framing restricted, referrer suppressed.',
      'Internationalisation is real: three hreflang alternates and 18 URLs in the sitemap.',
      'Once awake it is quick — 0.43s and 0.29s on subsequent requests.',
    ],
    problems: [
      {
        problem: 'The app sleeps when idle, so the first visitor of the day waits half a minute.',
        fix: 'A warm-up state that names what is happening, or an always-on instance. Always measure the first request, not the second.',
      },
      {
        problem: 'Content arrives after paint and pushes the page around under the reader.',
        fix: 'Reserve space for media and fonts — width/height, aspect-ratio boxes, font-display. Highest-value change on the site.',
      },
      {
        problem: '433 KB of CSS and no cache directive, so the HTML is rebuilt and refetched on every visit.',
        fix: 'Trim the CSS and add a cache-control directive — but only after the shift is fixed.',
      },
    ],
    lessons: [
      'A cold start only happens to the first visitor, which is why the people testing the site never see it.',
      'Security can be excellent and the experience still be poor; they are different audits and neither substitutes for the other.',
      'Layout shift above 0.25 is not jitter, it is the page fumbling in the reader’s hands.',
    ],
  },
  {
    slug: 'skilled-trades',
    title: 'Skilled Trades Marketplace',
    url: 'https://skilled-trades-marketplace.vercel.app',
    host: 'skilled-trades-marketplace.vercel.app',
    stack: 'Nuxt · Vercel · server-rendered · marketplace',
    summary:
      'A marketplace connecting people who need trade work with the people who do it. The fastest-responding site in the portfolio at 0.113s — and it asks for 60 files to render a page with no photographs on it at all.',
    baseStart:
      'Measured against the live site on 2026-12-10: five server timings, a real browser pass including request count, and a crawl.',
    weaknesses: [
      '60 requests to deliver 323 KB — more files than any site here except the 114 at YieldGrid.',
      'Zero images: no photographs of work, no faces, no portfolio shots, on a marketplace about craftsmanship.',
      'Framing is blocked by header only; frame-ancestors is absent from the content policy.',
    ],
    fixes: [
      'Fastest response measured here: 0.113s median time to first byte, 508ms to interactive.',
      'Security headers are complete: CSP, HTTPS enforcement, framing denied, referrer policy set.',
      'Sitemap lists 27 URLs, so every page that exists is discoverable.',
    ],
    problems: [
      {
        problem: 'A marketplace for trades asks the visitor to hire someone whose work they cannot see.',
        fix: 'Photographs of completed work, faces, before/after pairs — content work, highest value on the site.',
      },
      {
        problem: '60 requests for 323 KB means an average file of about 5 KB.',
        fix: 'Bundle small modules and defer below-the-fold code; measure at 3G latency where request count dominates.',
      },
      {
        problem: 'Framing protection lives in a header that can be stripped.',
        fix: 'Add frame-ancestors none to the content policy so both carry it.',
      },
    ],
    lessons: [
      'Requests are a cost that bytes do not show: 323 KB in 60 files is slow on latency even when it is light on data.',
      'A technical win can hide a product gap — zero images is a great performance number and a terrible marketplace.',
      'The best baseline in the portfolio still leads with the one thing that makes the product legible to a buyer.',
    ],
  },
  {
    slug: 'dice-arena',
    title: 'Dice Arena',
    url: 'https://sh1r00-dice-arena.rasisg.workers.dev',
    host: 'sh1r00-dice-arena.rasisg.workers.dev',
    stack: 'Nuxt · Cloudflare Workers · nuxt-security · drawn roster (no image assets) · pinia state',
    summary:
      'A turn-based browser game with nine playable fighters. Its roster is drawn in markup with no images at all, and it still transfers 12,547 KB when it fetches its models — 12,289 KB of them two 3D models. When first measured, the deployed site was also eleven days behind its own repository.',
    baseStart:
      'Measured against the live game on 2026-12-10: five server timings, a real browser pass for weight, interactivity and layout shift, and a header audit. The four missing headers were then traced to a stale deployment and fixed; the study shows both states. The duel itself is out of scope.',
    weaknesses: [
      'Transfers 12,547 KB on a run that fetches its models — 12,289 KB of that is two .glb files — and 258 KB on a run that does not.',
      'Nothing warns the visitor: the models are deferred, so browsing is cheap, but one tap on a fighter costs a phone user 12 MB.',
      'The deployed build was eleven days behind the repository, so a finished content policy, HSTS header and sitemap were never live.',
      'Social sign-in is not configured in production: /api/auth/providers returns an empty list.',
    ],
    fixes: [
      'Layout stability is excellent — CLS 0.0035, effectively nothing moves.',
      'Well sequenced: the models load after the roster, so a visitor who does not tap a fighter gets a 258 KB visit and a fast page.',
      'Redeployed: CSP, HSTS, cache directive and sitemap now all present on the live response.',
    ],
    problems: [
      {
        problem: 'The page looks image-free and network-light by design, then fetches 12 MB of 3D models on first interaction.',
        fix: 'Ship a decimated low-detail model first — an 8.4 MB character is typically a few hundred kilobytes compressed — and make the full one a choice.',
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
      'Every number in this case study was measured against the live site on 2026-12-10, not recalled from the build. That is the point of the exercise: the same instrument that audits client work should audit my own.',
    weaknesses: [
      'The homepage ships 138,769 bytes of HTML and opts out of caching entirely, so every visit re-renders the page.',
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
      'One header, "no-store", was worth more than any amount of tuning elsewhere: it forced every visit to rebuild 139 KB of page.',
      'Caching is a decision per page, not per site. The same domain can be instant on a calculator and uncacheable on the front page, and only one of those is deliberate.',
      'A security policy that denies everything by default costs more work per script — and it is the only kind of security claim a stranger can check in one command.',
    ],
  }
]

export function caseStudyBySlug(slug: string) {
  return caseStudies.find(cs => cs.slug === slug)
}

export function caseStudyForHost(hostname: string) {
  return caseStudies.find(cs => hostname?.toLowerCase() === cs.host)
}
