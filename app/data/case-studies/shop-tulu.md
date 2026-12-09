Shop Tulu is a storefront: a front page, a product search, and the pages a shop needs to be trusted — about, services, returns, contact, terms, privacy. It is fast in the way that matters least and heavy in the way that matters most, and the numbers below say exactly where.

**The short version**

- The server answered in **0.147 seconds** — genuinely quick, roughly four times faster than the analysis site.
- The page still took **1.63 MB** to finish, and **82% of that was images**.
- One hero image was **6,000 pixels wide** and carried no size attributes.
- The layout shifted **0.0885** while loading — just under the 0.1 line where shift counts as a failure.
- The sitemap lists **ten URLs, and every one of them points at `https://localhost:3000`** — the developer's own machine.
- Every subpage — about, help, privacy — returned the **same page title**, and each began with a **308 redirect** to its trailing-slash form.
- Two security headers are sent twice.

**Re-measured** the same day with a two-run probe: Layout shift re-measured at **0.0901** (published: 0.0885) — the same defect, slightly worse on this pass. Images remain 1,338 KB of 1,627 KB.

## What the site does

Someone lands on Shop Tulu to buy something. They arrive from a search, a link or an ad, on a phone, on a connection worse than the one in this test. A storefront is judged in the first seconds: does it appear, does it stop moving, and can I find the thing I came for.

The site is a Nuxt application deployed to Cloudflare Pages. The server-side work is quick; the browser-side work decides whether a shopper stays.

## What I measured

Measured against the live storefront on **2026-12-08**, with a real browser pass rather than a build log.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.127s – 0.167s, median **0.147s** | The server answers almost immediately |
| Page source | **4,712 bytes** | A small shell; most of the page is built in the browser |
| Requests | 38 | Files the browser had to fetch |
| Total transfer | **1,630 KB** | The real weight of the visit |
| Of which images | **1,338 KB (82%)** | Four out of every five bytes are pictures |
| Of which JavaScript | 235 KB | Application code |
| Of which CSS | 54 KB | Styling |
| Finished loading | 587 ms | When the last resource landed |
| Layout shift (CLS) | **0.0885** | How much the page moved while loading |
| Largest contentful paint | not captured | The measurement failed on this build — stated, not estimated |
| Images missing alt text | **0 of 10** | Every image is described for screen readers |
| Sitemap | **1 URL** | Search engines are told about the homepage only |

## The heaviest thing on the page is a picture nobody sized

The hero image is six thousand pixels wide — a photograph sized for a billboard, delivered to a phone. It is also the only image on the page with no `width` and `height` attributes, while every other image has them.

Those two facts are the same fact. Without dimensions the browser cannot reserve space before the picture arrives, so the page renders, then jumps when the image lands. That jump is the 0.0885 — and it sits 0.0115 from failing outright.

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
## The sitemap tells search engines the site is on a laptop

Ten pages are declared. Every single entry reads:

```
https://localhost:3000/about
https://localhost:3000/contact
https://localhost:3000/services
```

`localhost:3000` is the address of the machine the site was built on. It is not reachable from anywhere else in the world, so all ten declarations are worse than useless: they are a confident instruction to index addresses that do not exist.

This happens when a sitemap module builds absolute URLs from the incoming request, and the request during a static build is not a real one — so the framework substitutes a placeholder origin. The fix is one line: give the site its real base URL in configuration rather than letting it infer one at build time.

Worse than the omission is what a crawler finds when it does follow a link. Each subpage answers with a **308 redirect** to its trailing-slash form, then serves about 958 characters of text under the title **"Shop Tulu — Your Online Store"** — the same title as the homepage and as every other page.

Nothing is broken for a human: the redirect is instant and the navigation works. But "About" and "Privacy" arrive at a search engine looking like near-identical pages with identical titles, unlisted in the sitemap. For a shop whose acquisition depends on search, that is three cheap fixes standing between it and being found.

A sitemap is the difference between "search engines may find these" and "search engines have been told these exist" — and a distinct title per page is the difference between being indexed and being indistinguishable.

## What is genuinely strong

The accessibility baseline is complete: ten images, ten descriptions, none missing.

The security posture is real rather than decorative: a content policy restricting scripts, fonts, forms and frames; HTTPS enforced with a six-month memory; framing denied; cross-origin opener locked to same-origin. And a 0.147-second server response is the kind of number that usually costs money to reach.

## What it cost

Serving a small shell and building the page in the browser is what makes the first byte so fast — the server does almost nothing. The bill arrives later, in 235 KB of JavaScript and a page that finishes nearly six hundred milliseconds after it started.

That is a legitimate trade for an interactive shop. It only becomes a problem when the images above it are unoptimised, because then the browser is doing two expensive things at once.

## What is still wrong

- A 6,000-pixel hero image served without dimensions. Fix: resize, add `width`/`height`, let the layout reserve the space.
- **A sitemap that advertises `localhost:3000`.** Fix: set the site's base URL explicitly so absolute URLs are built from it, then regenerate — this is the highest-value five-minute fix on the site.
- The same `<title>` on every route, and a 308 on every subpage. Fix: one title per page, and serve the canonical form directly.
- `X-Frame-Options` and `Referrer-Policy` are each sent twice, and the HTTPS header carries its value duplicated. Harmless today, but it means two layers both set security headers and neither knows about the other — the kind of duplication that becomes a contradiction later.
- Largest Contentful Paint could not be captured on this build. Rather than quote a number from a different tool and call it the same thing, this page says so.

## If you are not technical

The shop answers the door instantly, then spends most of its effort carrying in the furniture. Nearly all of the weight is photographs — one of them is a billboard-sized picture delivered to a phone — and because that picture never said how big it was, the page shuffles itself around while it loads.

None of this is broken. It is a shop that works, carrying a suitcase it does not need. Lighter pictures, and a note saying how big they are, would make it feel immediate.

---

**Related:** Two other projects fail the same two ways described here: [Credit Wiz](/work/credit-wiz) has no sitemap at all, and [YieldGrid](/work/yieldgrid-research) decided its caching per page in the same haphazard spirit — one header, two opposite intentions.
