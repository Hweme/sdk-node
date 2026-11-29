# @hweme/sdk: instructions for AI coding agents

This repo is **only the Node SDK** (`@hweme/sdk`). Every Hweme SDK is its own repo (Python will be
`../python`, separate). Read [README.md](README.md) first.

- **Never commit, push, tag, open a PR, create the GitHub repo or publish to npm** unless the user
  says so in that message. Leave changes uncommitted and say what is ready.
- **Not open source.** `license: UNLICENSED` and the proprietary `LICENSE`; never MIT/Apache.
- **Server only.** The client refuses browsers and publishable keys (`pk_…`). Keep it that way.
- **HTTP goes through axios** (`src/http/create-http-client.ts`, the one instance): no redirects, no
  environment proxy, size cap, key only in `Authorization`. axios is the only runtime dependency.
- **Security first:** fail closed, validate every input against the API's own schema (field names and
  limits come from `backend/docs/api/*.yaml`, never memory), never put the key or a chat pass in an
  error, log or URL, and write a test for every rule that keeps data in or out.
- **Code style:** functions ≤ 80 lines (lint), one job per file, names that read without comments
  (verb + object), more than 3 parameters → one object (lint).
- **Checks before finishing:** `npm run release:check` (lint, typecheck, unit tests, build, package
  checks). Keep `README.md` and `CHANGELOG.md` current; `npm run version:bump` writes the changelog.
