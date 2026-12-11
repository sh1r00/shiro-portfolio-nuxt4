import tailwindcss from '@tailwindcss/vite'
// The blog's own data, so the prerender list cannot drift from the pages that exist.
import { readdirSync } from 'node:fs'
import { caseStudies } from './app/data/caseStudies'

// Blog routes come from the directory, not from a module: nuxt.config is evaluated by plain Node
// (nuxi prepare), which cannot import `?raw` markdown. Reading the folder also means a new post is
// prerendered automatically instead of requiring a second list to remember.
const BLOG_SLUGS = readdirSync('./app/data/blog')
  .filter((f) => f.endsWith('.md'))
  .map((f) => f.replace(/\.md$/, ''))
  .sort()

// One place for the canonical origin. og:image, og:url, i18n alternates, the sitemap and robots all
// read runtimeConfig.public.siteUrl, which is this value — overridable with NUXT_PUBLIC_SITE_URL.
// Launch day is then one environment variable, not a search-and-replace across four files that drift.
const SITE_URL = process.env.NUXT_PUBLIC_SITE_URL || 'https://shiro-portfolio.rasisg.workers.dev'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-01',
  modules: [
  '@pinia/nuxt',
  '@nuxtjs/i18n',
  '@vite-pwa/nuxt',
  'nuxt-security',
  ],
  css: ['~/assets/css/main.css'],
  // Auto-import app/components/{atoms,molecules,organisms} by filename only
  // (ABadge, OHeroSection, …) — without this the dir becomes a prefix
  // (OrganismsOHeroSection) and every section silently renders empty.
  components: [{ path: '~/components', pathPrefix: false }],
  vite: { plugins: [tailwindcss()] },
  i18n: {
    baseUrl: SITE_URL,
    strategy: 'prefix_except_default',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en', iso: 'en-US', name: 'English', file: 'en.json' },
      { code: 'es', language: 'es', iso: 'es-ES', name: 'Español', file: 'es.json' },
      { code: 'am', language: 'am', iso: 'am-ET', name: 'አማርኛ', file: 'am.json' },
    ],
    detectBrowserLanguage: false,
    lazy: true,
    langDir: 'locales',
  },
  security: {
    // Prerendered pages have no request, so nuxt-security cannot inject a nonce — and with
    // 'strict-dynamic' in script-src, host allowlisting is ignored too, so every inline script on a
    // prerendered page is blocked and hydration dies. Hashing them is the supported fix.
    // Prerendered pages are served as static assets, so their CSP is written into the generated
    // `.output/public/_headers` file — and Cloudflare rejects any line over 2000 characters. With 22
    // prerendered pages the per-page hash list pushed that line to 2005. `object-src 'none'` is
    // already implied by `default-src 'none'`, so it was the cheapest thing to drop.
    // Written out explicitly rather than inherited: `_headers` has a hard 2000-character line limit
    // and the hash list grows with every prerendered page. Two things pay for that headroom:
    //   - font-src/style-src keep `https:` because the site really does load Google Fonts (removing it
    //     blocked Inter and Material Symbols in production — verified, then reverted).
    //   - frame-ancestors was previously dropped on the belief that nuxt-security already sent
    //     `X-Frame-Options: DENY`. It sends `SAMEORIGIN`, and the live CSP carried `frame-ancestors 'self'`
    //     — i.e. the site could be framed by itself while the comment claimed it could not be framed at
    //     all. Both are now explicit: `'none'` in the policy, DENY on the header (`xFrameOptions`), which
    //     costs 23 characters here and keeps the second signal honest.
    // Ceiling if pages keep growing: serve HTML through the Worker so the CSP uses a runtime nonce
    // instead of a growing hash list. See TODO.md.
    headers: {
      xFrameOptions: 'DENY',
      contentSecurityPolicy: {
        'base-uri': ["'none'"],
        'frame-ancestors': ["'none'"],
        'font-src': ["'self'", 'https:', 'data:'],
        'form-action': ["'self'"],
        'img-src': ["'self'", 'data:'],
        'object-src': ["'none'"],
        'script-src-attr': ["'none'"],
        'style-src': ["'self'", 'https:', "'unsafe-inline'"],
        'script-src': ["'self'", "'unsafe-inline'", "'strict-dynamic'", "'nonce-{{nonce}}'"],
        'upgrade-insecure-requests': true,
      },
    },
    ssg: { hashScripts: true },
    // xssValidator breaks POST bodies (escapeHtml TypeError on any POST) — inputs are
    // validated server-side instead. csrf off: the admin session cookie is SameSite=lax,
    // which blocks cross-site POST (the primary CSRF vector for a single-user admin).
    xssValidator: false,
    csrf: false,
  },
  nitro: {
    prerender: {
      // true, not false: a green build that silently dropped every /work page is how a broken
      // backtick reached a deploy during this session.
      failOnError: true,
      // No crawling: from '/' it would pull pages that read the database, and freeze them at build
      // time. The list below is the English static set only — see TODO.md for the locale variants.
      crawlLinks: false,
      routes: [
        // Resolved 2026-12-08: /agent-skills used to 500 under this preset alone. Bisected to
        // MAgentSkillCard, and then to useShare() instantiating the toast Pinia store at setup — the only
        // prerendered route that touched a store. The store is now resolved inside share(), so this page
        // prerenders like the rest.
        '/agent-skills',
        '/blog',
        '/case-studies',
        '/hire',
        '/method',
        // Blog bodies are markdown files imported with ?raw, so they cannot break a template literal
        // the way the case-study bodies did — but they are prerendered for the same reason: they are
        // static prose and should not wait for a runtime.
        ...BLOG_SLUGS.map((slug) => `/blog/${slug}`),
        ...caseStudies.map((c) => `/work/${c.slug}`),
      ],
    },

    // @libsql/client ships a native/WASM libsql binding for `file:` mode — don't bundle it.
    externals: { external: ['@libsql/client', 'libsql'] },

    preset: 'cloudflare_module',

    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        name: 'shiro-portfolio',
        compatibility_date: '2025-07-01',
        // Prerendered routes are emitted as <route>/index.html, and Workers' default
        // "auto-trailing-slash" then 307s /route -> /route/ — so every URL in the sitemap would be a
        // redirect. Same defect documented in marketing-gen's handoff; drop the slash instead.
        assets: { html_handling: 'drop-trailing-slash' },
      },
    },
  },
  runtimeConfig: {
    adminSecret: '', // NUXT_ADMIN_SECRET (32+ chars) — session signing
    public: { baseUrl: '', siteUrl: SITE_URL },
  },
  app: {
    head: {
      meta: [
        // og:locale / og:locale:alternate come from useLocaleHead; these are the rest.
        { property: 'og:site_name', content: 'shiro' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: `${SITE_URL}/img/og-home.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'shiro — full-stack web development portfolio' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        // One mark across every site: SVG first (sharp at any size), PNG fallbacks for older
        // browsers and iOS home screens. The SVG is 7.4 KB and replaces the identicon favicon.
        { rel: 'icon', type: 'image/svg+xml', href: '/mark.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon-180.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap' },
      ],
    },
  },
  pwa: {
    registerType: 'autoUpdate',
    devOptions: { enabled: false },
    manifest: {
      name: 'shiro — Portfolio',
      short_name: 'shiro',
      description: 'shiro, where style meets function',
      theme_color: '#6C5CE7',
      background_color: '#ffffff',
      display: 'standalone',
      icons: [
        {
          src: 'icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: 'icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      // SSR has no precached index.html — a navigateFallback to "/" would throw
      // "non-precached-url" and blank the page. Disable navigation fallback so the
      // server renders every route; the SW only precaches static assets.
      navigateFallback: null,
      globPatterns: ['**/*.{js,css,png,svg,ico,webp,woff2}'],
    },
  },
})