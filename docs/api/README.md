# AI Business Finance Tracker — API & MCP Documentation

This repository uses a **code-first** OpenAPI 3.1 pipeline powered by Zod, `@asteasolutions/zod-to-openapi`, Scalar, and dynamic `llms.txt` generation.

## Documentation Endpoints

| Endpoint | Purpose | Format |
| --- | --- | --- |
| `/api-docs` | Interactive Scalar API Reference (`kepler` theme, dark mode) | `text/html` |
| `/api/openapi.json` | Live OpenAPI 3.1.0 specification | `application/json` |
| `/llms.txt` | Concise LLM-friendly index of REST & MCP capabilities | `text/plain` |
| `/llms-full.txt` | Full Markdown API & MCP reference generated from OpenAPI + MCP catalog | `text/plain` |

All four documentation endpoints are publicly accessible without authentication redirects.

## Authentication Options

All `/api/v1/*` and `/api/mcp` endpoints (except `GET /api/auth/callback`) support:

1. **Personal API Key (Bearer)**: `Authorization: Bearer afi_live_...`
2. **Personal API Key (Header)**: `x-api-key: afi_live_...`
3. **Supabase JWT Bearer**: `Authorization: Bearer <supabase_jwt>`
4. **Supabase Session Cookie**: `sb-access-token`

## Regenerating the Checked-In OpenAPI Spec

```bash
npm run openapi:generate
```

This runs `scripts/generate-openapi.mjs` via `jiti` and writes deterministic JSON to `docs/api/openapi.json`.

## Linting & Breaking-Change Checks

### OpenAPI Linting (`vacuum`)

```bash
npm run openapi:lint
# or directly:
npx --yes @quobix/vacuum lint docs/api/openapi.json
```

### Breaking-Change Diff (`oasdiff`)

Compare the current `docs/api/openapi.json` against `main` using the official [`oasdiff`](https://github.com/oasdiff/oasdiff) CLI or Docker image:

```bash
git show origin/main:docs/api/openapi.json > /tmp/openapi-base.json
oasdiff breaking /tmp/openapi-base.json docs/api/openapi.json --fail-on ERR
# Or via Docker:
docker run --rm -v "$PWD:/specs" -v /tmp:/tmp tufin/oasdiff breaking /tmp/openapi-base.json /specs/docs/api/openapi.json --fail-on ERR
```
