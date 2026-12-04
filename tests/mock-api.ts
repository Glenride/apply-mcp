/**
 * Shared mock of Apply's public JSON API for hermetic tests.
 * Serves three fixture postings on an ephemeral port.
 */
import { createServer, type Server } from "node:http";

export const FIXTURE_JOBS = [
  {
    id: "aaaa1111bbbb2222",
    title: "Senior Software Engineer",
    company: "Acme Robotics",
    location: "Remote — US",
    salary: "$180k–$220k",
    source: "yc",
    source_label: "YC board",
    posted_at: "2026-12-03T10:00:00+00:00",
    first_seen: "2026-12-03T11:00:00+00:00",
    fresh_at: "2026-12-03T10:00:00+00:00",
    age_label: "3h old",
    apply_url: "https://example.com/jobs/1",
    detail_url: "https://apply.glenride.com/jobs/aaaa1111bbbb2222",
  },
  {
    id: "cccc3333dddd4444",
    title: "Product Manager",
    company: "Beta Health",
    location: "New York, NY",
    salary: null,
    source: "careers",
    source_label: "Careers pages",
    posted_at: null,
    first_seen: "2026-12-02T09:00:00+00:00",
    fresh_at: "2026-12-02T09:00:00+00:00",
    age_label: "1d old",
    apply_url: "https://example.com/jobs/2",
    detail_url: "https://apply.glenride.com/jobs/cccc3333dddd4444",
  },
  {
    id: "eeee5555ffff6666",
    title: "Growth Lead",
    company: "Gamma AI",
    location: "Remote — EU",
    salary: null,
    source: "a16z",
    source_label: "a16z board",
    posted_at: "2026-11-20T08:00:00+00:00",
    first_seen: "2026-11-20T09:00:00+00:00",
    fresh_at: "2026-11-20T08:00:00+00:00",
    age_label: "13d old",
    apply_url: "https://example.com/jobs/3",
    detail_url: "https://apply.glenride.com/jobs/eeee5555ffff6666",
  },
];

export async function startMockApi(): Promise<{ server: Server; base: string }> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    res.setHeader("content-type", "application/json");
    if (url.pathname === "/api/jobs") {
      let jobs = [...FIXTURE_JOBS];
      const q = url.searchParams.get("q");
      if (q) {
        const needle = q.toLowerCase();
        jobs = jobs.filter(
          (j) => j.title.toLowerCase().includes(needle) || j.company.toLowerCase().includes(needle),
        );
      }
      const source = url.searchParams.get("source");
      if (source) jobs = jobs.filter((j) => j.source === source);
      if (url.searchParams.get("remote")) {
        jobs = jobs.filter((j) => j.location.toLowerCase().includes("remote"));
      }
      const limit = Number(url.searchParams.get("limit") ?? 25);
      res.end(JSON.stringify({ total: jobs.length, count: Math.min(jobs.length, limit), jobs: jobs.slice(0, limit) }));
      return;
    }
    const match = url.pathname.match(/^\/api\/jobs\/(.+)$/);
    if (match) {
      const job = FIXTURE_JOBS.find((j) => j.id === decodeURIComponent(match[1]));
      if (!job) {
        res.statusCode = 404;
        res.end(JSON.stringify({ message: "Not Found" }));
        return;
      }
      res.end(JSON.stringify({ job }));
      return;
    }
    if (url.pathname === "/api/stats") {
      res.end(
        JSON.stringify({
          total: 6848,
          last_24h: 65,
          last_7d: 1333,
          by_source: { yc: 202, careers: 1365, a16z: 535 },
          source_labels: { yc: "YC board", careers: "Careers pages", a16z: "a16z board" },
        }),
      );
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ message: "Not Found" }));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return { server, base: `http://localhost:${port}/api` };
}
