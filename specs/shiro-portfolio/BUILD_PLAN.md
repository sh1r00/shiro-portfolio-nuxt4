# shiro-portfolio — BUILD_PLAN

> Living plan. EXTEND with status checkpoints + deltas; never rewrite from scratch.

## Baseline (already present)
- [x] Nuxt 4 SSG + modules (Pinia, i18n, PWA, security, SEO, Tailwind v4)
- [x] M3 token pipeline (`scripts/generate-theme.mjs` → `material-tokens.css`)
- [x] 3 locales (en/es/am) with translations
- [x] M3 atomic component scaffold (7 atoms, 2 molecules, 8 organisms)
- [x] Dark mode (Pinia + cookie)
- [x] Deployed to Netlify (`shiro-portfolio-sh1r00.netlify.app`)

## ⚠️ Drift — cleanup deltas

### Phase 1 — Atomic refactor (wire the organisms into the page) · ✅
- [x] `index.vue` is now a thin composer of `OHeroSection`, `OStatsSection`, `OSkillsSection`,
      `OWorksSection`, `OScreenshotsCarousel`, `OAboutSection`, `OContactSection`.
- [x] `MLanguageSwitcher` (defined) used — via `ONavbar`.
- [x] `MProjectCard` (defined) used — via `OWorksSection`.

### Phase 2 — Wire up i18n (remove hardcoded English) · ✅
- [x] All strings now `$t()`-driven through the organisms.
- [x] `<html lang>` driven dynamically from `locale` (in `index.vue` `useHead`).
- [x] Drift reconciled: organisms use the 8 canonical skills matching `en.json`.

### Phase 3 — i18n config safety · ✅
- [x] `detectBrowserLanguage: false` (removed the `alwaysRedirect: false` landmine).
- [x] `trailingSlash` left at Nuxt 4 default (`true`).

### Phase 4 — Missing contact section · ✅
- [x] `OContactSection` wired into `index.vue`; `contact.*` keys present in en/es/am.

### Phase 5 — SEO
- [ ] Add `useLocaleHead({ seo: true })` for per-locale `canonical` + `hreflang`.
  - **Attempted, not delivered — measured 2026-12-12.** The call exists in `app/app.vue`,
    `app/pages/index.vue` and `app/pages/agent-skills.vue`, but the emitted HTML only carries
    `canonical` on `/agent-skills` and `/blog`; `/hire`, `/case-studies` and `/method` have **none**, and
    `hreflang` appears on `/agent-skills` alone (en/es/am/x-default). A global call is evidently not
    enough — see the status checkpoint and TODO.md item 12.

### Phase 6 — Content as data
- [ ] Extract skills/templates/projects/screenshots arrays into a single content module (or Nuxt Content).
  - **Partly done.** `app/data/` now holds `case-studies.json` (+ `case-studies/*.md`), `blogPosts.ts`,
    `agentSkills.json`, `hireProof.ts`, `image-variants.json`, `content.generated.json`. The one array
    still inline is `OSkillsSection.vue`'s 8 `{ key, icon }` pairs — a presentational map whose labels
    already come from `skills.*` locale keys, so it is defensible as-is.

### Phase 7 — Full atom composition (in progress)
- [x] `MProjectCard` → `AImage` + `ABadge`; `OStatsSection`/`OSkillsSection` → `ACard`;
      `OContactSection`/`OHeroSection`/`OAboutSection` → `AButton`.
- [ ] Convert headings/paragraphs to `AText` and emoji to `AIcon` (visual-regression risk — do carefully).
  - **Half done.** Emoji → `AIcon` landed in Phase 10 across `OStatsSection`, `OSkillsSection`,
    `MProjectCard`, `OFooter`, `ONavbar` and the admin layout. `AText.vue` exists but is imported
    **nowhere** — the headings/paragraphs half was never started.

### Phase 8 — Database + admin (libSQL-backed works + footer gear admin) · ✅
- [x] SSG → SSR (`nuxt build`; `netlify.toml` uses `npm run build`, Nitro `netlify` preset).
- [x] libSQL data layer (`server/utils/db.ts`): Turso `libsql://` (prod) / local `file:` (dev); auto-creates the DB dir.
- [x] Tables + seed: `portfolio_items` (title/url/thumbnail/kind/sort_order), `admin_users`, `contact_inquiries` — seeded from the old hardcoded arrays.
- [x] Public `GET /api/works` → `useWorks()` feeds `OWorksSection` (was hardcoded).
- [x] Admin auth: bcrypt + h3 signed session (`NUXT_ADMIN_SECRET`), per-username lockout, `requireAdmin` guard.
- [x] Admin UI: footer gear icon → `/admin/login` → `layouts/admin.vue` + `OAdminItems` CRUD + inquiries list.
- [x] Contact form → real `POST /api/contact` (was a silent no-op).
- [x] Toast system (`stores/toast.ts` + `OToast`/`MToast`) for loud error visibility.
- **Verify:** `npm run build` clean; runtime smoke test passed (seed 4 live + 12 templates → session 401 → login ok).

