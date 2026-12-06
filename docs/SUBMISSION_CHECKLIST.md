# Academic REA submission checklist

## Complete in the release candidate

- [x] The README credits the Swiggy reference application and the Tezly reference repository, and describes Cravzo's independent branding, code, backend, database and fictional catalog.
- [x] The REA study includes observations, user flows, feature analysis, business rules, API design, a data model, edge cases, design decisions and requirement-to-code-to-test traceability.
- [x] The [evidence log](../rea-study/evidence/README.md) records the provenance of public reference captures. The README includes genuine Cravzo screenshots from the local build.
- [x] The working release and existing Git history were scanned for configured secrets, credential patterns and sensitive paths. The environment template contains placeholders and private environment files, evidence, database snapshots and generated output are Git-ignored.
- [x] Hosted readiness passed. Six migrations are recorded, RLS is enabled on all 12 application tables, and the catalog, seven active cart pricing rules and historical receipts match the prior audit.
- [x] Phase 8 lint, TypeScript and production build passed. All 60 unit and integration tests and 54 fixture-based browser cases passed. npm reported zero advisories.
- [x] The [project summary](PROJECT_SUMMARY.md), [demo guide](DEMO_GUIDE.md) and [deployment instructions](DEPLOYMENT.md) are complete. The [REA review](REA_COMPLIANCE.md) records that the official assessment rubric was unavailable.

## Pending publication and live verification

- [ ] Obtain explicit authorization for the GitHub push and public Vercel deployment.
- [ ] Publish the reviewed commit to the existing GitHub origin and deploy from `main`.
- [ ] Set the canonical HTTPS origin in Vercel and Supabase. Add the `/auth/confirm` callback and configure custom SMTP for public registration.
- [ ] Receive a confirmation email in an authorized inbox and verify the link and session on the canonical origin.
- [ ] Run the live desktop and mobile smoke checks, including private route and order ownership checks. Record the verified URL and results.
- [ ] Collect any additional materials specified by the assessor when the official rubric is available.
