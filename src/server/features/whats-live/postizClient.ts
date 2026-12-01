import { z } from "zod";
import { readBoundedText } from "@/server/lib/scrape";
import type { PostizPostRecord } from "@/shared/postiz";

const REQUEST_TIMEOUT_MS = 15_000;
/** List responses are reused for this long. Upcoming queries bucket to it. */
export const POSTIZ_LIST_CACHE_MS = 5 * 60 * 1000;
const CACHE_LIMIT = 24;

const rawPostSchema = z.object({
  id: z.string().min(1),
  content: z.string().nullish(),
  publishDate: z.string().min(1),
  releaseURL: z.string().nullish(),
  releaseUrl: z.string().nullish(),
  state: z.string(),
  settings: z.unknown().optional(),
  integration: z
    .object({
      providerIdentifier: z.string().nullish(),
      name: z.string().nullish(),
    })
    .nullish(),
});

const cache = new Map<string, { at: number; records: PostizPostRecord[] }>();

export class PostizRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostizRequestError";
  }
}

/**
 * GET `{apiRoot}/posts` for a date window. Postiz has no state filter, so the
 * caller keeps the states it wants. This is the only Postiz request.
 */
export async function fetchPostizPosts(
  config: { apiRoot: string; apiKey: string },
  startIso: string,
  endIso: string,
): Promise<PostizPostRecord[]> {
  const url = new URL(`${config.apiRoot}/posts`);
  url.searchParams.set("startDate", startIso);
  url.searchParams.set("endDate", endIso);
  const cacheKey = `${config.apiRoot}|${startIso}|${endIso}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      // Postiz expects the work key itself, not a Bearer token.
      Authorization: config.apiKey,
    },
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response.status >= 300 && response.status < 400) {
    throw new PostizRequestError(
      "Postiz redirected the request. Check POSTIZ_API_URL.",
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new PostizRequestError(
      "Postiz rejected POSTIZ_WORK_API_KEY. Use the existing work key.",
    );
  }
  if (response.status === 429) {
    throw new PostizRequestError(
      "Postiz rate limit reached (30 requests an hour). Try again in a little while.",
    );
  }
  if (!response.ok) {
    throw new PostizRequestError(
      "Postiz could not be reached. Check POSTIZ_API_URL.",
    );
  }

  const text = await readBoundedText(response);
  let body: unknown;
  try {
    body = JSON.parse(text ?? "");
  } catch {
    throw new PostizRequestError("Postiz returned an unexpected response.");
  }
  const records = parsePostRecords(body);
  if (!records) {
    throw new PostizRequestError("Postiz returned an unexpected response.");
  }
  writeCache(cacheKey, records);
  return records;
}

/**
 * `POSTIZ_API_URL` is the API root (`https://host/api`). A root that already
 * ends in `/public/v1` is used as-is. The office Postiz root is
 * `https://social.ict365.ky/api`. This URL is operator configuration, including
 * a Postiz on a private host, so it is not sent through the public crawl gateway.
 */
export function postizPublicRoot(apiUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(apiUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;
  const path = parsed.pathname.replace(/\/+$/, "");
  const root = path.endsWith("/public/v1") ? path : `${path}/public/v1`;
  return `${parsed.origin}${root}`;
}

function parsePostRecords(body: unknown): PostizPostRecord[] | null {
  const list = Array.isArray(body)
    ? body
    : isRecord(body) && Array.isArray(body.posts)
      ? body.posts
      : null;
  if (!list) return null;
  const records: PostizPostRecord[] = [];
  for (const item of list) {
    const parsed = rawPostSchema.safeParse(item);
    if (!parsed.success) continue;
    records.push({
      id: parsed.data.id,
      content: parsed.data.content ?? "",
      publishDate: parsed.data.publishDate,
      releaseUrl: parsed.data.releaseURL ?? parsed.data.releaseUrl ?? null,
      state: parsed.data.state,
      settings: parsed.data.settings ?? null,
      provider: parsed.data.integration?.providerIdentifier ?? null,
      channelName: parsed.data.integration?.name ?? null,
    });
  }
  return records;
}

function readCache(key: string): PostizPostRecord[] | null {
  // Vitest reuses this module, so a cached month would leak between tests.
  if (process.env.VITEST) return null;
  const hit = cache.get(key);
  if (!hit || Date.now() - hit.at > POSTIZ_LIST_CACHE_MS) return null;
  return hit.records;
}

function writeCache(key: string, records: PostizPostRecord[]) {
  if (process.env.VITEST) return;
  cache.set(key, { at: Date.now(), records });
  if (cache.size <= CACHE_LIMIT) return;
  const oldest = cache.keys().next().value;
  if (oldest) cache.delete(oldest);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
