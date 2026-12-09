kPhone Marketing is an AI campaign generator: describe a business, get keyword research, personas, content and an editable campaign, paid per run in credits. It is the most complete product in this portfolio and, on the day I measured it, the page was carrying more than five megabytes — almost all of it one font file.

**The short version**

- The server answered in **0.153 seconds** and the page was fully loaded in under a second — the engineering is not slow.
- The page transferred **5,609 KB**. One icon font file accounted for **5,272 KB of it — 94%**.
- JavaScript, the thing people blame, was **233 KB**.
- There were **no images at all** on the page. The megabytes were symbols.
- The API took **42.8 seconds** to answer its first request of the session, then 0.63 seconds after that.
- There is **no content security policy and no forced-HTTPS header** on the response.

**Re-measured** the same day with a two-run probe: Total transfer held at **5,600 KB** across re-runs — the 5,272 KB icon font is still the whole story — while the request count moved between runs (44 on this pass) as cached chunks were reused. The published figure is the heavier run, per [the method](/method).

## What the site does

Someone arrives with a business and no idea how to advertise it. They type what they sell, the tool researches keywords, proposes audiences, drafts copy, and hands back a campaign they can edit. Runs are paid for in credits, which is why the first-run experience matters commercially as well as technically: the person deciding whether to buy is watching the page.

The stack is Nuxt on Cloudflare Pages for the front end, Hapi and MongoDB behind an API on Render, with OpenAI doing the generation.

## What I measured

Measured against the live site on **2026-12-08**: five server timings, a real browser pass for weight and layout shift, and a first request to the API after it had been idle.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.119s – 0.199s, median **0.153s** | The server answers quickly |
| Page source | 30,455 bytes | Content arrives server-rendered, not as an empty shell |
| Became interactive | **521 ms** | Fast to the point where it responds |
| Fully loaded | **971 ms** | Under a second after the last resource |
| Requests | 61 | Files fetched |
| Total transfer | **5,609 KB** | The real weight of the visit |
| Of which one icon font | **5,272 KB (94%)** | A single file, for icons |
| Of which JavaScript | 233 KB | The application |
| Of which images | **0 KB** | There are no images |
| Layout shift (CLS) | **0.0191** | Good — almost nothing moves |
| hreflang | `x-default`, `en`, `es`, `am` | Three languages correctly declared |
| Sitemap | 307 → index with **27 URLs** (13 en, 7 es, 7 am) | Discovery works, one hop away |
| Content security policy | **absent** | Nothing constrains which scripts may run |
| Forced-HTTPS header | **absent** | No instruction to always use HTTPS |
| API, first request after idle | **42.8 seconds** | The backend was asleep |
| API, second request | **0.63 seconds** | Awake |

## Five megabytes of symbols

The single largest resource is `material-symbols-rounded-latin-full-normal.woff2` at **5,272 KB**. The second largest is 85 KB of JavaScript. That is not a typo: the icon font is **sixty times** the size of the next biggest file.

This is a known failure mode with a known fix, and it is worth being specific about why it survives. An icon font is convenient — every symbol in one file, styled like text. But publishers ship the *full* family, which contains thousands of glyphs for industries this site will never serve. The browser downloads all of them to render perhaps fifteen.

A smaller variant of this problem is already noted in this project's own history: the font exceeded a service-worker cache limit, and the limit was raised. That made the app stop failing. It did not make the download smaller — and the measurement above is what "not failing" costs.

The fix is to subset the font to the glyphs the interface actually uses:

```bash
# keep only the icons the UI references, then serve woff2
pyftsubset MaterialSymbolsRounded.woff2 \
  --text="add,arrow_back,check,close,download,expand_more,login,logout,send,settings,star,upload" \
  --flavor=woff2 \
  --output-file=material-symbols-subset.woff2
```

The exact glyph list comes from the app's own icon set, which is enumerable — `grep -o 'name="[a-z_]*"' | sort -u` over the components is usually the whole list. A subset of a dozen icons lands in single-digit kilobytes. The alternative, for projects with only a handful of symbols, is inline SVG: zero font bytes, and no flash of invisible text.

## The API wakes up in forty-two seconds

The front end is fast; the thing behind it is not always awake. The first request to the API after a period of inactivity took **42.8 seconds**. The second took 0.63 seconds.

That is a cold start: the API sleeps when idle and has to boot before it can answer. It is a normal trade on cheap hosting, and it is the correct trade for a product with no traffic. But it has to be *designed for*, because the moment it bites is the worst possible one — the first visitor of the day, on the page that is asking them to trust an AI with their marketing budget.

Two honest responses: show a warm-up state that sets expectations ("starting the engine, this takes a moment") rather than a spinner that looks broken, or pay for an instance that does not sleep. What does not work is pretending it is fast and letting the first customer discover otherwise.

## What is genuinely strong

The front end is properly built. **0.153 s to first byte, 521 ms to interactive**, with content server-rendered in the HTML rather than assembled in the browser.

Internationalisation is real rather than claimed: `x-default`, `en`, `es` and `am` are declared, each language has its own sitemap (13, 7 and 7 URLs), and robots.txt points at the index. That is the complete set, and most sites get one of the three wrong.

Layout is stable — `0.0191` — and there are no images, so there is no alt-text debt to inherit.

## What it cost

Deferring the icon font's size to a raised cache limit kept the product working and kept the delivery pipeline green. The cost did not disappear; it moved to the visitor's download, where it stayed invisible because nothing fails when a page is heavy, it only feels slow on a phone.

The same shape applies to the API. Accepting a cold start is a reasonable cost decision; not designing the first thirty seconds around it is where the cost becomes a customer's.

## What is still wrong

- **5.2 MB icon font, 94% of page weight.** Fix: subset to the glyphs in use, or move to inline SVG for the handful of symbols on the marketing pages.
- **42-second cold start on the API.** Fix: a warm-up state in the UI that names what is happening, or an always-on instance if the traffic justifies it.
- **No content security policy and no forced-HTTPS header.** Fix: the same deny-by-default policy the other projects use — a header, not a refactor.
- **`/sitemap.xml` 307s to `/sitemap_index.xml`, and `/login` 308s to `/login/`.** Fix: serve the canonical form directly. Robots already points at the index, so discovery works; the redirects are one wasted hop each, not a defect that hides the site.
- **No first-party analytics on the marketing pages**, so the conversion rate of this page is unknown rather than bad. That is a measurement gap, not a design one.

## If you are not technical

The site itself is quick — it appears in a fraction of a second and settles immediately. The problem is what it brings with it: a single file of icon pictures weighing over five megabytes, because the whole catalogue of icons was shipped to show about fifteen of them. On office wifi nobody notices. On a phone on a train, that is the difference between a page and a blank screen.

The other issue is the engine behind it. After sitting idle, the first request takes about forty seconds to wake up. That is a hosting choice, not a mistake, but the page should say so instead of leaving the first visitor of the day staring at a spinner wondering whether the product is broken.

---

**Related:** The cost nobody looked at is the theme here. [Dice Arena](/work/dice-arena) ships 12 MB of 3D models on a page that draws its characters in markup — a larger number with the same cause: nobody weighed the thing that was not the code.
