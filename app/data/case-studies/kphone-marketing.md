kPhone Marketing is an AI campaign generator: describe a business, get keyword research, personas, content and an editable campaign, paid per run in credits. It is the most complete product in this portfolio and, on the day I measured it, the page was carrying more than five megabytes — almost all of it one font file.

**The short version**

- The server answered in **0.153 seconds** and the page was fully loaded in under a second — the engineering is not slow.
- The page transferred **5,609 KB**. One icon font file accounted for **5,272 KB of it — 94%**.
- JavaScript, the thing people blame, was **233 KB**.
- There were **no images at all** on the page. The megabytes were symbols.
- The API took **42.8 seconds** to answer its first request of the session, then 0.63 seconds after that.
- There is **no content security policy and no forced-HTTPS header** on the response.

**Re-measured** on 8 December with a two-run probe: Total transfer held at **5,600 KB** across re-runs — the
5,272 KB icon font is still the whole story — while the request count moved between runs (44 on this pass) as
cached chunks were reused. The published figure is the heavier run, per [the method](/method).

**Re-measured 2026-12-10 — and the sitemap has silently disappeared.** The weight is unchanged (5,600 KB, the
same font), first byte is **0.142 s**, DOM ready **439 ms**, layout shift still 0.0191. What changed is
discovery: `/sitemap.xml` and `/robots.txt` both answer **200 with the application's HTML** rather than XML and
text, and the three child sitemaps named by `/sitemap_index.xml` do the same. The index itself is still valid
XML, generated on 8 December — nothing points at it any more. This is worse than the 404s recorded elsewhere in
this portfolio, because a 200 tells a crawler the file was found. The finding in this study that "discovery
works, one hop away" was true when it was written and was not true on that pass.

**Fixed on 10 December 2026, the same day.** The cause was the deployment shape, not the SEO modules: the site
ships as a static export behind a `200.html` fallback, so any path that is not an emitted file is answered with
the homepage and a success code. `crawlLinks` could not discover the crawl files because nothing links to them.
Listing them in `nitro.prerender.routes` was the whole fix — and it also removed the soft 404: an unknown path
now returns **404** instead of the homepage with a 200. Live now: `/robots.txt` is `text/plain` and names the
index, `/sitemap.xml` **307s** to it, and the three children serve XML holding **27 URLs**.

## What the site does

Someone arrives with a business and no idea how to advertise it. They type what they sell, the tool researches keywords, proposes audiences, drafts copy, and hands back a campaign they can edit. Runs are paid for in credits, which is why the first-run experience matters commercially as well as technically: the person deciding whether to buy is watching the page.

The stack is Nuxt on Cloudflare Pages for the front end, Hapi and MongoDB behind an API on Render, with OpenAI doing the generation.

## What I measured

Measured against the live site on **2026-12-10**: five server timings and a real browser pass for weight and layout shift. The two API rows are from the 8 December pass and are labelled as such — nothing in this table is a number I did not take.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.131s – 0.332s, median **0.142s** | The server answers quickly |
| Page source | 30,455 bytes | Content arrives server-rendered, not as an empty shell |
| Became interactive | **439 ms** to DOM ready | Fast to the point where it responds |
| Fully loaded | **900 ms** | Under a second after the last resource |
| Requests | 44 | Files fetched (61 on 8 December; cached chunks now get reused) |
| Total transfer | **5,600 KB** | The real weight of the visit |
| Of which one icon font | **5,272 KB (94%)** | A single file, for icons |
| Of which JavaScript | 227 KB | The application |
| Of which images | **0 KB** | There are no images |
| Layout shift (CLS) | **0.0191** | Good — almost nothing moves |
| hreflang | `x-default`, `en`, `es`, `am` | Three languages declared in the HTML — verified again on 10 December |
| `/sitemap.xml` | **307 → `/sitemap_index.xml`** | Fixed on 10 December: it served the page HTML until then |
| `/robots.txt` | text/plain, 175 bytes, points at the index | Fixed on 10 December |
| `/sitemap_index.xml` | XML, **3 child sitemaps**, **27 URLs** | 13 en · 7 es · 7 am — all served |
| Content security policy | **absent** | Nothing constrains which scripts may run |
| Forced-HTTPS header | **absent** | No instruction to always use HTTPS |
| API, first request after idle *(8 Dec)* | **42.8 seconds** | The backend was asleep |
| API, second request *(8 Dec)* | **0.63 seconds** | Awake |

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

Internationalisation is real rather than claimed: `x-default`, `en`, `es` and `am` are declared in the HTML,
each language has its own sitemap in the index (13, 7 and 7 URLs — 27 in total), and the markup is
server-rendered in all three. Hreflang and the generated index are the hard parts, and both are right.

What briefly did not hold was the delivery: on the 10 December morning pass the index and its children were
reachable only at their raw paths, while `/sitemap.xml` and `/robots.txt` served the page itself. That is fixed
the same day — the files are now emitted, and all four answers are the files they claim to be.

Layout is stable — `0.0191` — and there are no images, so there is no alt-text debt to inherit.

## What it cost

Deferring the icon font's size to a raised cache limit kept the product working and kept the delivery pipeline green. The cost did not disappear; it moved to the visitor's download, where it stayed invisible because nothing fails when a page is heavy, it only feels slow on a phone.

The same shape applies to the API. Accepting a cold start is a reasonable cost decision; not designing the first thirty seconds around it is where the cost becomes a customer's.

## What is still wrong

- **5.2 MB icon font, 94% of page weight.** Fix: subset to the glyphs in use, or move to inline SVG for the handful of symbols on the marketing pages.
- **42-second cold start on the API.** Fix: a warm-up state in the UI that names what is happening, or an always-on instance if the traffic justifies it.
- **No content security policy and no forced-HTTPS header.** Fix: the same deny-by-default policy the other projects use — a header, not a refactor.
- ~~**`/robots.txt` and `/sitemap.xml` return the page HTML with a 200.**~~ Fixed on 10 December 2026 by
  emitting the crawl files; the same change turned unknown paths from a 200 into a real 404.
- **`/sitemap.xml` 307s to `/sitemap_index.xml`, and `/login` 308s to `/login/`.** Fix: serve the canonical form directly. Robots already points at the index, so discovery works; the redirects are one wasted hop each, not a defect that hides the site.
- **No first-party analytics on the marketing pages**, so the conversion rate of this page is unknown rather than bad. That is a measurement gap, not a design one.

## If you are not technical

The site itself is quick — it appears in a fraction of a second and settles immediately. The problem is what it brings with it: a single file of icon pictures weighing over five megabytes, because the whole catalogue of icons was shipped to show about fifteen of them. On office wifi nobody notices. On a phone on a train, that is the difference between a page and a blank screen.

The other issue is the engine behind it. After sitting idle, the first request takes about forty seconds to wake up. That is a hosting choice, not a mistake, but the page should say so instead of leaving the first visitor of the day staring at a spinner wondering whether the product is broken.

---

**Related:** The cost nobody looked at is the theme here. [Dice Arena](/work/dice-arena) ships 12 MB of 3D models on a page that draws its characters in markup — a larger number with the same cause: nobody weighed the thing that was not the code.
