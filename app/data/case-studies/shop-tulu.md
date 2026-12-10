Shop Tulu is a storefront: a front page, a product search, and the pages a shop needs to be trusted — about, services, returns, contact, terms, privacy. It is fast in the way that matters least and heavy in the way that matters most, and the numbers below say exactly where.

**The short version**

- The server answered in **0.139 seconds** — genuinely quick, roughly four times faster than the analysis site.
- The page still took **1.63 MB** to finish, and **82% of that was images**.
- One hero image was **6,000 pixels wide** and carried no size attributes.
- The layout shifted **0.0916** while loading — 0.0084 under the 0.1 line where shift counts as a failure.
- The sitemap listed **ten URLs, and every one of them pointed at `https://localhost:3000`** — the developer's own machine. Fixed on 10 December 2026: ten URLs, all absolute, no localhost.
- Every subpage — about, help, privacy — returned the **same page title**, and each began with a **308 redirect** to its trailing-slash form.
- Two security headers are sent twice.

**Re-measured** on 8 December with a two-run probe: layout shift **0.0901** (published: 0.0885) — the same defect, slightly worse on that pass. Images remained 1,338 KB of 1,627 KB.

**Re-measured 2026-12-10.** Layout shift **0.0916** on the worse of two runs — three passes now, three values above
0.088, so the drift is the direction rather than the noise. Images are **1,339 KB of 1,629 KB (82%)**, first byte
**0.139 s**, finished loading **706 ms**. Two of the ten images still carry no `width`/`height`, and `headphones.webp`
is still served at more than 2,400 px wide.

## What the site does

Someone lands on Shop Tulu to buy something. They arrive from a search, a link or an ad, on a phone, on a connection worse than the one in this test. A storefront is judged in the first seconds: does it appear, does it stop moving, and can I find the thing I came for.

The site is a Nuxt application deployed to Cloudflare Pages. The server-side work is quick; the browser-side work decides whether a shopper stays.

## What I measured

Measured against the live storefront on **2026-12-10**, with a real browser pass rather than a build log.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.110s – 0.155s, median **0.139s** | The server answers almost immediately |
| Page source | **4,984 bytes** | A small shell; most of the page is built in the browser |
| Requests | 40 | Files the browser had to fetch |
| Total transfer | **1,629 KB** | The real weight of the visit |
| Of which images | **1,339 KB (82%)** | Four out of every five bytes are pictures |
| Of which JavaScript | 236 KB | Application code |
| Of which CSS | 54 KB | Styling |
| Finished loading | 706 ms | When the last resource landed |
| Layout shift (CLS) | **0.0916** | How much the page moved while loading |
| Largest contentful paint | not captured | The measurement failed on this build — stated, not estimated |
| Images missing alt text | **0 of 10** | Every image is described for screen readers |
| Images without dimensions | **2 of 10** | The browser cannot reserve space for these before they arrive |
| Sitemap | **10 URLs**, all absolute | Fixed on 10 December — it was one localhost URL before |

## The heaviest thing on the page is a picture nobody sized

The hero image is six thousand pixels wide — a photograph sized for a billboard, delivered to a phone. It is also the only image on the page with no `width` and `height` attributes, while every other image has them.

Those two facts are the same fact. Without dimensions the browser cannot reserve space before the picture arrives, so the page renders, then jumps when the image lands. That jump is the 0.0916 — and it sits 0.0084 from failing outright.

The fix is two attributes and a smaller source file. The site already sizes its product thumbnails correctly; the hero is the exception, which is how these things usually happen.

## The fix, concretely

The image that caused both the weight and the shift needs three changes:

```html
<!-- now -->
<img src="/headphones.webp" alt="...">

<!-- after: a size the browser can reserve space for, and a source sized for the screen -->
<img
  src="/headphones-1200.webp"
  srcset="/headphones-600.webp 600w, /headphones-1200.webp 1200w, /headphones-2000.webp 2000w"
  sizes="(max-width: 700px) 100vw, 1200px"
  width="1200" height="800"
  alt="..."
>
```

`width` and `height` are what stop the layout shifting; `srcset` is what stops a 6,000-pixel original
being sent to a phone. Skip the code if you like — the sentence above the block is the fix.
## The sitemap told search engines the site was on a laptop

