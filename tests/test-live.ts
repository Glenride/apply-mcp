/**
 * Apply MCP — live MCP handshake test (stdio).
 *
 * Spawns the built server over stdio against the mock Apply API and
 * drives it with the official SDK client: initialize, tools/list,
 * call every tool, resources/list, resources/read.
 */
import assert from "node:assert";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { startMockApi } from "./mock-api.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { server, base } = await startMockApi();

const transport = new StdioClientTransport({
  command: "node",
  args: [join(root, "dist", "server.js")],
  env: { ...process.env, APPLY_API_BASE: base },
  stderr: "pipe",
});
const client = new Client({ name: "apply-test", version: "1.0.0" });
await client.connect(transport);

let passed = 0;
function check(label: string, cond: boolean): void {
  assert.ok(cond, label);
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

const tools = await client.listTools();
check(
  "four tools registered",
  ["search_jobs", "list_jobs", "get_job", "job_stats"].every((t) =>
    tools.tools.some((tool) => tool.name === t),
  ),
);
check(
  "every tool carries a description, input schema, and read-only annotation",
  tools.tools.every((t) => t.description && t.inputSchema && t.annotations?.readOnlyHint === true),
);

const search = await client.callTool({
  name: "search_jobs",
  arguments: { q: "engineer" },
});
const searchData = search.structuredContent as {
  total: number;
  jobs: { id: string; apply_url: string }[];
};
check(
  "search_jobs finds the engineer posting with its apply URL",
  searchData.jobs[0]?.id === "aaaa1111bbbb2222" && searchData.jobs[0]?.apply_url.includes("example.com"),
);

const list = await client.callTool({ name: "list_jobs", arguments: { limit: 2 } });
const listData = list.structuredContent as { count: number; total: number };
check("list_jobs respects the limit", listData.count === 2 && listData.total === 3);

const get = await client.callTool({ name: "get_job", arguments: { id: "eeee5555ffff6666" } });
const getData = get.structuredContent as { found: boolean; job?: { company: string } };
check("get_job returns the full record", getData.found && getData.job?.company === "Gamma AI");

const missing = await client.callTool({ name: "get_job", arguments: { id: "0000000000000000" } });
const missingData = missing.structuredContent as { found: boolean };
check("get_job miss returns found:false", missingData.found === false);

const stats = await client.callTool({ name: "job_stats", arguments: {} });
const statsData = stats.structuredContent as { total: number; by_source: Record<string, number> };
check("job_stats returns board totals", statsData.total === 6848 && statsData.by_source.careers === 1365);

const resources = await client.listResources();
check("resources list the last-24h postings", resources.resources.length >= 1);

const read = await client.readResource({ uri: "job://aaaa1111bbbb2222" });
const text = (read.contents[0] as { text?: string }).text ?? "";
check("job:// resource reads as JSON", text.includes("Acme Robotics"));

await client.close();
server.close();
console.log(`\ntest-live: ${passed} passed`);
