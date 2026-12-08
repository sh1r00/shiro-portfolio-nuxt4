Server-rendered or client-rendered is usually argued as a matter of taste. It is not. It is a question about what has to be findable.

**If it must be found, shared or read before JavaScript runs, it has to be in the HTML.**

That is the whole rule. Everything else is trade-offs.

## What the numbers look like

A client-rendered storefront served **4,712 bytes** of HTML — a shell. Fast to deliver, and empty until the browser does the work. It loaded 1.63 MB to fill that shell.

A server-rendered game served **29,317 bytes** with the roster already in it. Slower first byte, but the content existed before any script ran.

Neither is wrong. They answer different questions: one optimises for an app that behaves like an app, the other for content that must be indexed.

## The decision rule

- Public pages, product pages, articles, anything you would share on a messaging app → **server-rendered or statically generated**.
- Screens behind a login, dashboards, interactive tools → client-rendered is fine.

Most sites are both, and should be. Static where it counts, interactive where it helps.

## The check nobody runs

View the page source, not the rendered page. Ctrl-U, not devtools. If the important words are not there, a crawler, a link preview and a screen reader in a hurry will not see them either.

That single habit catches more SEO problems than any tool.
