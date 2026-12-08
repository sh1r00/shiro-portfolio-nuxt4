The Skilled Trades Marketplace connects customers with trade professionals — listings, profiles, and the core flows — with a Vitest unit suite backing the important paths. It is the least flashy project in the folder and, in a real sense, the most important one to get right.

Unlike the marketing sites, this one has accounts, listings, and (eventually) payments. That means the attack surface is orders of magnitude larger, and the mistakes are no longer about rankings — they are about real people's data and money.

## Why the test suite matters first

The one thing this project has that the others lack is a first-class unit suite. That is not a nice-to-have in a marketplace — it is the difference between confidently shipping a change to the listing flow and shipping it on faith:

```ts
// tests/unit/listing.spec.ts
import { describe, it, expect } from 'vitest'
import { validateListing } from '~/server/utils/validate'

describe('validateListing', () => {
  it('rejects a listing with a missing trade category', () => {
    expect(validateListing({ title: 'Plumber' })).toEqual({
      valid: false,
      reason: 'category_required',
    })
  })

  it('normalizes a phone number to E.164', () => {
    expect(validateListing({ category: 'plumbing', phone: '(555) 123-4567' }).phone)
      .toBe('+15551234567')
  })
})
```

A marketplace has a long tail of these small, critical rules — category whitelists, phone/email normalization, price bounds — and each one is a silent data-quality or security bug if it is only exercised by hand.

## The security surface a marketplace owns

The checklist that matters here is the one the marketing sites never had to think about. Auth, authorization on every listing mutation (IDOR is the classic marketplace bug — "edit listing 123" must check ownership, not just login), and least-privilege database roles:

```sql
-- Row-level security: a pro can only read/write their own listings
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY listing_owner ON listings
  USING (owner_id = current_setting('app.user_id')::uuid)
  WITH CHECK (owner_id = current_setting('app.user_id')::uuid);
```

The open item is wiring `nuxt-security` plus row-level security end-to-end and confirming least-privilege database roles. A marketplace's attack surface — auth, IDOR on listings, payment flows — is exactly where a missed ownership check costs real users, not just rankings.

## The stack details that still need re-verification

One honest caveat this project carried from its first pass: the dependency scan returned no matched modules, so the stack details need a re-verification before any security claim is made. That is a small, unglamorous task, but it is the prerequisite to every security conclusion above. A security posture built on an unverified dependency list is a posture built on sand.

## What I'd do differently

I'd re-verify the dependency graph first and document exactly what is running, then wire RLS and ownership checks before building any more product surface. The unit suite is the right instinct — the gap is that it does not yet cover the authorization paths, which is where a marketplace actually fails.

## Key takeaways

- A marketplace is the highest-security-stakes project in the folder — audit it first.
- Authorization is not authentication: every mutation must check ownership, or you have IDOR.
- A unit suite is the foundation; make it cover authorization, not just happy-path validation.
- Never trust a security claim that predates a verified dependency list.
