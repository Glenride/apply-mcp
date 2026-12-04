/**
 * Apply MCP — API client test against the mock Apply API.
 */
import assert from "node:assert";
import { startMockApi } from "./mock-api.js";

const { server, base } = await startMockApi();
process.env.APPLY_API_BASE = base;
const { searchJobs, getJob, getStats } = await import("../src/api.js");

let passed = 0;
function check(label: string, cond: boolean): void {
  assert.ok(cond, label);
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

const all = await searchJobs({});
check("search returns all fixture jobs", all.total === 3 && all.jobs.length === 3);

const eng = await searchJobs({ q: "engineer" });
check("keyword search filters by title", eng.jobs.length === 1 && eng.jobs[0].company === "Acme Robotics");

const remote = await searchJobs({ remote: true });
check("remote filter keeps remote postings", remote.jobs.length === 2);

const yc = await searchJobs({ source: "yc" });
check("source filter works", yc.jobs.length === 1 && yc.jobs[0].source_label === "YC board");

const one = await getJob("cccc3333dddd4444");
check("getJob returns the posting", one?.title === "Product Manager" && one?.posted_at === null);

const missing = await getJob("0000000000000000");
check("getJob miss returns null (404)", missing === null);

const stats = await getStats();
check("stats carries totals", stats.total === 6848 && stats.last_24h === 65 && stats.by_source.yc === 202);

server.close();
console.log(`\ntest-api: ${passed} passed`);
