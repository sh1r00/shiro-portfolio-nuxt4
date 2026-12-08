Most security claims on the web cannot be checked by the person reading them. These four can, in one command, from anywhere.

    curl -sI https://example.com | grep -iE "content-security-policy|strict-transport-security|x-frame-options|referrer-policy"

## What each one does

**Content-Security-Policy** says which scripts may run. A deny-by-default policy means an injected script cannot execute even if it reaches the page. This is the one that actually limits damage.

**Strict-Transport-Security** tells browsers to refuse plain HTTP for a period. Without it, the first request of a session can still be downgraded.

**X-Frame-Options** (or CSP's `frame-ancestors`) stops your site being embedded in someone else's page as a clickjacking surface.

**Referrer-Policy** controls how much of your URL leaks to third parties when a visitor follows a link out.

## The awkward part

A site that looks professional can be missing all four. We found one this month and the cause was not laziness: the headers had been written, committed, and **never deployed** — the live build was eleven days older than the code. [Dice Arena's case study](/work/dice-arena).

So the check is two-part. Confirm the headers exist on the live response, and confirm the deployed build is current. The first is a curl; the second is a deploy log.

## What "present" should look like

A policy starting with `default-src 'none'` and then listing exactly what is allowed. Not `unsafe-eval`, not a wildcard, and not absent.

If a site cannot show you these in five seconds, that is your answer.
