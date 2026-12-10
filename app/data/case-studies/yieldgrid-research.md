YieldGrid Research is a betting-analysis site. It shows live market prices, four free calculators and a closing-line-value tracker, and its editorial rule is that it publishes the method instead of picks — no tipsters, no "sure things".

That rule is the reason this case study exists. If a site is going to tell readers how to judge a market, the site itself should be judged the same way: with numbers taken from the outside, not from memory.

**The short version**

- The homepage took **0.588 seconds** to start answering, with caching explicitly switched off.
- The cause was one response header telling every cache to keep nothing.
- The security setup was already strong, and verifiable in a single command.
- A directory URL answered with a redirect before it answered with a page — invisible in a browser, obvious in a terminal.
- Three of those findings are still open, and this page says so.

**Re-measured** on 8 December with a two-run probe: median time to first byte **0.636926 s** (published: 0.69 s); the sitemap still declares 302 URLs.

**Re-measured 2026-12-10, and the open items are still open.** Median TTFB **0.588 s** — a little better each
pass, still the slowest first byte in this portfolio, and still explained by `no-store`. `/methodology/` still
answers **307**. The sitemap still declares 302 URLs. Two things are different: the homepage has grown from
**122,717 to 138,769 bytes**, and the pass counted **114 requests** across the three pages it renders, which is
more than any other site here. One accessibility finding also surfaced — of the three images on the homepage,
**one has no `alt` attribute**.

## What the site does

Someone opens YieldGrid to answer a question about a match: what are the prices, what does the implied margin look like once the bookmaker's cut is removed, and is the price moving in a way that suggests money is arriving on one side. The site answers that with live data and four calculators rather than an opinion.

The audience is split. Some readers are quantitative and want the method. Most are not, and need the result in one line. A site that serves only the first group is a spreadsheet with a colour scheme.

## What I measured

Everything below was taken against the live site on **2026-12-10**, not from the build. I checked the response five times in a row so I would not quote a lucky run.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.279s – 0.822s, median **0.588s** | How long before anything starts arriving |
| Homepage size | **138,769 bytes** | The page's own weight, before images (122,717 on 8 December) |
| Requests | 114 | Files fetched — the most in this portfolio |
| Total transfer | 525 KB | Of which 215 KB JavaScript, 220 KB CSS |
| Layout shift (CLS) | **0** | Nothing moves at all |
| Images | 3, **one without `alt`** | Screen readers get nothing for one image |
| Homepage caching | no-store | Every visitor gets a freshly built page; no cache may keep a copy |
| Tool page caching | s-maxage=30 | Tool pages may be kept for 30 seconds at the edge |
| Security headers | CSP default-src 'none' | The page may only load what is explicitly allowed |
| Sitemap | 302 URLs, HTTP 200 | Search engines can discover every page |
| Directory URL | 307 redirect | /methodology/ bounces to /methodology before rendering |

## The interesting defect is invisible in a browser

A directory URL on this site answers with a redirect before it answers with content. Nobody would notice, because the browser follows it in milliseconds and the page simply appears.

It shows up only when you ask the server directly — which is exactly what you do before putting that URL in a sitemap, an email or a sales deck. I had written the fix for this into a different project a week earlier, then found it still present here. That is the whole argument for measuring instead of remembering.

## Caching is a per-page decision, and the homepage made the wrong one

The tool pages carry a sensible edge policy: thirty seconds of shared caching, plus a two-minute window where a stale copy is served while a fresh one is fetched. The homepage opts out entirely.

No-store tells every cache in the chain to keep nothing, so each visit builds 138,769 bytes from scratch — and a 0.588-second median is the honest cost of that choice. It is a single header, and it sits on the page most likely to be opened from a link somebody shared, which is the page where caching would have mattered most.

## The header, concretely

If you are technical, this is the entire change — two lines, one of which is the problem:

```
# what the homepage sends today
Cache-Control: no-store

# what its calculator pages already send (and what the homepage should send)
Cache-Control: public, max-age=0, s-maxage=30, stale-while-revalidate=120
```

Everything else on this page is context for that pair of lines. If you are not technical, the section
above is the whole story and you can skip to what is still wrong.
## What is genuinely strong

The security posture is not a default, it is a set of decisions: a content policy that denies everything and allowlists exactly what runs, a year of forced HTTPS including subdomains, cross-origin isolation pinned to same-origin, framing denied outright.

That combination is rare on a small research site and — unlike most security claims — it is verifiable in one command, which is the only kind worth making. The crawl surface is equally explicit: 302 URLs in the sitemap and a robots file, both served from the apex.

## What it cost

Per-page caching means the same site can be instant on a calculator and uncacheable on the front page. That is not a bug, it is a decision — but it only holds if someone keeps deciding, per route, instead of setting one global default and forgetting it.

Denying everything in the content policy also means every third-party script needs an explicit entry. That is more work per integration, and it is why several scripts are inline rather than external: inlining avoided a second allowlist entry at the cost of a larger HTML document.

## What is still wrong

- The homepage still sends no-store. This is the single largest performance win available and it is one line.
- The directory URL still redirects. Cheap to fix, embarrassing to leave.
- Seven of the eight script tags are inline. That is a trade-off with the content policy, not a free win, and it deserves a decision rather than an accident.
- **One of the three homepage images has no `alt` attribute.** Small, and the only accessibility defect a probe found across all eight sites.

Publishing the open list is the point. A case study that shows only finished work is a brochure — and this site's own rule is to show the method.

## If you are not technical

Think of the homepage as a restaurant that cooks every dish from scratch while the customer waits, even when the same dish was cooked two minutes ago and is still warm. The fix is a note on the counter saying "you may keep this for thirty seconds". The site already writes that note for its calculators and forgot it on the front page.

Nothing is broken and nothing is unsafe. It is simply slower than it needs to be, and slower exactly where a new visitor first arrives.

---

**Related:** Caching is decided per page here; [Shop Tulu](/work/shop-tulu) decided it per build and hit a service-worker size limit, then raised the limit instead of the weight. Same question, two wrong answers.
