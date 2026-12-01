import { useState } from "react";
import { sort } from "remeda";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import { EmptyState } from "@/client/components/EmptyState";
import { UpcomingCard } from "@/client/features/whats-live/UpcomingPosts";
import {
  dayKey,
  type CalendarMonth,
  type LivePost,
  type PostizUtm,
} from "@/shared/postiz";
import type { UpcomingPost } from "@/shared/postizUpcoming";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PREVIEW_LENGTH = 280;

export function MonthGrid({
  calendar,
  selected,
  counts,
  plannedCounts,
  pending,
  onSelect,
}: {
  calendar: CalendarMonth;
  selected: string | null;
  counts: Map<string, number>;
  plannedCounts: Map<string, PlannedDayCount>;
  pending: boolean;
  onSelect: (day: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="py-1">
            {weekday}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendar.cells.map((cell) => {
          const published = counts.get(cell.date) ?? 0;
          const planned = plannedCounts.get(cell.date) ?? EMPTY_PLANNED;
          const isSelected = cell.date === selected;
          return (
            <button
              key={cell.date}
              type="button"
              aria-pressed={isSelected}
              aria-label={dayLabel(cell.date, published, planned)}
              onClick={() => onSelect(cell.date)}
              className={`flex min-h-16 flex-col items-center justify-start rounded-md px-1 py-1.5 text-sm transition-colors hover:bg-muted ${
                isSelected ? "bg-primary/10 text-foreground" : ""
              } ${cell.inMonth ? "" : "text-muted-foreground/50"}`}
            >
              <span className="tabular-nums">{Number(cell.date.slice(8))}</span>
              <DayMarks published={published} planned={planned} />
            </button>
          );
        })}
      </div>
      <CalendarLegend />
      {pending ? (
        <p className="px-1 pt-3 text-sm text-muted-foreground">
          Loading posts…
        </p>
      ) : null}
    </div>
  );
}

export function DayList({
  day,
  timeZone,
  posts,
  planned,
  pending,
}: {
  day: string | null;
  timeZone: string;
  posts: LivePost[];
  planned: UpcomingPost[];
  pending: boolean;
}) {
  const items = dayItems(posts, planned);
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">
        {day ? formatDayHeading(day) : "Posts"}
      </h2>
      {items.length === 0 && !pending ? (
        <EmptyState
          variant="plain"
          title="Nothing on this day"
          description="Pick another day, or move to a month that has posts."
        />
      ) : (
        <div className="space-y-3">
          {pending && items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Loading posts…</p>
          ) : null}
          {items.map((item) =>
            item.kind === "published" ? (
              <PostCard key={item.post.id} post={item.post} timeZone={timeZone} />
            ) : (
              <UpcomingCard
                key={item.post.id}
                post={item.post}
                timeZone={timeZone}
              />
            ),
          )}
        </div>
      )}
    </section>
  );
}

function PostCard({ post, timeZone }: { post: LivePost; timeZone: string }) {
  const [expanded, setExpanded] = useState(false);
  const content = post.content.trim();
  const long = content.length > PREVIEW_LENGTH;
  const shown =
    expanded || !long
      ? content
      : `${content.slice(0, PREVIEW_LENGTH).trimEnd()}…`;
  const releaseUrl = httpUrl(post.releaseUrl);
  const channel =
    post.channel.name && post.channel.name !== post.channel.label
      ? `${post.channel.label} · ${post.channel.name}`
      : post.channel.label;

  return (
    <article className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{channel}</Badge>
        <Badge>Published</Badge>
        <time
          dateTime={post.publishDate}
          className="text-xs text-muted-foreground"
        >
          {formatWhen(post.publishDate, timeZone)}
        </time>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">
        {shown || "No post text"}
      </p>
      {long ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Show more"}
        </Button>
      ) : null}
      <p className="text-sm">
        <span className="text-muted-foreground">Release URL: </span>
        {releaseUrl ? (
          <a
            href={releaseUrl}
            target="_blank"
            rel="noreferrer"
            className="break-all text-foreground underline decoration-foreground/25 underline-offset-4"
          >
            {releaseUrl}
          </a>
        ) : (
          <span className="text-muted-foreground">Not available</span>
        )}
      </p>
      {post.releaseUtm ? (
        <UtmList title="Release URL tracking" utm={post.releaseUtm} />
      ) : null}
      {post.trackedLinks.map((link) => (
        <div key={link.url} className="space-y-2">
          <p className="text-sm">
            <span className="text-muted-foreground">Destination: </span>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="break-all text-foreground underline decoration-foreground/25 underline-offset-4"
            >
              {link.url}
            </a>
          </p>
          <UtmList title="Campaign tracking" utm={link.utm} />
        </div>
      ))}
    </article>
  );
}

