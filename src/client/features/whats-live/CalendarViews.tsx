import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import { EmptyState } from "@/client/components/EmptyState";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/client/components/ui/toggle-group";
import {
  CalendarLegend,
  calendarEntries,
  type DayItem,
} from "@/client/features/whats-live/LiveCalendar";
import { ProviderIcon } from "@/client/features/whats-live/ProviderIcon";
import { weekDays, type CalendarViewMode } from "@/shared/calendarRange";
import {
  columnDate,
  formatClock,
  formatDayTitle,
  formatWeekSpan,
} from "@/client/features/whats-live/calendarLabels";
import { dayKey, type LivePost } from "@/shared/postiz";
import type { UpcomingPost } from "@/shared/postizUpcoming";

const VIEW_OPTIONS: Array<{ value: CalendarViewMode; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

const VIEW_STEP: Record<CalendarViewMode, string> = {
  day: "day",
  week: "week",
  month: "month",
};

const MONDAY_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarControls({
  view,
  label,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
}: {
  view: CalendarViewMode;
  label: string;
  onViewChange: (view: CalendarViewMode) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  const step = VIEW_STEP[view];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ToggleGroup
        variant="outline"
        size="sm"
        spacing={0}
        value={[view]}
        onValueChange={(next) => {
          const picked = next[0];
          if (picked === "day" || picked === "week" || picked === "month") {
            onViewChange(picked);
          }
        }}
        aria-label="Calendar view"
      >
        {VIEW_OPTIONS.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="px-3 aria-pressed:bg-primary/15 aria-pressed:text-primary"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="sm" onClick={onToday}>
          Today
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={`Previous ${step}`}
          onClick={onPrevious}
        >
          <ChevronLeft />
        </Button>
        <span className="min-w-44 px-1 text-center text-sm font-medium whitespace-nowrap">
          {label}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={`Next ${step}`}
          onClick={onNext}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export function calendarViewTitle(
  view: CalendarViewMode,
  focusDay: string,
  monthLabel: string,
): string {
  if (view === "month") return monthLabel;
  if (view === "day") return formatDayTitle(focusDay);
  const days = weekDays(focusDay);
  const start = days?.[0];
  const end = days?.[6];
  if (!start || !end) return monthLabel;
  return formatWeekSpan(start, end);
}

export function WeekColumns({
  focusDay,
  timeZone,
  posts,
  planned,
  pending,
  today,
  onOpenDay,
}: {
  focusDay: string;
  timeZone: string;
  posts: LivePost[];
  planned: UpcomingPost[];
  pending: boolean;
  today: string | null;
  onOpenDay: (day: string) => void;
}) {
  const days = weekDays(focusDay) ?? [];
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="overflow-x-auto">
        <div className="grid min-w-[56rem] grid-cols-7 gap-2">
          {days.map((day, index) => {
            const items = entriesOnDay(posts, planned, day, timeZone);
            const isToday = day === today;
            return (
              <section
                key={day}
                aria-label={formatDayTitle(day)}
                className={cn(
                  "flex min-h-48 flex-col gap-2 rounded-lg border border-border/80 p-2",
                  isToday ? "bg-primary/5" : "bg-background",
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpenDay(day)}
                  className="rounded-md px-1 py-0.5 text-left hover:bg-muted"
                >
                  <span className="block text-xs text-muted-foreground">
                    {MONDAY_WEEKDAYS[index]}
                  </span>
                  <time
                    dateTime={day}
                    className={cn(
                      "text-sm tabular-nums",
                      isToday ? "font-semibold text-primary" : "",
                    )}
                  >
                    {columnDate(day, days)}
                  </time>
                </button>
                {items.length === 0 && !pending ? (
                  <p className="px-1 text-xs text-muted-foreground">No posts</p>
                ) : (
                  items.map((item) => (
                    <CalendarPostCard
                      key={item.post.id}
                      item={item}
                      timeZone={timeZone}
                      compact
                    />
                  ))
                )}
              </section>
            );
          })}
        </div>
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

export function DayAgenda({
  day,
  timeZone,
  posts,
  planned,
  pending,
}: {
  day: string;
  timeZone: string;
  posts: LivePost[];
  planned: UpcomingPost[];
  pending: boolean;
}) {
  const items = entriesOnDay(posts, planned, day, timeZone);
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      {items.length === 0 && !pending ? (
        <EmptyState
          variant="plain"
          title="Nothing on this day"
          description="Nothing is published, drafted, or scheduled for this day."
        />
      ) : (
        <div className="space-y-3">
          {pending && items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Loading posts…</p>
          ) : null}
          {items.map((item) => (
            <CalendarPostCard
              key={item.post.id}
              item={item}
              timeZone={timeZone}
            />
          ))}
        </div>
      )}
      <CalendarLegend />
    </div>
  );
}

function CalendarPostCard({
  item,
  timeZone,
  compact = false,
}: {
  item: DayItem;
  timeZone: string;
  compact?: boolean;
}) {
  const planned = item.kind === "planned" ? item.post : null;
  const state = planned?.state ?? "PUBLISHED";
  const channel = channelText(item.post.channel);
  const preview =
    planned?.captionPreview ||
    previewText(item.kind === "published" ? item.post.content : "");

  return (
    <article className={entryClass(state, compact)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <ProviderIcon provider={item.post.channel.provider} />
        <time
          dateTime={item.post.publishDate}
          className="text-xs font-medium tabular-nums"
        >
          {formatClock(item.post.publishDate, timeZone)}
        </time>
        {compact ? null : (
          <Badge variant="outline" className="max-w-full">
            <span className="truncate">{channel}</span>
          </Badge>
        )}
        <StatusBadge
          state={state}
          label={planned?.statusLabel ?? "Published"}
        />
      </div>
      {compact ? (
        <p className="truncate text-xs text-muted-foreground">{channel}</p>
      ) : null}
      <p
        className={cn(
          "leading-snug",
          compact ? "line-clamp-3 text-xs" : "line-clamp-4 text-sm",
        )}
      >
        {preview || "No post text"}
      </p>
    </article>
  );
}

function StatusBadge({
  state,
  label,
}: {
  state: "PUBLISHED" | UpcomingPost["state"];
  label: string;
}) {
  if (state === "ERROR") return <Badge variant="destructive">{label}</Badge>;
  if (state === "QUEUE") return <Badge variant="info">{label}</Badge>;
  if (state === "DRAFT") return <Badge variant="outline">{label}</Badge>;
  return <Badge>{label}</Badge>;
}

function entryClass(
  state: "PUBLISHED" | UpcomingPost["state"],
  compact: boolean,
): string {
  const base = compact
    ? "space-y-1.5 rounded-lg border p-2"
    : "space-y-2 rounded-xl border p-4";
  if (state === "DRAFT") {
    return `${base} border-dashed border-foreground/35 bg-muted/40`;
  }
  if (state === "ERROR") return `${base} border-destructive/40 bg-card`;
  return `${base} border-border bg-card`;
}

function channelText(channel: LivePost["channel"]): string {
  return channel.name && channel.name !== channel.label
    ? `${channel.label} · ${channel.name}`
    : channel.label;
}

function previewText(content: string): string {
  return content
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function entriesOnDay(
  posts: LivePost[],
  planned: UpcomingPost[],
  day: string,
  timeZone: string,
): DayItem[] {
  return calendarEntries(
    posts.filter((post) => dayKey(post.publishDate, timeZone) === day),
    planned.filter((post) => dayKey(post.publishDate, timeZone) === day),
  );
}
