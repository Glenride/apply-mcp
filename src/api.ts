/**
 * Client for Apply's public read-only JSON API.
 *
 * Endpoints (see apply.glenride.com/llms.txt):
 *   GET /api/jobs?q=&source=&age=24h|7d|all&remote=&limit=
 *   GET /api/jobs/{id}
 *   GET /api/stats
 *
 * No auth. Every call is a plain GET; nothing is ever written.
 */

import { apiBase } from "./apply.js";

export interface Job {
  id: string;
  title: string | null;
  company: string | null;
  location: string | null;
  salary: string | null;
  source: string | null;
  source_label: string;
  posted_at: string | null;
  first_seen: string | null;
  fresh_at: string | null;
  age_label: string;
  apply_url: string | null;
  detail_url: string;
}

export interface SearchResult {
  total: number;
  count: number;
  jobs: Job[];
}

export interface Stats {
  total: number;
  last_24h: number;
  last_7d: number;
  by_source: Record<string, number>;
  source_labels: Record<string, string>;
}

export interface SearchParams {
  q?: string;
  source?: string;
  age?: "24h" | "7d" | "all";
  remote?: boolean;
  limit?: number;
}

async function getJson<T>(path: string): Promise<T> {
  const url = `${apiBase()}${path}`;
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    throw new Error(`Apply API ${path} answered ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function searchJobs(params: SearchParams): Promise<SearchResult> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.source) qs.set("source", params.source);
  if (params.age) qs.set("age", params.age);
  if (params.remote) qs.set("remote", "1");
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return getJson<SearchResult>(`/jobs${suffix}`);
}

export async function getJob(id: string): Promise<Job | null> {
  const url = `${apiBase()}/jobs/${encodeURIComponent(id)}`;
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Apply API /jobs/${id} answered ${res.status} ${res.statusText}`);
  }
  const body = (await res.json()) as { job: Job };
  return body.job;
}

export async function getStats(): Promise<Stats> {
  return getJson<Stats>("/stats");
}
