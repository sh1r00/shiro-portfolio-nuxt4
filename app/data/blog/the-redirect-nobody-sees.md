There is a class of defect that browsers hide completely, and it survives for months because nothing looks wrong.

Visit `/methodology/` on a site that serves `/methodology` and the browser follows a redirect in milliseconds. The page appears. Nobody notices.

Ask the server directly and it is obvious:

    curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://example.com/methodology/

    308 https://example.com/methodology

Two found in one week, on two different projects, in opposite directions — a directory URL redirecting to its slash-less form, and a page URL redirecting to its slash-full form.

## Why it matters

A redirect is not free. It costs a round trip, it splits signals for search engines, and it makes every URL you put in a sitemap, an email or a proposal technically wrong.

It also shows up in exactly the places you are least likely to check by hand: the sitemap generator, the canonical tag, the link preview card.

## How to find them

One command per URL you care about:

    for p in / /about /pricing /blog; do
      curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "https://example.com$p"
    done

Anything that answers with a 3xx is a URL you are advertising that immediately redirects.

## The fix

Serve the canonical form directly instead of redirecting to it. On Cloudflare Workers that is one setting for static assets:

    { "assets": { "html_handling": "drop-trailing-slash" } }

That single line turned every 307 on our own site into a 200.
