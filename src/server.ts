#!/usr/bin/env node
/**
 * Apply — MCP server entry point.
 *
 * Agent-facing surface for Apply, Glenride's startup job board ranked
 * by freshness (apply.glenride.com). Wraps Apply's public read-only
 * JSON API:
 *  - search_jobs  keyword/source/age/remote search, newest first
 *  - list_jobs    the freshest postings overall
 *  - get_job      one posting's full record by id
 *  - job_stats    board totals by source and recency
 * and as resources: job://<id> for any posting.
 *
 * Two transports:
 *  - stdio (default) — local clients: Claude Code, Codex, Darlene.
 *  - streamable HTTP — remote clients: ChatGPT apps/connectors.
 *    Enable with APPLY_TRANSPORT=http or the --http flag.
 *    POST /mcp (stateless), GET /health. Port: APPLY_PORT or
 *    PORT, default 8792.
 *
 * Read-only by design. The upstream API is public and GET-only;
 * this server never writes anywhere.
 */

import express from "express";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { PRODUCT_NAME, SERVER_INSTRUCTIONS, VERSION } from "./apply.js";
import { getJob, getStats, searchJobs, type Job } from "./api.js";

/** Every Apply tool is read-only. The data comes from Apply's public
 *  API (an external service), so openWorldHint is true; nothing is
 *  written or deleted. Declared for clients (ChatGPT app review
 *  reads these annotations). */
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
} as const;

const jobSchema = z.object({
  id: z.string().describe("Stable posting id (16-char hex). Pass this to get_job."),
  title: z.string().nullable().describe("Job title as listed by the source. Null when the source listed none."),
  company: z.string().nullable().describe("Hiring company as listed. Null when not listed."),
  location: z.string().nullable().describe("Location as listed (may include 'Remote'). Null when not listed."),
  salary: z.string().nullable().describe("Salary as listed by the source. Null when not listed — most postings list none."),
  source: z.string().nullable().describe("Source key the posting came from, e.g. 'yc', 'a16z', 'careers', 'lennys', 'hn'."),
  source_label: z.string().describe("Human-readable source name, e.g. 'YC board', 'Careers pages'."),
  posted_at: z.string().nullable().describe("Original posting date (ISO 8601) when the source provides one. Null when unknown — use first_seen then."),
  first_seen: z.string().nullable().describe("When Apply's scraper first detected the posting (ISO 8601)."),
  fresh_at: z.string().nullable().describe("Freshness anchor: posted_at when known, otherwise first_seen. Rankings and ages use this."),
  age_label: z.string().describe("Human age of the posting, e.g. '3h old', '2d old', computed from fresh_at."),
  apply_url: z.string().nullable().describe("The employer's original application URL. Always give the user this link."),
  detail_url: z.string().describe("The posting's stable page on Apply (apply.glenride.com/jobs/<id>)."),
});

function presentJob(job: Job): z.infer<typeof jobSchema> {
  return {
    id: String(job.id),
    title: job.title ?? null,
    company: job.company ?? null,
    location: job.location ?? null,
    salary: job.salary ?? null,
    source: job.source ?? null,
    source_label: job.source_label,
    posted_at: job.posted_at ?? null,
    first_seen: job.first_seen ?? null,
    fresh_at: job.fresh_at ?? null,
    age_label: job.age_label,
    apply_url: job.apply_url ?? null,
    detail_url: job.detail_url,
  };
}

const ageParam = z
  .enum(["24h", "7d", "all"])
  .optional()
  .describe("Freshness window: '24h' = posted/detected in the last 24 hours, '7d' = last 7 days, 'all' = the board's full 30-day window (default).");

