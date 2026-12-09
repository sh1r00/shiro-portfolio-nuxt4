Credit Wiz is a personal-loan lead page: enter an amount, see the real cost of borrowing before you apply, and get matched. Technically it is the cleanest site in this portfolio — and it has no sitemap, which is the one thing that stops a clean site from being found.

**The short version**

- Time to first byte was **0.135 seconds** at the median, the second-fastest here.
- The whole page weighs **299 KB** across 36 requests — a fifth of the storefront, a nineteenth of the marketing tool.
- Layout shift was **0.0047**, effectively zero.
- There is **no sitemap**: `/sitemap.xml` returns 404, while robots.txt correctly allows crawling.
- Three headers are duplicated: HTTPS and framing are each sent twice, and the HSTS value repeats itself.
- Framing is allowed from the same origin (`SAMEORIGIN`) — for a page that collects loan enquiries, `DENY` is the safer answer.

**Re-measured** the same day with a two-run probe: Time to first byte re-measured at a median **0.153204 s** (published: 0.135 s); the page weight is unchanged at 299 KB and `/sitemap.xml` still returns nothing.

## What the site does

Someone needs a small loan and does not want to hand their details to five brokers to find out what it costs. The page's promise is in its headline: know the payment before you apply. That is a trust product. The audience arrives from search, often on a phone, often worried.

The site is server-rendered and shipped to Cloudflare Pages, which is why the numbers above look the way they do.

## What I measured

Measured against the live site on **2026-12-08**, three server timings and a real browser pass.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, three attempts | 200 each time | The site was up |
| Time to first byte | 0.127s – 0.233s, median **0.135s** | The server answers almost instantly |
| Fully loaded | **608 ms** | The page is done before most sites have started |
| Requests | 36 | Files fetched |
| Total transfer | **299 KB** | Genuinely light |
| Of which JavaScript | 146 KB | Application code |
| Of which images | 22 KB (one image) | Almost no imagery |
| Layout shift (CLS) | **0.0047** | Nothing moves |
| Content security policy | present | Scripts are constrained |
| Sitemap | **404** | Search engines are told nothing |

## The missing map

Everything on this page is right except the part that tells search engines the page exists.

Robots.txt invites crawl. Nothing is blocked. The pages render server-side, so a crawler sees real content. But `/sitemap.xml` returns 404, which means the only way in is by following links — and a lead-generation page usually has very few internal links, because it is designed to convert rather than browse.

That is the cheapest possible fix, and it is worth being blunt about why it matters commercially: this site's entire acquisition model is search. A page that measures 0.135 seconds and cannot be enumerated is a fast car with no road.

## What is genuinely strong

This is what "done properly" looks like on the performance side. **0.135 s to first byte, 608 ms to load, 299 KB total, CLS 0.0047.** Nothing on the page is waiting on anything else, and nothing moves while it loads.

The content security policy is real, and the single image carries alt text. For a page whose job is to make a stranger comfortable entering a loan enquiry, those fundamentals matter more than any feature.

## What it cost

Being light is the whole strategy here — no hero photography, no third-party tag manager, almost no images. The trade is visual: there is not much to look at. For a financial comparison page that is a defensible trade, because the product is the number, not the photography.

## The fix, concretely

A sitemap is not a document you write by hand and forget; on a Nuxt site it is generated from the routes you
already have, which is why its absence here is an oversight rather than a decision. Two lines and a
verification:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@nuxtjs/sitemap'],
  site: { url: 'https://credit-wizard.pages.dev' },
})
```

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://credit-wizard.pages.dev/sitemap.xml   # want 200
```

Skip the code if you like: the sentence above it is the whole fix.

## What is still wrong

- **No sitemap.** Fix: generate one from the route list; it is a file, not a project.
- **Duplicated headers.** `X-Frame-Options`, `Referrer-Policy` and the HSTS value are each sent twice. Two layers are both setting security headers and neither knows about the other.
- **`SAMEORIGIN` framing on a lead-capture page.** Fix: `DENY` and CSP `frame-ancestors 'none'`. Clickjacking a loan form is a real attack, not a theoretical one.

## If you are not technical

This site is in good shape. It appears almost instantly, it is small, and it does not jump around while it loads — which is rarer than it should be.

The one thing missing is the index card that tells search engines which pages exist. Everything is ready to be found; nobody has handed over the list.

---

**Related:** The mirror image of this defect is in [Shop Tulu](/work/shop-tulu): its sitemap exists, declares ten URLs, and points every one of them at `localhost:3000`. Between the two, the lesson is that nobody checked what a crawler actually receives.