function UtmList({ title, utm }: { title: string; utm: PostizUtm }) {
  return (
    <div className="rounded-md bg-muted/60 px-3 py-2">
      <p className="text-xs font-medium">{title}</p>
      <dl className="mt-1 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-0.5 text-xs">
        <dt className="text-muted-foreground">Source</dt>
        <dd>{utm.source ?? "Not set"}</dd>
        <dt className="text-muted-foreground">Medium</dt>
        <dd>{utm.medium ?? "Not set"}</dd>
        <dt className="text-muted-foreground">Campaign</dt>
        <dd className="break-all">{utm.campaign ?? "Not set"}</dd>
      </dl>
    </div>
  );
}

export function countByDay(posts: LivePost[], timeZone: string) {
  return countDays(posts, timeZone);
}

export type PlannedDayCount = {
  draft: number;
  scheduled: number;
  error: number;
};

const EMPTY_PLANNED: PlannedDayCount = { draft: 0, scheduled: 0, error: 0 };

export function countPlannedByDay(posts: UpcomingPost[], timeZone: string) {
  const counts = new Map<string, PlannedDayCount>();
  for (const post of posts) {
    const key = dayKey(post.publishDate, timeZone);
    if (!key) continue;
    const current = counts.get(key) ?? { ...EMPTY_PLANNED };
    if (post.state === "DRAFT") current.draft += 1;
    else if (post.state === "QUEUE") current.scheduled += 1;
    else current.error += 1;
    counts.set(key, current);
  }
  return counts;
}

function DayMarks({
  published,
  planned,
}: {
  published: number;
  planned: PlannedDayCount;
}) {
  return (
    <span className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
      {published > 0 ? (
        <span className="rounded-full bg-primary px-1.5 text-[0.625rem] font-medium text-primary-foreground tabular-nums">
          {published}
        </span>
      ) : null}
      {planned.draft > 0 ? (
        <span className="rounded-full border border-dashed border-foreground/45 px-1.5 text-[0.625rem] font-medium text-muted-foreground tabular-nums">
          {planned.draft}
        </span>
      ) : null}
      {planned.scheduled > 0 ? (
        <span className="rounded-full border border-info/60 bg-info/15 px-1.5 text-[0.625rem] font-medium text-info tabular-nums">
          {planned.scheduled}
        </span>
      ) : null}
      {planned.error > 0 ? (
        <span className="rounded-full border border-destructive/50 bg-destructive/10 px-1.5 text-[0.625rem] font-medium text-destructive tabular-nums">
          {planned.error}
        </span>
      ) : null}
    </span>
  );
}

function CalendarLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 pt-3 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full bg-primary" />
        Published
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="size-2.5 rounded-full border border-dashed border-foreground/50"
        />
        Draft
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="size-2.5 rounded-full border border-info/60 bg-info/20"
        />
        Scheduled
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="size-2.5 rounded-full border border-destructive/50 bg-destructive/20"
        />
        Error
      </li>
    </ul>
  );
}

function dayLabel(date: string, published: number, planned: PlannedDayCount) {
  const parts = [date];
  if (published > 0) {
    parts.push(
      `${published} published ${published === 1 ? "post" : "posts"}`,
    );
  }
  if (planned.draft > 0) {
    parts.push(`${planned.draft} ${planned.draft === 1 ? "draft" : "drafts"}`);
  }
  if (planned.scheduled > 0) parts.push(`${planned.scheduled} scheduled`);
  if (planned.error > 0) {
    parts.push(
      `${planned.error} ${planned.error === 1 ? "error" : "errors"}`,
    );
  }
  if (parts.length === 1) parts.push("no posts");
  return parts.join(", ");
}

type DayItem =
  | { kind: "published"; post: LivePost }
  | { kind: "planned"; post: UpcomingPost };

function dayItems(posts: LivePost[], planned: UpcomingPost[]): DayItem[] {
  const items: DayItem[] = [
    ...posts.map((post): DayItem => ({ kind: "published", post })),
    ...planned.map((post): DayItem => ({ kind: "planned", post })),
  ];
  return sort(
    items,
    (a, b) =>
      a.post.publishDate.localeCompare(b.post.publishDate) ||
      a.post.id.localeCompare(b.post.id),
  );
}

function countDays(posts: Array<{ publishDate: string }>, timeZone: string) {
  const counts = new Map<string, number>();
  for (const post of posts) {
    const key = dayKey(post.publishDate, timeZone);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function resolveSelected(
  calendar: CalendarMonth | null,
  picked: string | null,
  timeZone: string,
): string | null {
  if (!calendar) return null;
  if (picked && calendar.cells.some((cell) => cell.date === picked))
    return picked;
  const today = dayKey(new Date().toISOString(), timeZone);
  if (
    today &&
    calendar.cells.some((cell) => cell.date === today && cell.inMonth)
  ) {
    return today;
  }
  return calendar.cells.find((cell) => cell.inMonth)?.date ?? null;
}

export function shiftMonth(month: string, amount: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const shifted = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1 + amount, 1),
  );
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatWhen(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

function formatDayHeading(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  // Noon UTC stays on this calendar day in every offset, so the heading
  // matches the cell the user clicked.
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, date, 12)));
}

function httpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}
