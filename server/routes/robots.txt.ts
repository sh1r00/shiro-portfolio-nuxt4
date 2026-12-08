// robots.txt — allow the portfolio, keep the console out of the index.
// /workload is a live-status page that changes every 30s; crawling it adds nothing.
export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /workload',
    '',
    'Sitemap: https://shiro-portfolio-nuxt4.rasisg.workers.dev/sitemap.xml',
    '',
  ].join('\n')
})
