A sitemap is the least glamorous file on a website and one of the highest-leverage. It is also the one most likely to be stale, empty or lying.

We measured a storefront with eight customer-facing pages — about, services, returns, contact, terms, privacy, help, search — and a sitemap containing **one URL**: the homepage.

Nothing was broken. Every page was reachable by following links. But a sitemap is the difference between "search engines may find these" and "search engines have been told these exist". [Shop Tulu's case study](/work/shop-tulu) shows the rest of that audit.

## What good looks like

- Every page you want indexed, and no page you do not.
- Generated from the same list the site renders from, so it cannot drift.
- Absolute URLs, with the canonical host.
- Referenced from `robots.txt` so it is found without being submitted by hand.

The failure mode is always the same: the sitemap is written once, by hand, and then the site grows.

## What does not belong in it

Pages that are deliberately `noindex` should not be listed. A share-redirect page, an admin console, a thank-you screen — listing a URL while telling search engines not to index it is a contradiction, and it wastes crawl budget.

One of our own share links did exactly that until we removed it.

## The check

Two commands:

    curl -s https://example.com/sitemap.xml | grep -c "<loc>"
    curl -s https://example.com/robots.txt | grep -i sitemap

The first tells you how many pages you are claiming. The second tells you whether anything knows the sitemap exists. If those numbers disagree with the site's actual page count, you have found free traffic.
