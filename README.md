# Apply — Startup Jobs MCP Server

Apply is Glenride's startup job board ranked by freshness
([apply.glenride.com](https://apply.glenride.com)). It checks startup
job boards, company career pages, and selected hiring newsletters
every weekday morning, and ranks every posting by how recently it was
posted or first detected. This MCP server is its agent-facing
surface: it wraps Apply's public read-only JSON API so any MCP
client — ChatGPT, Claude, Codex, Darlene — can search current
startup jobs with source attribution and posting-age data.

## Tools

| Tool | What it does |
| --- | --- |
| `search_jobs` | Search postings by keyword, source, freshness window (24h / 7d / all), and remote status. Newest first, with total match count. |
| `list_jobs` | The freshest postings on the board right now, no keyword filter. |
| `get_job` | One posting's full record by id. A miss returns `found: false`, never an invented posting. |
| `job_stats` | Board totals: overall, last 24 hours, last 7 days, and per-source counts. |

Every posting carries: title, company, location, salary when listed,
source, the original posting date when known (`posted_at`), the date
Apply first detected it (`first_seen`), a freshness anchor
(`fresh_at`), an age label, the employer's original application URL
(`apply_url`), and a stable Apply detail-page URL (`detail_url`).
Postings are also readable as `job://<id>` resources.

Apply is informational and strictly read-only: it links to
employers' own application pages and never accepts applications
itself.

## Run

Stdio (local clients):

```sh
npm run build
node dist/server.js
```

Streamable HTTP (ChatGPT apps/connectors):

```sh
APPLY_TRANSPORT=http APPLY_PORT=8792 node dist/server.js
# POST /mcp, GET /health, GET /.well-known/openai-apps-challenge
```

Configuration: `APPLY_API_BASE` (default
`https://apply.glenride.com/api`), `APPLY_PORT` / `PORT`,
`OPENAI_APPS_CHALLENGE_TOKEN` (portal-issued domain-verification
token, public by design). See `.env.example`.

## Tests

```sh
npm test
```

Hermetic: the suite runs against a mock of Apply's JSON API
(`tests/mock-api.ts`) — API client, stdio handshake, and streamable
HTTP including the ChatGPT JSON-only Accept regression.

## License

All rights reserved. Glenride.
