Credit Wiz is a personal-loan lead page: enter an amount, see the real cost of borrowing before you apply, and get matched. Technically it is the cleanest site in this portfolio — and until 9 December 2026 it had no sitemap, which was the one thing stopping a clean site from being found. That is fixed now: fifteen URLs, generated from the build, live and returning 200.

**The short version**

- Time to first byte was **0.123 seconds** at the median, the second-fastest here.
- The whole page weighs **281 KB** across 37 requests — a sixth of the storefront, a twentieth of the marketing tool.
- Layout shift was **0.0047**, effectively zero.
- There **was no sitemap**: `/sitemap.xml` returned 404 while robots.txt correctly allowed crawling. Fixed on 9 December 2026 — see below for why the obvious fix does not work on this stack.
- Six headers are duplicated, each sent twice by two layers: referrer policy, content-type options, download options, framing, permitted cross-domain policies and XSS protection.
- Framing is allowed from the same origin (`SAMEORIGIN`) — for a page that collects loan enquiries, `DENY` is the safer answer.

**Re-measured** on 8 December with a two-run probe: median TTFB **0.153204 s** (published: 0.135 s), page weight unchanged at 299 KB.

**Re-measured 2026-12-10.** Median TTFB **0.123 s** (0.105–0.155), fully loaded **660 ms**, **281 KB** across
37 requests, layout shift **0.0047** on both runs. The sitemap added on 9 December is still serving **15 URLs**.
The duplicated-header set moved: HSTS is no longer doubled, and six other headers now are.

**Fixed on 9 December 2026:** `/sitemap.xml` now returns **200** with **15 URLs**, and robots.txt points at it. The absence recorded in this study is history, not the current state.

## What the site does

Someone needs a small loan and does not want to hand their details to five brokers to find out what it costs. The page's promise is in its headline: know the payment before you apply. That is a trust product. The audience arrives from search, often on a phone, often worried.

The site is server-rendered and shipped to Cloudflare Pages, which is why the numbers above look the way they do.

## What I measured

Measured against the live site on **2026-12-10**: five server timings and a real browser pass.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.105s – 0.155s, median **0.123s** | The server answers almost instantly |
| Fully loaded | **660 ms** | The page is done before most sites have started |
| Requests | 37 | Files fetched |
| Total transfer | **281 KB** | Genuinely light |
| Of which JavaScript | 128 KB | Application code |
| Of which CSS | 129 KB | Styling |
| Of which images | 22 KB (one image) | Almost no imagery |
| Layout shift (CLS) | **0.0047** | Nothing moves |
| Content security policy | present | Scripts are constrained |
| Sitemap | **200**, 15 URLs | Fixed on 9 December; still serving |

## The missing map

Everything on this page is right except the part that tells search engines the page exists.

Robots.txt invites crawl. Nothing is blocked. The pages render server-side, so a crawler sees real content. But `/sitemap.xml` returned 404, which meant the only way in was by following links — and a lead-generation page usually has very few internal links, because it is designed to convert rather than browse. It now serves 15 URLs.

That is the cheapest possible fix, and it is worth being blunt about why it matters commercially: this site's entire acquisition model is search. A page that measures 0.123 seconds and could not be enumerated was a fast car with no road.

## What is genuinely strong

This is what "done properly" looks like on the performance side. **0.123 s to first byte, 660 ms to load, 281 KB total, CLS 0.0047.** Nothing on the page is waiting on anything else, and nothing moves while it loads.

The content security policy is real, and the single image carries alt text. For a page whose job is to make a stranger comfortable entering a loan enquiry, those fundamentals matter more than any feature.

## What it cost

Being light is the whole strategy here — no hero photography, no third-party tag manager, almost no images. The trade is visual: there is not much to look at. For a financial comparison page that is a defensible trade, because the product is the number, not the photography.

## The fix, concretely

A sitemap is not a document you write by hand and forget; it should be generated from the routes that actually
exist. That is what the fix does — with one correction worth recording, because the obvious answer fails here.

**`@nuxtjs/sitemap` does not work on this stack.** Version 7 requires `@nuxtjs/robots >= 7`, which requires
`@nuxtjs/content >= 3`; and on Nuxt 4.4.8 with Nitro 2.13.4 and the `cloudflare_pages` preset the v7 modules
fail the build outright:

```
ERROR  Package import specifier "#site-config/server/composables/useSiteConfig" is not defined
       imported from .nuxt/prerender/chunks/_/nitro.mjs
```

Registering `nuxt-site-config` explicitly does not help. A sitemap must not become a Nuxt/Nitro upgrade, so the
generator below reads the **built output** instead of the route table — which also means it cannot list a page
that does not exist:

```js
// scripts/gen-sitemap.mjs — walks the publish directory for index.html, writes absolute URLs
const DIST = ['dist', '.output/public'].find((d) => existsSync(join(d, 'index.html')))
```

```json
// package.json — both hooks, because the host may run either
"postbuild": "node scripts/gen-sitemap.mjs",
"postgenerate": "node scripts/gen-sitemap.mjs"
```

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://credit-wizard.pages.dev/sitemap.xml   # want 200
```

Two delivery traps caught while shipping this, both invisible from a successful build: the site is
**git-connected**, so direct `wrangler pages deploy` uploads never reach the domain; and the project has both a
`build` and a `generate` script, so a single hook only fires half the time. The first symptom was a sitemap that
went from 500 (no route) to 404 (built, never generated) to 200.

## What is still wrong

- ~~**No sitemap.**~~ Fixed 9 December 2026: 15 URLs, generated from the build, robots.txt updated. Recorded here because the *obvious* fix breaks this stack.
- **Duplicated headers.** `X-Frame-Options`, `Referrer-Policy` and the HSTS value are each sent twice. Two layers are both setting security headers and neither knows about the other.
- **`SAMEORIGIN` framing on a lead-capture page.** Fix: `DENY` and CSP `frame-ancestors 'none'`. Clickjacking a loan form is a real attack, not a theoretical one.

## If you are not technical

This site is in good shape. It appears almost instantly, it is small, and it does not jump around while it loads — which is rarer than it should be.

The one thing missing is the index card that tells search engines which pages exist. Everything is ready to be found; nobody has handed over the list.

---

**Related:** The mirror image of this defect was in [Shop Tulu](/work/shop-tulu): its sitemap existed, declared ten URLs, and pointed every one of them at `localhost:3000` — also fixed on 10 December 2026. Between the two, the lesson is that nobody checked what a crawler actually receives.
