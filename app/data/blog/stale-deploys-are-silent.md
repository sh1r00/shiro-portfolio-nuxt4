The most dangerous thing about a stale deployment is that it works.

We audited a game site and reported four missing headers: content security policy, forced HTTPS, a cache directive and a sitemap. The obvious reading is carelessness.

It was not. Three of those four had been written and committed. The deployed build was **eleven days older than the repository**, and had never been replaced. [Full case study](/work/dice-arena).

Nothing errored. Nothing looked wrong. Visitors got a site that was simply less protected than its own code.

## Why this class of bug is invisible

- The build passes, because the old build did.
- The site loads, because it did.
- The repo looks healthy, because it is.
- Nobody compares "what is live" to "what is in main", because that comparison is nobody's job by default.

## Two checks that make it visible

**Check the live response, not the build output.** Headers, canonical URLs, the sitemap — verify them against production. A passing local build proves nothing about what is deployed.

**Make deployment automatic.** If a push to main deploys, drift cannot accumulate. If deployment is a manual step someone remembers, it will be forgotten during a busy week, which is exactly when the fix is needed.

## The uncomfortable generalisation

Every claim on your website is a claim about the last deploy, not about your codebase. "We take security seriously" is only true of the version people are loading.

If the deploy is manual, put one question in the release checklist: is the live site the same as main?
