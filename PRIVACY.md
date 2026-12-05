# Privacy — Apply MCP Server

**Last updated:** 2026-12-05. **Version:** 1.0.1.

The Apply MCP server is a read-only interface to Apply, Glenride's
startup job board. It has no accounts, no sign-in, and no auth. It
serves public job-posting data from Apply's public API.

## What the service receives

- **Tool arguments only.** When a client calls a tool, the server
  receives the arguments that call needs: a search keyword, filters,
  or a posting id. Nothing else about the conversation is sent — no
  conversation history, no name, no contact details, no location, no
  device information.
- **Nothing else.** The server never asks for, receives, or stores
  any personal information. There is no way to create an account
  through it, and no payment flow.

## What the service logs

- **Server console (HTTP mode).** Startup and error lines are
  written to the server console for availability monitoring. Tool
  arguments are not written to any log file, and no query log is
  kept.

## What the service never does

- It never writes anything. Every tool is a read against Apply's
  public API.
- It never accepts job applications. Application links go to
  employers' own pages.
- It never sells or shares anything. No personal data is collected.

## Retention, recipients, and your choices

- **Retention.** No personal data is collected or retained. Tool
  arguments are not stored; server console lines are kept for
  availability monitoring and contain no conversation text.
- **Recipients.** Nobody. Glenride operates the service; nothing is
  sold, shared, or sent to third parties.
- **Your choices.** For any privacy question, contact Glenride at
  dvaughn@glenride.com.
