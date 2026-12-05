# Academic REA submission checklist

## Ready in the local submission

- [x] README explains the objective, independent implementation, reference sources, features, setup and limitations.
- [x] REA study includes observations, flows, feature and rule analysis, data and API design, edge cases, and requirement-to-code-to-test traceability.
- [x] Evidence log identifies checked public sources and existing images. Captures containing account, cart or address information are excluded from the publication candidate.
- [x] Architecture, database, API, setup, testing, deployment and demo documentation match the Next.js app.
- [x] The examples use placeholders. A temporary Git index excluded private environment files, build and test output, and account or address captures. The credential scan found no configured secret or unrecognized credential pattern.
- [x] Cravzo screenshots came from the actual local build. The README links them separately from research evidence.
- [x] The full journey works in the disposable local fixture with rule-based search and simulated payments.
- [x] Migration and seed checks exercised all six migrations and repeated seed calls locally. The [test report](TEST_REPORT.md) records the actual scope and results.
- [x] The local [demo instructions](DEMO_GUIDE.md) and [release commands](DEPLOYMENT.md) are included.

## Pending for a hosted submission

- [ ] Choose the authorized GitHub repository. Review existing remote history if publishing into a repository that already has commits.
- [ ] Apply and seed the schema in the chosen Supabase project. Require a connected readiness check with that configuration.
- [ ] Obtain authorization to publish and deploy, then follow the GitHub and Vercel steps. Set the actual canonical origin and Auth callback.
- [ ] Verify sign-in, email confirmation if enabled, payment simulation and history against the final origin. Record the test date and real URL only after verification.
