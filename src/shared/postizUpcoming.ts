import { sort } from "remeda";
import {
  channelOf,
  httpUrl,
  type LivePost,
  type PostizPostRecord,
} from "@/shared/postiz";

/** America/Cayman has no daylight saving; it stays UTC−5. */
export const CAYMAN_TIME_ZONE = "America/Cayman";

/** Drafts, scheduled posts, and failed posts shown on the Upcoming view. */
const UPCOMING_HORIZON_MS = 30 * 24 * 60 * 60 * 1000;

const CAPTION_PREVIEW_LENGTH = 140;

export type UpcomingPostState = "DRAFT" | "QUEUE" | "ERROR";

export type UpcomingPost = {
  id: string;
  state: UpcomingPostState;
  statusLabel: "Draft" | "Scheduled" | "Error";
  publishDate: string;
  captionPreview: string;
  channel: LivePost["channel"];
  /** Postiz `/p/:id` preview when the API origin is known, else the release URL. */
  linkUrl: string | null;
  linkKind: "preview" | "release" | null;
};

const UPCOMING_STATUS: Record<
  string,
  Pick<UpcomingPost, "state" | "statusLabel">
> = {
  DRAFT: { state: "DRAFT", statusLabel: "Draft" },
  QUEUE: { state: "QUEUE", statusLabel: "Scheduled" },
  ERROR: { state: "ERROR", statusLabel: "Error" },
};

/**
 * Draft, scheduled, and error posts whose publish time falls in
 * `[start, end]`, soonest first. Published posts are left out.
 */
export function toPlannedPosts(
  records: PostizPostRecord[],
  options: { start: Date; end: Date; previewOrigin?: string | null },
): UpcomingPost[] {
  const start = options.start.getTime();
  const end = options.end.getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return [];
  const posts: UpcomingPost[] = [];
  for (const record of records) {
    const status = UPCOMING_STATUS[record.state.trim().toUpperCase()];
    if (!status) continue;
    const time = new Date(record.publishDate).getTime();
    if (Number.isNaN(time) || time < start || time > end) continue;
    const releaseUrl = httpUrl(record.releaseUrl);
    const previewUrl = previewLink(options.previewOrigin, record.id);
    posts.push({
      id: record.id,
      state: status.state,
      statusLabel: status.statusLabel,
      publishDate: record.publishDate,
      captionPreview: captionPreview(record.content),
      channel: channelOf(record),
      linkUrl: previewUrl ?? releaseUrl,
      linkKind: previewUrl ? "preview" : releaseUrl ? "release" : null,
    });
  }
  return sort(
    posts,
    (a, b) =>
      a.publishDate.localeCompare(b.publishDate) || a.id.localeCompare(b.id),
  );
}

/**
 * Draft, scheduled, and error posts from `now` through the next 30 days,
 * soonest first.
 */
export function toUpcomingPosts(
  records: PostizPostRecord[],
  options: { now: Date; previewOrigin?: string | null },
): UpcomingPost[] {
  const start = options.now.getTime();
  return toPlannedPosts(records, {
    start: options.now,
    end: new Date(start + UPCOMING_HORIZON_MS),
    previewOrigin: options.previewOrigin,
  });
}

/** Exact inclusive window shown to the reader, from `now` through 30 days. */
export function upcomingWindow(now: Date): {
  startIso: string;
  endIso: string;
} {
  return {
    startIso: now.toISOString(),
    endIso: new Date(now.getTime() + UPCOMING_HORIZON_MS).toISOString(),
  };
}

/**
 * Postiz query window rounded to `bucketMs`, so requests in the same bucket
 * share one cache entry. The fetch is slightly wider than `upcomingWindow`;
 * callers still drop posts outside the exact window.
 */
export function upcomingFetchWindow(
  now: Date,
  bucketMs: number,
): { startIso: string; endIso: string } {
  const bucket = Math.floor(bucketMs);
  const start =
    bucket > 0 ? Math.floor(now.getTime() / bucket) * bucket : now.getTime();
  const end = start + UPCOMING_HORIZON_MS + (bucket > 0 ? bucket : 0);
  return {
    startIso: new Date(start).toISOString(),
    endIso: new Date(end).toISOString(),
  };
}

/**
 * Wall clock in America/Cayman, for example
 * "Tue, Dec 1, 2026, 4:00 PM Cayman".
 */
export function formatCaymanDateTime(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: CAYMAN_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${clock} Cayman`;
}

function captionPreview(content: string): string {
  const text = decodeBasicEntities(
    content
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= CAPTION_PREVIEW_LENGTH) return text;
  return `${text.slice(0, CAPTION_PREVIEW_LENGTH).trimEnd()}…`;
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function previewLink(
  origin: string | null | undefined,
  postId: string,
): string | null {
  if (!origin || !postId) return null;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return `${url.origin}/p/${encodeURIComponent(postId)}`;
  } catch {
    return null;
  }
}
