<!-- Drafted by readyrepo v0.1.0. Review and edit before committing. -->
# Inferred decisions

## 1. Use TypeScript

**Status:** Inferred, please confirm

**Context:** The sources and package scripts use TypeScript.

**Decision:** Keep new service code in TypeScript.

**Consequences:** Contributors should follow the existing compiler setup.

**Sources:** `package.json`, `src/index.ts`

## 2. Use Vitest

**Status:** Inferred, please confirm

**Context:** The package test script invokes Vitest.

**Decision:** Use Vitest for new tests.

**Consequences:** Tests can share the current runner configuration.

**Sources:** `package.json`, `test/greet.test.ts`

## 3. Run checks in CI

**Status:** Inferred, please confirm

**Context:** The workflow contains verification steps.

**Decision:** Keep required checks in the workflow.

**Consequences:** Pull requests receive automated feedback.

**Sources:** `.github/workflows/ci.yml`, `package.json`
