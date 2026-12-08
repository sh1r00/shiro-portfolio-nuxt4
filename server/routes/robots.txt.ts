// robots.txt — allow the portfolio, keep the console out of the index.
// /workload is a live-status page that changes every 30s; crawling it adds nothing.
export default defineEventHandler((event) => {
  const origin = useRuntimeConfig(event).public.siteUrl as string
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /workload',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
})
