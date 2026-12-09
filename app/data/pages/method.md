# How every number on this site is taken

This portfolio makes a specific claim: that the numbers in each case study were measured against the live
site rather than remembered from a build log. This page is how that claim is kept honest — what is measured,
what deliberately is not, and where the method's own edges are.

If you only read one line: **every figure is dated, taken from the deployed site, and re-checked at least
twice before it is published.**

## The two passes

Every measurement runs two independent passes, because they see different things.

**The server pass** asks the site five times in a row, exactly as a stranger's browser would, and records the
status code, time to first byte, the size of the HTML itself, and every response header. Repeating it five
times is not thoroughness for its own sake: a single request can be lucky. The number published is the
**median** of the five, alongside the range, so a wide spread is visible rather than hidden.

It then checks the parts of a site that a browser never shows you — `/robots.txt`, `/sitemap.xml`, the
number of URLs the sitemap declares, and whether a directory URL answers with a redirect before it answers
with a page.

A separate sweep hunts one specific defect class across every site: **placeholder origins**. A statically
generated page has no incoming request, so any absolute URL built from "the current request" resolves to a
build-time placeholder — which is how Shop Tulu's sitemap came to advertise `https://localhost:3000` on all
ten of its URLs. The sweep reads sitemaps, canonicals, `og:url` and hreflang alternates on every site and
reports any that point somewhere other than the site itself. It was found by accident once; it is checked by
rule now.

**The browser pass** loads the page twice in a fresh profile each time and records what the reader actually
pays: total transfer, how much of it is JavaScript, CSS and images, how long until the page is interactive,
and cumulative layout shift.

## Which number wins when the two runs disagree

They disagree often. The rule is decided per metric, by what the metric means:

| Metric | Rule | Why |
|---|---|---|
| Layout shift (CLS) | **worst of the runs** | A published claim should never be the lucky run. If one visitor in ten gets the janky version, that is the real number |
| Transfer size, request count | **worst of the runs** | Understating weight flatters the site for no honest reason |
| Time to interactive, load | **median of the runs** | Timing noise is symmetric — it inflates and deflates — so the median is the fair summary |

A wide spread between runs is treated as a **finding in its own right**, not noise to average away. When
`skilled-trades` measured 65 requests on one run and 59 on another, the difference was not measurement
error: it was a cached shell serving six fewer files. That is a fact about the site worth writing down.

## What is deliberately not measured

- **LCP.** The buffered entry is frequently absent in headless Chrome, and a number borrowed from a different
  tool would not be the same measurement. An absent metric is better than a substituted one.
- **Core Web Vitals field data.** Real-user data is not available for sites this small; inventing a proxy
  would be worse than saying so.
- **Any Lighthouse score.** A single synthetic score hides the specific defect. Every case study names the
  defect instead.

## Where this method is weak

Stated openly, because a method page that only lists strengths is marketing:

1. **One network location.** Every request comes from the same machine, so distances are not representative
   of a visitor in another continent.
2. **No mobile throttling.** Numbers are unthrottled. A phone on a slow connection will see worse, and the
   case studies say so where it matters.
3. **Headless Chrome is not a phone.** Layout shift and interactivity are measured on a desktop engine.
4. **The CDN's cache state varies.** A warm edge can serve a smaller page than a cold one; this is why runs
   are repeated and ranges are reported.
5. **Layout shift is not deterministic.** The same page can measure 0.0204 and 0.0284 minutes apart. The worst
   run is published, and the variation is recorded.
6. **Small samples.** Two browser runs and five server requests are enough to catch a 5 MB font and a
   `localhost` sitemap. They are not enough to prove a percentile.

## Reproducing it

The probe is a script in the repository, not a service. Any of these numbers can be re-taken:

```bash
npm run measure                 # every live project, one table
npm run measure -- shop-tulu    # one project, full JSON to .measure/<slug>.json
```

The JSON keeps every run separately, so a divergence between runs stays visible instead of being averaged
into a single comfortable figure.

## What this is for

A case study that says "I made the site faster" is unverifiable and therefore worth nothing. A case study
that says "the homepage took 0.69 seconds to start answering because one header told every cache to keep
nothing, here is the header, here is the command that shows it, and here is what I have not fixed yet" can be
checked by anyone with a terminal — including by me, in six months, when memory has had time to improve the
story.
