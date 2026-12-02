# Git checkout verification — 2026-12-03

Scope: dependency manifest/lock and SheetJS filesystem compatibility only. Existing unrelated source edits and runtime data are not included. Manifest/lock byte-match the tested active release. Runtime QA is documented separately in DEPENDENCY_PATCH_20261203.md.

- npm run lint: exit 1
- npm test -- --runInBand --forceExit: 1
- Full-suite run capped at80seconds and768MiB V8 heap, with isolated test credentials and unreachable test DB/Redis endpoints; no production environment file was loaded. These checks are not a production end-to-end test.
- Test Suites: 33 failed, 46 passed, 79 total
- Tests:       64 failed, 304 passed, 368 total

Lint diagnostic summary:
```text
  13:12  error  '__dirname' is not defined  no-undef
```

No claim is made that all failing tests have been compared against the baseline. No production restart or deployment is performed by this commit/push operation.
