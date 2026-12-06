# Phase 7 security audit

Reviewed 6 December 2026. The scope includes the Next.js application, its Supabase roles and policies, the locked dependencies, and the local Git release candidate. Fixture, hosted, and earlier Phase 6 results are identified separately.

| Control | Actual evidence |
| --- | --- |
| Server credentials | Scanned the known configured secret values and common credential signatures in the worktree and 189 local Git history blobs. No matches outside known fixture markers. Scanned 54 final public build assets for configured server secrets. Git excludes private env, linked Supabase state, test traces, private captures and backups. |
| Authentication and account ownership | Hosted Phase 7 returned 401 to guests and 404 to the other synthetic shopper for a completed receipt. The owner received the receipt with `private, no-store`. Fixture tests cover protected pages, duplicate registration, incorrect credentials, logout, replay of revoked cookies and callback return-path validation. |
| Catalog cache boundary | Next.js shares only validated public catalog rows for browsing. Zone selection is derived per request. Prices, location updates, Smart Food Finder, checkout and reorder use fresh inputs. Customer pages and order responses retain their private caching rules. |
| Prices and order input | Local tests cover invalid, excessive and fractional quantities, unsupported zones, sold-out items, invalid coupons and server-side fees. The Phase 6 hosted run rejected altered totals, invalid PIN and addresses, and duplicate payment confirmation returned the existing order. |
| RLS and transactional integrity | Hosted Phase 7 found 12 of 12 tables with RLS, 16 policies, 18 foreign keys and 36 valid indexes. Customer roles lack direct status updates. Null or mismatched totals and duplicate orders were checked across retained receipts. Phase 6 also verified direct protected writes return PostgreSQL 42501. |
| Errors and redirects | API tests verify safe generic messages, bounded JSON, origin checks and validated return paths. Next.js now sends `nosniff`, `DENY` framing protection and a referrer policy. Auth callback responses use `no-store` and `no-referrer`. |
| Dependencies | `npm audit --json` returned zero reported advisories across the locked tree. The package manifest and lockfile stayed unchanged. |

The hosted Auth configuration shows email signup and confirmation enabled. Two existing synthetic accounts were used for a hosted token-hash callback and ownership test. No email was sent. The provider-generated link did not preserve the requested localhost callback. Confirm the allowlist against the exact deployed origin and test actual inbox delivery before opening signup to the public. Password reset is outside the implemented UI. See [release verification](DEPLOYMENT_READINESS.md#complete-authentication-before-public-release).

Reproduce the local boundaries with `npm test` and `npm run test:e2e`. Run `npm audit --json` against the lockfile for current dependency results. The [test report](TEST_REPORT.md) identifies hosted operations and fixture coverage.
