/**
 * Apply MCP — streamable HTTP transport test.
 *
 * Spawns the built server in HTTP mode (against the mock Apply API)
 * and drives it with the official SDK client over StreamableHTTP:
 * initialize, tools/list, one tool call, /health, plus the ChatGPT
 * JSON-only Accept regression.
 */
import assert from "node:assert";
import { spawn, type ChildProcess } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { startMockApi } from "./mock-api.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8797;
const base = `http://localhost:${PORT}`;
const { server: mock, base: apiBase } = await startMockApi();

const proc: ChildProcess = spawn("node", [join(root, "dist", "server.js")], {
  env: { ...process.env, APPLY_TRANSPORT: "http", APPLY_PORT: String(PORT), APPLY_API_BASE: apiBase },
  stdio: ["ignore", "pipe", "pipe"],
});

async function waitForHealth(): Promise<void> {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("server did not come up on /health");
}

let passed = 0;
function check(label: string, cond: boolean): void {
  assert.ok(cond, label);
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

try {
  await waitForHealth();
  const health = (await (await fetch(`${base}/health`)).json()) as {
    ok: boolean;
    app: string;
    total_jobs: number;
  };
  check("/health reports ok with a job total", health.ok && health.app === "apply-mcp" && health.total_jobs === 6848);

  const client = new Client({ name: "apply-http-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));

  const tools = await client.listTools();
  check("tools/list over HTTP returns four tools", tools.tools.length === 4);
  check(
    "tools carry read-only annotations",
    tools.tools.every((t) => t.annotations?.readOnlyHint === true),
  );

  const search = await client.callTool({
    name: "search_jobs",
    arguments: { remote: true },
  });
  const data = search.structuredContent as { count: number };
  check("search_jobs over HTTP filters remote", data.count === 2);

  await client.close();

  // Regression: ChatGPT's connector setup sends Accept: application/json
  // only. The SDK transport 406s that; the server must normalize it and
  // answer with plain JSON.
  const rawInit = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "json-only-test", version: "1.0" },
      },
    }),
  });
  const rawBody = (await rawInit.json()) as { result?: { serverInfo?: { name?: string } } };
  check(
    "initialize with Accept: application/json only succeeds (ChatGPT setup)",
    rawInit.ok && rawBody.result?.serverInfo?.name === "Apply",
  );

  const challenge = await (await fetch(`${base}/.well-known/openai-apps-challenge`)).text();
  check("well-known challenge route answers", challenge.length > 0);
} finally {
  proc.kill();
  mock.close();
}

console.log(`\ntest-http: ${passed} passed`);
