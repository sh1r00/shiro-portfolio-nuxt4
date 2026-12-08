The fastest performance win we have shipped this year was one line of configuration, and it is worth understanding because almost every site has the same opportunity.

Every page can tell the caches between it and the visitor how long a copy may be kept. That instruction lives in a response header called `Cache-Control`.

One research site we measured was sending this:

    Cache-Control: no-store

Which means: keep nothing, ever. Every visit rebuilt the page from scratch. Time to first byte was **0.69 seconds** on a page that could have been served almost instantly.

The same site's calculator pages were sending something much healthier:

    Cache-Control: public, max-age=0, s-maxage=30, stale-while-revalidate=120

Thirty seconds of shared caching, with a two-minute window where an old copy is served while a fresh one is fetched. [The YieldGrid case study](/work/yieldgrid-research) has the full measurement.

## The trap

Caching is a per-page decision, not a site-wide switch. A page showing a visitor's own account details must not be cached publicly. A public landing page absolutely should be.

Most sites set one global default and never revisit it, which is how a homepage ends up uncacheable while the calculator gets the sensible policy.

## What to do

Ask your developer one question: "what is the cache directive on the pages we want to be fast?" If the answer is `no-store`, that is not a security posture, it is an accident.

If the page carries a per-request security token — a nonce — then it genuinely must not be shared, and `private, max-age=0, must-revalidate` is the honest directive. That is the exception, not the rule.
