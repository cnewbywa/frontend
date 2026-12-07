# frontend

Part of a technology test project.

React app and web-common, shared by both implementations.

See the [project overview](https://github.com/cnewbywa/.github) and the [plans](https://github.com/cnewbywa/platform-plans/blob/main/docs/plans/README.md).

## Status

No code yet: the app shell (React, TanStack Router and Query, EN/FI/SV) arrives in phase 1.

## Work on it

Needs Node 26, pnpm and a clone of [`.github`](https://github.com/cnewbywa/.github) next to this one.

```bash
pnpm install
```

```bash
task test
```

`task test` type-checks, lints, runs the tests with coverage and accessibility checks, builds and checks the size limit.

- `src/`: the React app. `packages/web-common/`: framework-neutral code (BFF calls, types, translations).
- Every user-facing text is in `packages/web-common/src/locales`, in all three languages.
- The web server in front of the app must provide `/sign-in` (starts a sign-in), `/account-settings` (the identity
  provider's account pages) and `/api` and `/logout` (the BFF), serve `index.html` for unknown paths, and send a
  content security policy; `deploy` does this.
- `pnpm dev` serves the UI alone; sign-in needs the app behind the BFF (the stack in [`deploy`](https://github.com/cnewbywa/deploy)).
- TypeScript 7 type-checks (`typescript-7`); the `typescript` package is TypeScript 6 for `typescript-eslint`, which does not support 7 yet.

## Licence

[Apache License 2.0](LICENSE)
