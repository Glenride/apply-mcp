---
name: apply
description: Search current startup job postings on Apply, Glenride's job board ranked by freshness — find roles by keyword, source, posting age, and remote status; list the freshest jobs; fetch one posting's full record with its original application link; read board stats. Every posting carries source attribution and posting/first-detected dates. Read-only; links out to employers' own application pages.
---

# Apply — Startup Jobs

## Purpose

Apply is a startup job board ranked by freshness. It checks startup
job boards, company career pages, and selected hiring newsletters
every weekday morning, and ranks every posting by how recently it
was posted or first detected. This skill is the agent-facing surface
for that board, backed by the Apply MCP server.

## When to use

Activate Apply when the user is looking for work, hiring signal, or
startup roles: "find me remote engineering jobs", "what was posted
today", "any product roles at YC companies this week", "how fresh
is the board". Search first, then present postings with their age,
source, and links.

## Tools

- `search_jobs` — keyword/source/age/remote search, newest first.
  Use first for any specific role, company, or filter.
- `list_jobs` — the freshest postings overall, no keyword.
- `get_job` — one posting's full record by id. A miss returns
  `found: false`, never an invented posting.
- `job_stats` — board totals by recency and source.

## Rules

- Always give the user the posting's `apply_url` (the employer's
  original application page) and `detail_url`. Never summarize a
  posting without its link.
- Freshness honesty: `posted_at` (original posting date) and
  `first_seen` (when Apply first detected it) are different things.
  Report age from `fresh_at` and say which date it is. Postings
  older than 30 days are outside the freshness window — flag their
  age instead of presenting them as current.
- Keep source attribution on every posting you present.
- Apply never accepts applications. If asked to apply, point to the
  `apply_url` and stop.
- An empty result means nothing matches right now. Suggest loosening
  filters or checking back after the next weekday run; never invent
  listings.