Ten pages are declared. Every single entry reads:

```
https://localhost:3000/about
https://localhost:3000/contact
https://localhost:3000/services
```

`localhost:3000` is the address of the machine the site was built on. It is not reachable from anywhere else in the world, so all ten declarations were worse than useless: a confident instruction to index addresses that do not exist. **This is now fixed** — the live sitemap returns ten URLs, all `https://shop-tulu.pages.dev`.

The cause was more specific than "the framework guessed", and worth recording because the generic explanation hides the real trap. This sitemap is a hand-written Nitro route:

```ts
const BASE_URL = (process.env.APP_BASE_URL || 'https://localhost:3000').replace(/\/+$/, '')
```

The route is prerendered, so there is no incoming request whose host could be used — the host comes from configuration or not at all. `APP_BASE_URL` *was* set, but only in the local `.env`, where it points at the dev server. The build read it and every URL inherited it.

So the fix is not just "set the base URL": a build that trusts whatever the environment says will happily publish a development origin, because that is exactly what the environment says. The route now treats a machine-local origin as **absent** and falls back to the production origin — the same rule applied to `ogHost`, which carried the identical leak one line of configuration away.

One honest caveat: the live sitemap currently carries the ten static routes. The four Shopify-derived collection and product URLs are skipped because the build has no Storefront credentials, and the route says so in its log rather than inventing entries.

Worse than the omission is what a crawler finds when it does follow a link. Each subpage answers with a **308 redirect** to its trailing-slash form, then serves about 958 characters of text under the title **"Shop Tulu — Your Online Store"** — the same title as the homepage and as every other page.

Nothing is broken for a human: the redirect is instant and the navigation works. But "About" and "Privacy" arrive at a search engine looking like near-identical pages with identical titles, unlisted in the sitemap. For a shop whose acquisition depends on search, that is three cheap fixes standing between it and being found.

A sitemap is the difference between "search engines may find these" and "search engines have been told these exist" — and a distinct title per page is the difference between being indexed and being indistinguishable.

## What is genuinely strong

The accessibility baseline is complete: ten images, ten descriptions, none missing.

The security posture is real rather than decorative: a content policy restricting scripts, fonts, forms and frames; HTTPS enforced with a six-month memory; framing denied; cross-origin opener locked to same-origin. And a 0.139-second server response is the kind of number that usually costs money to reach.

## What it cost

Serving a small shell and building the page in the browser is what makes the first byte so fast — the server does almost nothing. The bill arrives later, in 235 KB of JavaScript and a page that finishes nearly six hundred milliseconds after it started.

That is a legitimate trade for an interactive shop. It only becomes a problem when the images above it are unoptimised, because then the browser is doing two expensive things at once.

## What is still wrong

- A 6,000-pixel hero image served without dimensions. Fix: resize, add `width`/`height`, let the layout reserve the space.
- ~~**A sitemap that advertises `localhost:3000`.**~~ Fixed 10 December 2026. The lesson kept because it generalises: never let a build publish whatever origin the environment happens to name — treat a machine-local value as absent.
- The same `<title>` on every route, and a 308 on every subpage. Fix: one title per page, and serve the canonical form directly.
- `X-Frame-Options` and `Referrer-Policy` are each sent twice, and the HTTPS header carries its value duplicated. Harmless today, but it means two layers both set security headers and neither knows about the other — the kind of duplication that becomes a contradiction later.
- Largest Contentful Paint could not be captured on this build. Rather than quote a number from a different tool and call it the same thing, this page says so.

## If you are not technical

The shop answers the door instantly, then spends most of its effort carrying in the furniture. Nearly all of the weight is photographs — one of them is a billboard-sized picture delivered to a phone — and because that picture never said how big it was, the page shuffles itself around while it loads.

None of this is broken. It is a shop that works, carrying a suitcase it does not need. Lighter pictures, and a note saying how big they are, would make it feel immediate.

---

**Related:** [Credit Wiz](/work/credit-wiz) had the mirror-image failure — no sitemap at all — and is now fixed as well. [YieldGrid](/work/yieldgrid-research) decided its caching per page in the same haphazard spirit: one header, two opposite intentions.
