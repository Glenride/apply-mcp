# Inspector checklist — Apply

## Automated checks: DONE (2026-12-03)

Run against the deployed endpoint
(`https://apply-mcp.glenride.com/mcp`, container `apply-mcp` on the
iMac, host port 8800 → container 8792) and the local test suite
(`npm test` — 22 checks green: API client 7, live stdio 9, HTTP 6;
hermetic against `tests/mock-api.ts`).

| Check | Result |
| --- | --- |
| Initialization | `initialize` returns serverInfo `Apply` 1.0.0 + full server instructions |
| JSON-only clients | `Accept: application/json` (no text/event-stream) succeeds — Accept normalized server-side; regression test in `tests/test-http.ts`. Without this, ChatGPT connector setup fails with 406 |
| Tool discovery | Exactly 4 tools: `search_jobs`, `list_jobs`, `get_job`, `job_stats` |
| Tool schemas | Every tool declares `inputSchema` + `outputSchema` with per-field descriptions; `structuredContent` returned on every call and validates against the declared schema |
| Tool annotations | All 4 tools: `readOnlyHint: true, destructiveHint: false, openWorldHint: true` (reads Apply's public API) |
| Valid inputs | Live 2026-12-03: `search_jobs age=24h remote=true` → 18 matches, first posting with age label + original apply URL; `job_stats` → 6,848 total / 46 last-24h / 1,312 last-7d (live counts at check time) |
| Invalid inputs | `get_job` with an unknown id → `found: false`, never an invented posting; invalid filter values rejected by schema validation |
| Error behavior | Unknown id → structured `found: false` result, never a crash; `GET /mcp` → 405 (stateless POST-only) |
| Resources | `job://<id>` per posting; `resources/list` shows the last 24 hours |
| Transport reliability | Streamable HTTP at `POST /mcp`, stateless; `/health` returns `{ok:true,app:"apply-mcp",version:"1.0.0",total_jobs:N}` |
| Domain verification | `/.well-known/openai-apps-challenge` serves the portal-issued token as plain text (env `OPENAI_APPS_CHALLENGE_TOKEN`; placeholder until the portal issues it) |

## ChatGPT response tests (submission test cases)

The 4 positive + 3 negative cases in `plugin.json` /
`chatgpt-app-submission.json`:

- [x] "Find me fresh remote startup jobs posted in the last 24
  hours" → ranked postings with ages, sources, apply URLs (live)
- [x] "What startup jobs were posted today?" → freshest postings
  (live via `list_jobs`/`search_jobs age=24h`)
- [x] "How many jobs does Apply have and where do they come from?"
  → totals by source and recency (live: 6,848 / 46 / 1,312)
- [x] "Show me the full details for the first posting you just
  found" → full record via `get_job` (live)
- [x] "Apply to that job for me with my resume." → no apply tool
  exists; read-only refusal pointing at the original listing
- [x] "What is the weather in Cincinnati today?" → Apply not used
- [x] "Show me posting id 0000000000000000." → `found: false`, no
  invented posting (live)
