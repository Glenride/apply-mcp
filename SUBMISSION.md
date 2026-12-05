# Submission — Apply

**Status: submission package ready (v1.0.1). NOT submitted. The portal
steps need the owner's OpenAI platform account. Every step needs the
owner's explicit tap.**

Prepared 2026-12-03 using the same framework as Pearls and Bethanny,
including their portal lessons: `mcp.json` carries only `$schema` +
`mcpServers.apply` (`type` + `url`); auth is declared in
`plugin.json` (`extensions.com.openai.auth.type: "none"`), never
inside the `mcp.json` server entry; the submission ZIP contains no
`.app.json`, no `dist/`, no `node_modules/`.

## Portal (per Pearls, verified live 2026-11-22)

- **Portal:** platform.openai.com → Plugins page → **Upload new or
  existing plugin**. Upload `apply-v1.0.1-submission.zip`; the draft
  opens after validation.
- **After upload:** Metadata & Skills (fix Issues, upload a corrected
  ZIP if needed) → MCPs (Connect the server, complete domain
  verification, wait for the tool scan) → Review details (reviewer
  credentials only if sign-in is required — none here; test cases +
  video + release notes) → **Submit for review** (policy
  attestations) → track under Review status → once approved,
  **Publish plugin** (owner chooses when).
- **Domain verification:** the portal issues a challenge token during
  the MCP connect step. It must be served as plain text at
  `https://apply-mcp.glenride.com/.well-known/openai-apps-challenge`.
  The route is live in `src/server.ts` and reads the token from
  `OPENAI_APPS_CHALLENGE_TOKEN` (placeholder until issued). When the
  portal issues the token: set it and redeploy the container, then
  click verify/retry in the portal.

## Pre-submission checklist

- [x] **Production endpoint verified.** `mcp.json` + `plugin.json` +
  `agents/openai.yaml` point at `https://apply-mcp.glenride.com/mcp`.
  Verified live 2026-12-03: `/health` returns
  `{ok:true,app:"apply-mcp",version:"1.0.1",total_jobs:7360}`; MCP
  initialize returns serverInfo `Apply` 1.0.1 (including with
  `Accept: application/json` only — the ChatGPT setup path);
  tools/list returns the 4 read-only tools; every submission test
  case passes against the live endpoint (see
  `tests/inspector-checklist.md`).
- [x] **Auth declared.** `plugin.json` →
  `extensions.com.openai.auth.type: "none"`. No sign-in, no reviewer
  credentials needed.
- [x] **Privacy + terms published** at
  `https://apply-mcp.glenride.com/privacy` and `/terms` (200,
  verified live; served by the MCP server itself).
- [x] **Brand assets placed** in `assets/logo/` and `assets/icons/`.
  `plugin.json` declares `logo` (`./assets/logo/apply-logo-1024.png`)
  + `composerIcon` (`./assets/icons/apply-icon-512.png`); the 256px
  under-10KB icon (`apply-icon-256-under-10kb.png`, 1,058B) is in
  the ZIP for the ChatGPT icon field. `brandColor` `#2D312F`.
- [x] **plugin.json + mcp.json validate** against the official
  agent-plugins.org schemas (jsonschema, 0 errors, 2026-12-03).
- [x] **Category declared** in `chatgpt-app-submission.json`
  (`app_info.category`): **BUSINESS**; and in `plugin.json`
  `extensions.com.openai.interface.category`: **Business & Operations**
  (the portal's listing category — added 2026-12-05 after rereading
  the OpenAI submission-errors doc; a missing value defaults to Other).
- [x] **Bundled skill** at `skills/apply/SKILL.md`.
- [ ] **`review.demo_recording_url` in `plugin.json`.** Required for
  MCP review. No video walkthrough exists yet. **Owner must
  record/provide one** (demonstrate the test cases + plugin
  functionality) and supply an accessible recording URL.
- [ ] **Domain-verification token.** Issued by the portal during the
  MCP connect step; set `OPENAI_APPS_CHALLENGE_TOKEN` and redeploy,
  then verify in the portal.
- [ ] **Portal upload + MCP connect + Submit for review.** Needs the
  owner's OpenAI platform account (platform.openai.com) —
  organization + verified developer identity. The submission ZIP is
  ready: `apply-v1.0.1-submission.zip` (no `.app.json`, no `dist/`,
  no `node_modules/`; includes `chatgpt-app-submission.json` and the
  `tests/` directory).

## What must never happen at submission

- No commerce: Apply sells nothing through this plugin and processes
  no payments (`commerce: false`). The website's subscriptions are
  not reachable from the MCP server.
- No write claims: every tool is read-only; nothing is created,
  edited, or deleted, and no application is ever submitted.
- No invented postings: an unknown id returns `found: false`, never
  a fabricated listing. Ages are reported from `fresh_at` with the
  posted-vs-first-seen distinction kept.
- The endpoint must stay up during review: the container runs on the
  owner's iMac behind a Cloudflare Tunnel — the iMac must stay on and
  online while the review is pending.
