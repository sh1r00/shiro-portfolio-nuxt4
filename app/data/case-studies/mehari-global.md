Mehari Global is a business-process-outsourcing site: the page a prospective client lands on before deciding whether to trust a team they will never meet in person. It is well hardened and badly behaved at the same time — the first visitor of the day waits **28.9 seconds** for it to appear on one pass and **18.7 seconds** on another, and when it does, the page moves under their cursor.

**The short version**

- A cold first request took **28.9 seconds** on 8 December and **18.7 seconds** on 10 December. Warm, the
  server answers in 0.25–0.46 s.
- Layout shift measured **0.2395** on the latest pass — past the 0.25 mark that browsers classify as poor on
  the earlier one, and the worst in this portfolio either way.
- Security is genuinely complete: content policy, one-year HTTPS enforcement, framing restricted, referrer suppressed.
- Weight is not its problem: **594 KB** across 51 requests, with **433 KB of that CSS**.
- Internationalisation is real: three `hreflang` alternates and **18 URLs** in the sitemap.

**Re-measured** on 8 December with a two-run probe: Layout shift re-measured at **0.2395** (published: 0.2794) — still far past the 0.1 failure line, and still the worst in this portfolio. The cold start was not reproduced on that pass; the instance answered in 0.414189 s because it was already warm.

**Re-measured 2026-12-10, and the cold start reproduced.** Five server probes gave a median of **0.343 s** and a
worst case of **18.736 s** — the sleeping instance, caught in the act on one of five attempts. That makes the
28.9-second figure from 8 December a range rather than an outlier: the wake-up is real, it is variable, and it
lands on whichever visitor is first. Layout shift stayed at its bad value (**0.2395**, 0.2363 on the better of
the two runs). The hardening is unchanged and still complete; the one thing missing from the response is a
**`cache-control` directive**, so the HTML is re-fetched from the origin on every visit.

## What the site does

A company with support or back-office work to offload arrives here to judge whether this team is credible. BPO sales is trust-first: the visitor is deciding whether to hand over operations, so the first ten seconds are doing most of the selling.

The site runs on Render behind Cloudflare, server-rendered.

## What I measured

Measured against the live site on **2026-12-10**; the 8 December figures are kept in the third column where
they moved.

| Check | Result | What it means in plain words |
|---|---|---|
| Reply, five attempts | 200 each time | The site was up |
| Time to first byte | 0.251s – **18.736s**, median **0.343s** | One of five probes hit the sleeping instance |
| Cold first request *(8 Dec)* | 200 after **28.9 s** | The server had to wake up |
| Warm requests *(8 Dec)* | 0.43 s, then 0.29 s | Awake, it is fast |
| Became interactive | **1,131 ms** DOM ready, 1,441 ms wall clock | When the page could respond |
| Fully loaded | **1,300 ms** | When the last resource landed |
| Requests | 51 | Files fetched |
| Total transfer | **594 KB** | Unremarkable — weight is not this page's problem |
| Of which CSS | 433 KB | Three quarters of the transfer |
| Layout shift (CLS) | **0.2395** | The page rearranges itself while you read (0.2794 on 8 December) |
| Content security policy | present | Scripts constrained |
| HTTPS enforcement | 1 year, subdomains | Browsers told to refuse plain HTTP |
| Framing | `SAMEORIGIN` | Embedding restricted to itself |
| Referrer | `no-referrer` | Nothing leaks to third parties |
| Cache directive | **absent** | The HTML is re-fetched from the origin every visit |
| hreflang | 3 alternates | Three languages declared |
| Sitemap | **18 URLs** | Complete crawl surface |

## Twenty-nine seconds, then a page that moves

Two facts sit next to each other here and they are related.

The **28.9-second first response** — and the **18.7-second** one measured two days later — is a cold start: the app sleeps when idle and boots on demand. On a paid plan that is a cost decision; on a free or starter plan it is the default. The trap is that it only happens to the first visitor — the one who has no reason yet to wait. Everyone testing the site sees 0.4 seconds and concludes it is fine.

The **0.2794 layout shift** is what happens after it loads: content arrives and pushes what is already on screen. At this level it is not a subtle jitter — headings move, buttons move, and the reader loses their place. For a trust product, a page that fumbles in your hands is expensive in a way no metric captures.

Both are fixable and neither requires a redesign: a warm-up state or an always-on instance for the first, reserved space (`width`/`height`, aspect-ratio boxes, `font-display`) for the second.

## What is genuinely strong

The hardening here is the most complete of the eight in this portfolio, and it is complete rather than nominal: a content policy, a year of enforced HTTPS including subdomains, framing limited to the same origin, and a referrer policy that suppresses leakage. Three languages are declared with real alternates, and the sitemap lists 18 URLs.

Someone took security and internationalisation seriously on this build. That is why the two behavioural defects stand out — this is not a neglected site.

## What it cost

Server-rendering the BPO content is the right call: the text that sells the service is in the HTML before any script runs, which is why it is findable and why it appears quickly once the instance is awake.

The cost is paid in weight and in client-side assembly — 593 KB and 50 requests to render a page of text and imagery.

## The fix, concretely

Layout shift is reserved space. The browser has to know how tall an image will be before the image arrives,
otherwise it guesses, renders text, and then jumps when the real dimensions land. Two attributes stop it:

```html
<img src="/hero.webp" width="1200" height="630" alt="" loading="eager" fetchpriority="high">
```

The cold start is a hosting property, not a code bug — a sleeping instance cannot be fixed in CSS. What code
can do is make the wake-up happen before a visitor arrives:

```bash
# every 10 minutes, from any scheduler: keep the instance warm during business hours
curl -fsS https://meti-site.onrender.com/ > /dev/null && echo "warm"
```

Skip the code if you like: reserve the space, and wake the server before the visitor does.

## What is still wrong

- **28.9-second cold start.** Fix: a warm-up state that names what is happening, or an instance that does not sleep. Measure the *first* request of the day, not the second.
- **CLS 0.2794.** Fix: reserve space for media and fonts. This is the single highest-value change on the site.
- **433 KB of CSS and no cache directive.** Fix: the CSS is the single largest transfer here and the only one worth trimming; a `cache-control` header would stop the HTML being re-fetched from the origin on every visit.
- **Framing at `SAMEORIGIN`.** Fix: `DENY` unless there is a deliberate partner embed.

## If you are not technical

Imagine calling a company and being put on hold for half a minute before anyone speaks. That is what the first visitor of each day experiences, because the site's server goes to sleep when nobody is using it.

Then, once the page appears, it keeps shuffling — text and buttons shifting around while you try to read, which feels careless even though nothing is broken. Both are fixable, and the second one is the cheaper of the two.