function buildServer(): McpServer {
  const server = new McpServer(
    { name: PRODUCT_NAME, version: VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "search_jobs",
    {
      title: "Search jobs",
      description:
        "Search current startup job postings on Apply by keyword, source, freshness, and remote status. Results are ranked newest first by posting age (fresh_at). Use this when the user is looking for a role, a company, or a kind of work — e.g. 'remote product roles posted this week' or 'engineering jobs at YC companies'. Returns the total match count plus a capped page of postings, each with its original application URL and Apply detail-page URL. An empty result means nothing matches right now; suggest loosening the filters or checking back after the next weekday run rather than inventing listings.",
      annotations: READ_ONLY,
      inputSchema: {
        q: z
          .string()
          .max(120)
          .optional()
          .describe("Keyword matched against company and title, e.g. 'engineer', 'product manager', 'Stripe'. Case-insensitive."),
        source: z
          .string()
          .max(40)
          .optional()
          .describe("Source key to filter by: 'careers' (company career pages), 'a16z', 'yc', 'lennys', 'hn', 'bruntwork', 'cosign', 'freelancer'. Omit for all sources."),
        age: ageParam,
        remote: z
          .boolean()
          .optional()
          .describe("True to return only postings whose listed location mentions remote."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Maximum postings to return (default 25, max 50). The total field reports all matches."),
      },
      outputSchema: {
        total: z.number().describe("Total postings matching the filters, before the limit cap."),
        count: z.number().describe("Number of postings returned in this response."),
        jobs: z.array(jobSchema).describe("Matching postings, newest first."),
      },
    },
    async ({ q, source, age, remote, limit }) => {
      const result = await searchJobs({ q, source, age, remote, limit: limit ?? 25 });
      const structured = {
        total: result.total,
        count: result.count,
        jobs: result.jobs.map(presentJob),
      };
      return {
        content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
        structuredContent: structured,
      };
    },
  );

  server.registerTool(
    "list_jobs",
    {
      title: "List freshest jobs",
      description:
        "List the freshest startup job postings on Apply right now, newest first, with no keyword filter. Use this for 'what's new', 'jobs posted today', or a general look at the board. For a specific role or company, use search_jobs instead.",
      annotations: READ_ONLY,
      inputSchema: {
        age: ageParam,
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Maximum postings to return (default 10, max 50)."),
      },
      outputSchema: {
        total: z.number().describe("Total postings in the freshness window."),
        count: z.number().describe("Number of postings returned."),
        jobs: z.array(jobSchema).describe("The freshest postings, newest first."),
      },
    },
    async ({ age, limit }) => {
      const result = await searchJobs({ age, limit: limit ?? 10 });
      const structured = {
        total: result.total,
        count: result.count,
        jobs: result.jobs.map(presentJob),
      };
      return {
        content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
        structuredContent: structured,
      };
    },
  );

  server.registerTool(
    "get_job",
    {
      title: "Get job",
      description:
        "Retrieve one posting's full record by its id (from search_jobs or list_jobs). Use this to confirm a posting's details — source, posting date, location, salary, and the original application URL — before presenting it. If the id does not match any posting, found is false; never approximate a posting from memory.",
      annotations: READ_ONLY,
      inputSchema: {
        id: z
          .string()
          .min(1)
          .describe("Posting id (16-char hex) exactly as returned by search_jobs or list_jobs."),
      },
      outputSchema: {
        found: z.boolean().describe("Whether a posting with that id exists."),
        job: jobSchema.optional().describe("The posting's full record. Present when found."),
      },
    },
    async ({ id }) => {
      const job = await getJob(id);
      const structured = job ? { found: true, job: presentJob(job) } : { found: false };
      return {
        content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
        structuredContent: structured,
      };
    },
  );

  server.registerTool(
    "job_stats",
    {
      title: "Job board stats",
      description:
        "Board totals: how many postings Apply carries overall, how many arrived in the last 24 hours and 7 days, and the breakdown by source. Use this to answer 'how fresh is the board' or 'where do the jobs come from' with real numbers.",
      annotations: READ_ONLY,
      inputSchema: {},
      outputSchema: {
        total: z.number().describe("Total postings on the board."),
        last_24h: z.number().describe("Postings posted/detected in the last 24 hours."),
        last_7d: z.number().describe("Postings posted/detected in the last 7 days."),
        by_source: z.record(z.string(), z.number()).describe("Posting counts keyed by source key."),
        source_labels: z.record(z.string(), z.string()).describe("Human-readable names for the source keys."),
      },
    },
    async () => {
      const stats = await getStats();
      const structured = {
        total: stats.total,
        last_24h: stats.last_24h,
        last_7d: stats.last_7d,
        by_source: stats.by_source,
        source_labels: stats.source_labels,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
        structuredContent: structured,
      };
    },
  );

  server.registerResource(
    "job",
    new ResourceTemplate("job://{id}", {
      list: async () => {
        const result = await searchJobs({ age: "24h", limit: 25 });
        return {
          resources: result.jobs.map((j) => ({
            uri: `job://${j.id}`,
            name: `${j.title ?? "Untitled role"} — ${j.company ?? "Company not listed"}`,
            description: `${j.age_label} · via ${j.source_label}`,
            mimeType: "application/json",
          })),
        };
      },
    }),
    {
      title: "Job posting",
      description:
        "One posting's full record as JSON. The URI is job://<id> using the posting id from search_jobs or list_jobs; listing resources shows the last 24 hours.",
      mimeType: "application/json",
    },
    async (uri, { id }) => {
      const job = await getJob(String(id));
      if (!job) throw new Error(`No posting with id '${id}'.`);
      return {
        contents: [
          { uri: uri.href, mimeType: "application/json", text: JSON.stringify(presentJob(job), null, 2) },
        ],
      };
    },
  );

  return server;
}

async function runStdio(): Promise<void> {
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`${PRODUCT_NAME} v${VERSION} (stdio)`);
}

const PAGE = (title: string, body: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — Apply</title>
<style>body{font-family:system-ui,sans-serif;max-width:44rem;margin:3rem auto;padding:0 1.25rem;line-height:1.6;color:#2D312F;background:#fdfcf9}h1{font-size:1.6rem}h2{font-size:1.15rem;margin-top:2rem}a{color:#2D312F}code{background:#eee7d6;padding:.1rem .35rem;border-radius:.3rem}</style>
</head><body>${body}</body></html>`;

const PRIVACY_HTML = PAGE(
  "Privacy",
  `<h1>Privacy — Apply MCP Server</h1>
<p><strong>Last updated:</strong> 2026-12-05. <strong>Version:</strong> ${VERSION}.</p>
<p>The Apply MCP server is a read-only interface to Apply, Glenride's startup job board. It has no accounts, no sign-in, and no auth. It serves public job-posting data from Apply's public API.</p>
<h2>What the service receives</h2>
<ul>
<li><strong>Tool arguments only.</strong> When a client calls a tool, the server receives the arguments that call needs: a search keyword, filters, or a posting id. Nothing else about the conversation is sent — no conversation history, no name, no contact details, no location, no device information.</li>
<li><strong>Nothing else.</strong> The server never asks for, receives, or stores any personal information. There is no way to create an account through it, and no payment flow.</li>
</ul>
<h2>What the service logs</h2>
<ul>
<li><strong>Server console (HTTP mode).</strong> Startup and error lines are written to the server console for availability monitoring. Tool arguments are not written to any log file, and no query log is kept.</li>
</ul>
<h2>What the service never does</h2>
<ul>
<li>It never writes anything. Every tool is a read against Apply's public API.</li>
<li>It never accepts job applications. Application links go to employers' own pages.</li>
<li>It never sells or shares anything. No personal data is collected.</li>
</ul>
<h2>Retention, recipients, and your choices</h2>
<ul>
<li><strong>Retention.</strong> No personal data is collected or retained. Tool arguments are not stored; server console lines are kept for availability monitoring and contain no conversation text.</li>
<li><strong>Recipients.</strong> Nobody. Glenride operates the service; nothing is sold, shared, or sent to third parties.</li>
<li><strong>Your choices.</strong> For any privacy question, contact Glenride at <a href="mailto:dvaughn@glenride.com">dvaughn@glenride.com</a>.</li>
</ul>
<p><a href="/">Apply MCP Server</a> · <a href="/terms">Terms</a> · <a href="https://apply.glenride.com">apply.glenride.com</a></p>`,
);

const TERMS_HTML = PAGE(
  "Terms",
  `<h1>Terms — Apply MCP Server</h1>
<p><strong>Last updated:</strong> 2026-12-03. <strong>Version:</strong> ${VERSION}.</p>
<p>The Apply MCP server is a free, read-only MCP server operated by Glenride. It serves public job-posting data from Apply (apply.glenride.com) at <code>https://apply-mcp.glenride.com/mcp</code>.</p>
<ul>
<li><strong>Read-only.</strong> No tool creates, edits, or deletes anything, and no tool submits applications.</li>
<li><strong>Information only.</strong> The MCP server offers no paid features, subscriptions, or checkout, and processes no payments. Job application links go to employers' own pages.</li>
<li><strong>Provided as-is.</strong> Posting data is aggregated from public sources and served without warranty. Postings may expire or change at the source; the employer's original listing controls.</li>
<li><strong>Attribution.</strong> When you present a posting, keep its source attribution and link to the original application page.</li>
<li><strong>Availability.</strong> The service may change or go offline without notice.</li>
</ul>
<p>Questions: <a href="https://glenride.com">glenride.com</a>.</p>
<p><a href="/">Apply MCP Server</a> · <a href="/privacy">Privacy</a></p>`,
);

const HOME_HTML = PAGE(
  "Startup Jobs",
  `<h1>Apply</h1>
<p><strong>Startup Jobs</strong> by <a href="https://glenride.com">Glenride</a>.</p>
<p>Apply is a startup job board ranked by freshness: every posting shows when it was posted and where it came from. This MCP server lets any MCP client search current postings, list the freshest jobs, fetch one posting's full record, and read board stats. It is strictly read-only and links out to employers' original application pages.</p>
<p>MCP endpoint: <code>https://apply-mcp.glenride.com/mcp</code> (streamable HTTP, no auth). Board: <a href="https://apply.glenride.com">apply.glenride.com</a>.</p>
<p>Support: <a href="mailto:dvaughn@glenride.com">dvaughn@glenride.com</a></p>
<p><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>`,
);

function runHttp(): void {
  const port = Number(process.env.APPLY_PORT ?? process.env.PORT ?? 8792);
  const app = express();
  app.use(express.json());
  // The SDK transport rejects any POST whose Accept header lacks
  // text/event-stream (406). ChatGPT's connector setup sends
  // Accept: application/json only, so normalize the header before the
  // transport sees it. Responses are JSON (enableJsonResponse), so a
  // JSON-only client still gets parseable output.
  app.use("/mcp", (req, _res, next) => {
    const accept = req.headers.accept ?? "";
    if (!accept.includes("text/event-stream")) {
      req.headers.accept = accept
        ? `${accept}, text/event-stream`
        : "application/json, text/event-stream";
    }
    next();
  });
  // OpenAI plugin-directory domain verification. The portal issues a
  // challenge token during submission and fetches it as plain text from
  // this exact path to prove control of the MCP hostname. Public by
  // design. Set OPENAI_APPS_CHALLENGE_TOKEN (or replace the literal
  // below) with the portal-issued token, then redeploy.
  const OPENAI_APPS_CHALLENGE_TOKEN =
    process.env.OPENAI_APPS_CHALLENGE_TOKEN ?? "TOKEN_PENDING_PORTAL_ISSUE";
  app.get("/.well-known/openai-apps-challenge", (_req, res) =>
    res.type("text/plain").send(OPENAI_APPS_CHALLENGE_TOKEN),
  );
  app.get("/", (_req, res) => res.type("html").send(HOME_HTML));
  app.get("/privacy", (_req, res) => res.type("html").send(PRIVACY_HTML));
  app.get("/terms", (_req, res) => res.type("html").send(TERMS_HTML));
  app.get("/health", async (_req, res) => {
    try {
      const stats = await getStats();
      res.json({ ok: true, app: "apply-mcp", version: VERSION, total_jobs: stats.total });
    } catch {
      res.json({ ok: true, app: "apply-mcp", version: VERSION, total_jobs: null });
    }
  });
  app.post("/mcp", async (req, res) => {
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      // ChatGPT's connector setup sends Accept: application/json without
      // text/event-stream; without this the transport answers 406 and
      // setup fails. JSON responses keep every client working.
      enableJsonResponse: true,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.get("/mcp", (_req, res) => res.status(405).json({ error: "Use POST /mcp" }));
  app.delete("/mcp", (_req, res) => res.status(405).json({ error: "Use POST /mcp" }));
  app.listen(port, () => {
    console.log(`${PRODUCT_NAME} v${VERSION} (MCP) listening on http://localhost:${port}/mcp`);
    console.log(`Health: http://localhost:${port}/health`);
  });
}

const useHttp =
  process.env.APPLY_TRANSPORT === "http" || process.argv.includes("--http");

(useHttp ? Promise.resolve(runHttp()) : runStdio()).catch((err) => {
  console.error("Apply MCP server failed to start:", err);
  process.exit(1);
});