### Phase 9 — Admin thumbnail upload (public/uploads + path in DB) · ✅
- [x] `POST /api/admin/upload` — multipart → `public/uploads/` (png/jpg/webp/svg/gif, ≤2MB), returns `/uploads/<name>`.
- [x] `server/routes/uploads/[...path].get.ts` — serves runtime uploads (Nitro only serves build-time `public/`), with path-traversal guard.
- [x] `OAdminItems` — file input (upload → auto-fill `thumbnail` path) + live preview; path persists to `portfolio_items.thumbnail`.
- [x] `public/uploads/` gitignored (user data, not source).
- **Verify:** `npm run build` clean; smoke test (login → upload → 200 image/png → traversal 404) passed.

### Phase 10 — R2 uploads + tests + SEO + icon cleanup · ✅
- [x] `POST /api/admin/upload` → Cloudflare R2 (S3-compatible) when `R2_*` env set (durable on Netlify); else local `public/` fallback. Magic-number validation (rejects renamed/polyglot files); SVG disallowed (XSS).
- [x] `tests/unit/i18n-lockstep.test.ts` + `vitest.config.ts` — en/es/am key parity.
- [x] `tests/e2e/smoke.spec.ts` + `playwright.config.ts` — login → dashboard + CRUD smoke.
- [x] SEO: `useLocaleHead({ seo: true })` in `index.vue` (canonical + hreflang).
- [x] Phase 7 (partial): emoji → `AIcon` material symbols (OStatsSection, OSkillsSection, MProjectCard, OFooter, ONavbar, admin layout).
- **Verify:** `npm run build` clean; `test:unit` 2/2; smoke test (valid png 200 → fake jpg 400) passed.

## Verify
- `npm run test:unit` (Vitest) + `npm run test:e2e` (Playwright) — add if the test dirs are missing.
- `npm run build` — clean SSR output (was `generate`/SSG).
- Runtime smoke: `node .output/server/index.mjs` → `/api/works`, `/api/admin/session`, login.
- Flip `[ ]` → `[x]` as each phase lands.

## Status checkpoint — 2026-12-12 (measured, not remembered)

Appended, not rewritten: Phases 1–4 and 8–10 still describe how the repo got here. Two things moved
underneath them, and three boxes are not what their status implies.

### Host and pipeline drifted from Phases 8 / 10

- **Host is Cloudflare Workers**, not Netlify: `nitro.preset: 'cloudflare_module'`,
  `wrangler.name: 'shiro-portfolio'`, `assets.html_handling: 'drop-trailing-slash'`. The `netlify.toml`
  and the "Nitro `netlify` preset" wording in Phase 8 are historical.
- **Deploys run through `.github/workflows/deploy.yml`**: gates on every push (npm pin, `npm ci`,
  `typecheck`, `test:unit`, crawl surface, link check), then sync → build → `wrangler deploy` on push to
  master, then a live verification (routes 200 **and** security headers on the live response) repeated
  daily at 06:17 UTC. Netlify is no longer in the path.
- Unchanged in substance: Turso `libsql://` in production, local `file:` in dev; R2 for uploads when
  `R2_*` is set, local `public/uploads/` otherwise.

### No box flipped — because no box became true

| Box | State | Evidence |
|---|---|---|
| Phase 5 canonical + hreflang | **open**, attempted | `useLocaleHead({ seo: true })` is called in `app.vue`, `index.vue`, `agent-skills.vue`, yet live HTML carries `canonical` on `/agent-skills` and `/blog` only — `/hire`, `/case-studies`, `/method` have none, and `hreflang` exists on `/agent-skills` alone (en/es/am/x-default). Tracked as TODO.md item 12. |
| Phase 6 content as data | **partial** | Data modules exist for case studies, blog, agent skills, hire proof and image variants. `OSkillsSection.vue` still holds 8 `{ key, icon }` pairs inline — labels already come from `skills.*` keys. |
| Phase 7 headings → `AText` | **not started** | `AText.vue` exists and is imported nowhere; the emoji → `AIcon` half landed in Phase 10. |

### Verified commands at this checkpoint

- `npm run build` → exit 0, **25** prerendered HTML files, `fix-headers` removed **175** duplicate lines,
  longest header line **1924 / 2000**, `check-images` OK.
- `npm run test:unit` → **29 / 29** across 5 files.
- `npm run test:e2e` → exists, but **nothing runs it** — `deploy.yml` has no Playwright step (session
  ledger #10). Treat e2e as a manual gate until that is wired.
