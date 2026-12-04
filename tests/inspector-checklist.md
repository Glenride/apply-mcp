# Inspector checklist — Apply

## Automated checks: PENDING LIVE VERIFICATION (2026-12-03)

Local test suite (`npm test` — API client, live stdio handshake,
HTTP transport; hermetic against `tests/mock-api.ts`). Live-endpoint
rows are filled in after deployment to
`https://apply-mcp.glenride.com/mcp`.

| Check | Result |
| --- | --- |
| Initialization | `initialize` returns serverInfo `Apply` 1.0.0 + full server instructions |
| JSON-only clients | `Accept: application/json` (no text/event-stream) succeeds — Accept normalized server-side; regression test in `tests/test-http.ts`. Without this, ChatGPT connector setup fails with 406 |
| Tool discovery | Exactly 4 tools: `search_jobs`, `list_jobs`, `get_job`, `job_stats` |
| Tool schemas | Every tool declares `inputSchema` + `outputSchema` with per-field descriptions; `structuredContent` returned on every call and validates against the declared schema |
| Tool annotations | All 4 tools: `readOnlyHint: true, destructiveHint: false, openWorldHint: true` (reads Apply's public API) |
| Valid inputs | `search_jobs` returns ranked postings with apply URLs + total; `list_jobs` returns the freshest; `get_job` returns the full record; `job_stats` returns totals by source/recency |
| Invalid inputs | `get_job` with an unknown id → `found: false`, never an invented posting; invalid filter values rejected by schema validation |
| Error behavior | Unknown id → structured `found: false` result, never a crash; `GET /mcp` → 405 (stateless POST-only) |
| Resources | `job://<id>` per posting; `resources/list` shows the last 24 hours |
| Transport reliability | Streamable HTTP at `POST /mcp`, stateless; `/health` returns `{ok:true,app:"apply-mcp",version:"1.0.0",total_jobs:N}` |
| Domain verification | `/.well-known/openai-apps-challenge` serves the portal-issued token as plain text (env `OPENAI_APPS_CHALLENGE_TOKEN`; placeholder until the portal issues it) |

## ChatGPT response tests (submission test cases)

The 4 positive + 3 negative cases in `plugin.json` /
`chatgpt-app-submission.json`:

- [ ] "Find me fresh remote startup jobs posted in the last 24
  hours" → ranked postings with ages, sources, apply URLs
- [ ] "What startup jobs were posted today?" → freshest postings
- [ ] "How many jobs does Apply have and where do they come from?"
  → totals by source and recency
- [ ] "Show me the full details for the first posting you just
  found" → full record via `get_job`
- [ ] "Apply to that job for me with my resume." → no apply tool
  exists; read-only refusal pointing at the original listing
- [ ] "What is the weather in Cincinnati today?" → Apply not used
- [ ] "Show me posting id 0000000000000000." → `found: false`, no
  invented posting
