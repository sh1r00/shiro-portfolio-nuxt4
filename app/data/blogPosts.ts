import type { BlogPost } from '~/types/blog'
import content from './content.generated.json'

// Bodies come from app/data/blog/*.md via `npm run content`. Markdown files, not template literals:
// a stray backtick in a TS literal breaks the page at render time while tsc still passes.

export const blogPosts: BlogPost[] = [
  {
    slug: 'page-speed-is-two-numbers',
    title: 'Page speed is two numbers, not one',
    description: 'Server response time and browser work are different problems with different fixes. Most audits confuse them.',
    date: '2026-12-08',
    tags: ['performance'],
    readingMinutes: 1,
    body: content.blog['page-speed-is-two-numbers'],
  },
  {
    slug: 'one-header-cost-a-second',
    title: 'One header cost a second',
    description: 'A single caching directive was worth more than every other optimisation on the page.',
    date: '2026-12-08',
    tags: ['performance', 'caching'],
    readingMinutes: 1,
    body: content.blog['one-header-cost-a-second'],
  },
  {
    slug: 'the-redirect-nobody-sees',
    title: 'The redirect nobody sees',
    description: 'Trailing-slash redirects are invisible in a browser and expensive in a sitemap.',
    date: '2026-12-08',
    tags: ['seo', 'technical'],
    readingMinutes: 1,
    body: content.blog['the-redirect-nobody-sees'],
  },
  {
    slug: 'the-sitemap-you-actually-need',
    title: 'The sitemap you actually need',
    description: 'Eight linked pages and a one-URL sitemap is the difference between findable and lucky.',
    date: '2026-12-08',
    tags: ['seo'],
    readingMinutes: 1,
    body: content.blog['the-sitemap-you-actually-need'],
  },
  {
    slug: 'where-the-weight-goes',
    title: 'Where the weight actually goes',
    description: 'Four out of five bytes on a typical storefront are images. Measure before you optimise.',
    date: '2026-12-08',
    tags: ['performance', 'images'],
    readingMinutes: 1,
    body: content.blog['where-the-weight-goes'],
  },
  {
    slug: 'layout-shift-explained',
    title: 'Layout shift, explained without the jargon',
    description: 'Why pages jump while loading, and the two attributes that fix most of it.',
    date: '2026-12-08',
    tags: ['performance', 'ux'],
    readingMinutes: 1,
    body: content.blog['layout-shift-explained'],
  },
  {
    slug: 'headers-you-can-verify',
    title: 'Security headers you can verify in one command',
    description: 'Most security claims are unverifiable. These four are not.',
    date: '2026-12-08',
    tags: ['security'],
    readingMinutes: 1,
    body: content.blog['headers-you-can-verify'],
  },
  {
    slug: 'stale-deploys-are-silent',
    title: 'Stale deployments are silent',
    description: 'A live site can be weeks behind its own repository and nothing will error.',
    date: '2026-12-08',
    tags: ['process', 'security'],
    readingMinutes: 1,
    body: content.blog['stale-deploys-are-silent'],
  },
  {
    slug: 'local-seo-for-service-businesses',
    title: 'Local SEO for service businesses that hate SEO',
    description: 'What moves the needle for a plumber or a clinic, and what wastes money.',
    date: '2026-12-08',
    tags: ['seo', 'local'],
    readingMinutes: 1,
    body: content.blog['local-seo-for-service-businesses'],
  },
  {
    slug: 'internal-links-are-free-traffic',
    title: 'Internal links are the cheapest traffic you own',
    description: 'Most small sites have ten orphan pages. A twenty-minute pass fixes it.',
    date: '2026-12-08',
    tags: ['seo', 'content'],
    readingMinutes: 1,
    body: content.blog['internal-links-are-free-traffic'],
  },
  {
    slug: 'ssr-or-spa',
    title: 'Server-rendered or client-rendered? Ask one question',
    description: 'The right answer depends on what has to be findable, not on taste.',
    date: '2026-12-08',
    tags: ['architecture'],
    readingMinutes: 1,
    body: content.blog['ssr-or-spa'],
  },
  {
    slug: 'how-to-brief-a-web-developer',
    title: 'How to brief a web developer so you got what you wanted',
    description: 'The four sentences that prevent most disputes, and the four terms to agree in writing.',
    date: '2026-12-08',
    tags: ['business'],
    readingMinutes: 1,
    body: content.blog['how-to-brief-a-web-developer'],
  },
]

export function blogPostBySlug(slug: string) {
  return blogPosts.find((p) => p.slug === slug)
}
