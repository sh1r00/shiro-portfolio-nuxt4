Money Conversion is a curated resource site: a landing page and a set of guides pointing at ways to earn or save. It is the lightest page in this portfolio and among the fastest, and it has two problems that have nothing to do with speed: the page title is an architecture term, and there is barely any text on it.

**The short version**

- The page weighs **241 KB**, of which **216 KB is JavaScript — 89%**.
- Layout shift was **0.0006**, the best figure measured across all eight projects.
- The page contains **888 characters of text** — short enough that a search engine sees it as near-empty.
- The browser title is *"Money Conversion SPA - Curated Money-Making Resources"*. **"SPA" is a build note, not a marketing word.**
- `/login` answers with a **308** redirect to `/login/` before rendering.
- The sitemap index names **three locale sitemaps**, **21 URLs** between them — I had recorded three URLs on the earlier pass because I read the index and stopped.

**Re-measured** on 8 December with a two-run probe: median TTFB **0.162369 s** (published: 0.192 s), weight unchanged at 240 KB, layout shift 0.0006.

**Re-measured 2026-12-10.** Median TTFB **0.139 s**, DOM ready **377 ms**, fully loaded **503 ms** — faster than
the 8 December pass on every timing, at the same weight (241 KB, 89% of it JavaScript) and the same perfect
layout shift (0.0006 on both runs). Two corrections came out of the pass: the sitemap index resolves to three
locale sitemaps holding **21 URLs**, not the three I had recorded, and the browser title now repeats itself —
*"Money Conversion SPA — Curated Money-Making Resources | Money Conversion SPA"* — so the build note appears
twice instead of once.

## What the site does

Someone looking for a way to make or save money arrives at a page that curates resources and guides. The value is editorial: a human decided these links are worth your time.

That makes this a content product, which is why the two findings below matter more than the byte count.

## What I measured

Measured against the live site on **2026-12-10**.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.123s – 0.174s, median **0.139s** | The server answers quickly |
| Became interactive | **377 ms** DOM ready, 514 ms wall clock | When the page could respond to a tap |
| Fully loaded | **503 ms** | When the last resource landed |
| Requests | 46 | Files fetched |
| Total transfer | **241 KB** | The lightest page in this portfolio |
| Of which JavaScript | **216 KB (89%)** | Almost everything the visitor waits for |
| Layout shift (CLS) | **0.0006** | Effectively perfect |
| Text on the page | **888 characters** | Thin for something meant to be read |
| Sitemap | 307 → index of **3 locale sitemaps**, **21 URLs** | A complete surface, correctly listed |
| `/login` | **308** → `/login/` | One wasted hop |
| Content security policy / HTTPS / framing | present · present · `DENY` | The hardening is complete here too |

## "SPA" is a note to yourself that shipped

The page title reads:

```
Money Conversion SPA - Curated Money-Making Resources | Money Conversion SPA
```

`SPA` stands for single-page application — an implementation detail. It appears in browser tabs, in search results, and in the title of every link someone shares. To a developer it says "this is a client-rendered app". To a customer it says nothing at all, or worse, suggests a spa.

The fix is one string. The lesson is broader: internal vocabulary leaks into public surfaces through the exact places nobody re-reads — titles, meta descriptions, empty states and error messages.

## A content page with almost no content

888 characters is roughly two short paragraphs. For a page whose whole promise is curation, that is the bigger problem: there is not enough text for a search engine to decide what the page is about, and not enough for a reader to decide whether to trust it.

The 240 KB is irrelevant next to this. A page can be tiny and still be thin — those are different measurements, and only one of them can be fixed with a build setting.

## What is genuinely strong

**241 KB and 0.0006 layout shift.** Nothing jumps, nothing is heavy, and the server answers in under a hundred and fifty milliseconds. As a piece of delivery engineering this is the cleanest of the eight.

## What it cost

Shipping a client-rendered app keeps the HTML small and the interactivity high. The cost lands where it usually does: 89% of the transfer is JavaScript, and the page cannot be read before that JavaScript runs.

## What is still wrong

- **The title contains "SPA".** Fix: name what the product does, not how it is built.
- **888 characters of text.** Fix: this is writing work, not engineering — the guides that exist elsewhere on the site belong on the landing page in summary.
- **`/login` 308s to `/login/`.** Fix: serve the canonical form directly.
- **216 KB of JavaScript for a page whose main job is reading.** Fix: render the landing content as HTML and let the app hydrate only what needs it.

## If you are not technical

The page is light and stable — genuinely well built. Two things are letting it down, and neither is technical.

The first is the name in the browser tab, which says the site is an "SPA" — a jargon word a customer will never recognise as meaning anything. The second is that a page designed to help you find money-making resources contains barely two paragraphs of text, so neither you nor a search engine has much to go on.
