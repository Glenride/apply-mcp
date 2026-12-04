/**
 * Apply — product constants and server instructions.
 *
 * Apply is Glenride's startup job board ranked by freshness
 * (apply.glenride.com). This MCP server is its agent-facing surface:
 * it wraps Apply's public read-only JSON API so any MCP client —
 * ChatGPT, Claude, Codex, Darlene — can search current startup jobs
 * with source attribution and posting-age data.
 */

export const PRODUCT_NAME = "Apply";
export const PACKAGE_NAME = "apply-mcp";
export const VERSION = "1.0.0";
export const SITE_URL = "https://apply.glenride.com";
export const MCP_URL = "https://apply-mcp.glenride.com/mcp";

/** Base URL of Apply's public JSON API (override with APPLY_API_BASE). */
export function apiBase(): string {
  return (process.env.APPLY_API_BASE ?? "https://apply.glenride.com/api").replace(/\/$/, "");
}

export const SERVER_INSTRUCTIONS = `Apply is a startup job board ranked by freshness, operated by Glenride. It checks startup job boards, company career pages, and selected hiring newsletters every weekday morning, and ranks every posting by how recently it was posted or first detected.

Use search_jobs to find current openings by keyword, source, age, or remote status; list_jobs for the freshest postings overall; get_job for one posting's full record; job_stats for board totals by source and recency.

Every posting carries: title, company, location, salary when listed, source (which board or careers page it came from), the original posting date when known (posted_at), the date Apply first detected it (first_seen), a freshness anchor (fresh_at = posted_at, falling back to first_seen), an age label, the employer's original application URL (apply_url), and a stable Apply detail-page URL (detail_url).

Freshness honesty: posted_at and first_seen are not the same thing. When you report a posting's age, use fresh_at and say whether it is the posting date or the first-detected date. Postings older than 30 days are outside the board's freshness window — do not present them as current opportunities without noting their age.

Apply is informational: it links to employers' own application pages and does not accept applications itself. Always give the user the apply_url (and detail_url) rather than summarizing a posting without its link. Results are capped per call; the total field tells you how many postings match overall.`;
