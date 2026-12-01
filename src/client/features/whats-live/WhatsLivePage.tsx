import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { PageHeader } from "@/client/components/PageHeader";
import { EmptyState } from "@/client/components/EmptyState";
import { QueryError } from "@/client/components/QueryState";
import { Button } from "@/client/components/ui/button";
import { Switch } from "@/client/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/client/components/ui/tabs";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/client/components/ui/alert";
import {
  whatsLiveQueryOptions,
  whatsLiveUpcomingQueryOptions,
} from "@/client/features/whats-live/whatsLiveQueries";
import {
  countByDay,
  countUpcomingByDay,
  DayList,
  MonthGrid,
  resolveSelected,
  shiftMonth,
} from "@/client/features/whats-live/LiveCalendar";
import { UpcomingPosts } from "@/client/features/whats-live/UpcomingPosts";
import { calendarMonth, currentMonthKey, dayKey } from "@/shared/postiz";
import { CAYMAN_TIME_ZONE, type UpcomingPost } from "@/shared/postizUpcoming";

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function WhatsLivePage() {
  const timeZone = browserTimeZone();
  const [month, setMonth] = useState(() => currentMonthKey(timeZone));
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<"live" | "upcoming">("live");
  const [showUpcoming, setShowUpcoming] = useState(false);
  const calendar = calendarMonth(month, timeZone);
  const postsQuery = useQuery({
    ...whatsLiveQueryOptions(month, timeZone),
    enabled: calendar !== null,
  });
  const upcomingQuery = useQuery({
    ...whatsLiveUpcomingQueryOptions(),
    enabled: view === "upcoming" || showUpcoming,
  });
  const posts = postsQuery.data?.status === "ok" ? postsQuery.data.posts : [];
  const upcoming =
    upcomingQuery.data?.status === "ok" ? upcomingQuery.data.posts : [];
  const selected = resolveSelected(calendar, picked, timeZone);
  const dayPosts = posts.filter(
    (post) => dayKey(post.publishDate, timeZone) === selected,
  );
  const dayUpcoming = showUpcoming
    ? upcoming.filter((post) => dayKey(post.publishDate, timeZone) === selected)
    : [];
  const counts = countByDay(posts, timeZone);
  const upcomingCounts = showUpcoming
    ? countUpcomingByDay(upcoming, timeZone)
    : undefined;

  return (
    <div className="h-full overflow-auto px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <PageHeader
          title="What's live"
          description={
            view === "live"
              ? `Published social posts. Times shown in ${timeZone}.`
              : `Drafts and scheduled posts for the next 30 days. Times shown in ${CAYMAN_TIME_ZONE}. Read-only.`
          }
          actions={
            view === "live" && calendar ? (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous month"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                >
                  <ChevronLeft />
                </Button>
                <span className="min-w-32 text-center text-sm font-medium">
                  {calendar.label}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next month"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                >
                  <ChevronRight />
                </Button>
              </div>
            ) : null
          }
        />

        {postsQuery.data?.source === "fixture" ? (
          <Alert variant="info">
            <Info />
            <AlertTitle>Sample posts</AlertTitle>
            <AlertDescription>
              Postiz is not connected. Set POSTIZ_API_URL and
              POSTIZ_WORK_API_KEY, and leave POSTIZ_USE_FIXTURES unset, to read
              published posts and upcoming drafts. The key is the existing
              Postiz work key.
            </AlertDescription>
          </Alert>
        ) : null}

        <Tabs
          value={view}
          onValueChange={(value) => {
            setView(value === "upcoming" ? "upcoming" : "live");
          }}
        >
          <TabsList aria-label="What's live">
            <TabsTrigger value="live">Live</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          </TabsList>
          {view === "upcoming" ? (
            <UpcomingView query={upcomingQuery} posts={upcoming} />
          ) : postsQuery.isError ? (
            <QueryError
              error={postsQuery.error}
              fallback="Couldn't load published posts."
              onRetry={() => void postsQuery.refetch()}
            />
          ) : postsQuery.data?.status === "unconfigured" ? (
            <EmptyState
              title="Postiz is not connected"
              description="Set POSTIZ_API_URL to your Postiz API root, for example https://social.ict365.ky/api, and POSTIZ_WORK_API_KEY to the work key Postiz ops already uses. Or set POSTIZ_USE_FIXTURES=true to preview this calendar with sample posts."
            />
          ) : postsQuery.data?.status === "error" ? (
            <EmptyState
              kind="error"
              title="Couldn't load published posts"
              description={postsQuery.data.message}
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void postsQuery.refetch()}
                >
                  Try again
                </Button>
              }
            />
          ) : calendar ? (
            <div className="space-y-3">
              <div className="flex items-center justify-end gap-2">
                <label
                  htmlFor="show-upcoming-calendar"
                  className="text-sm text-muted-foreground"
                >
                  Show drafts and scheduled
                </label>
                <Switch
                  id="show-upcoming-calendar"
                  checked={showUpcoming}
                  onCheckedChange={setShowUpcoming}
                  aria-label="Show drafts and scheduled posts on the calendar"
                />
              </div>
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
                <MonthGrid
                  calendar={calendar}
                  selected={selected}
                  counts={counts}
                  upcomingCounts={upcomingCounts}
                  pending={postsQuery.isPending}
                  upcomingPending={showUpcoming && upcomingQuery.isPending}
                  onSelect={setPicked}
                />
                <DayList
                  day={selected}
                  timeZone={timeZone}
                  posts={dayPosts}
                  upcoming={showUpcoming ? dayUpcoming : undefined}
                  pending={postsQuery.isPending}
                />
              </div>
            </div>
          ) : null}
        </Tabs>
      </div>
    </div>
  );
}

function UpcomingView({
  query,
  posts,
}: {
  query: {
    isError: boolean;
    isPending: boolean;
    error: unknown;
    data?: {
      status: "ok" | "unconfigured" | "error";
      message: string | null;
    };
    refetch: () => Promise<unknown>;
  };
  posts: UpcomingPost[];
}) {
  if (query.isError) {
    return (
      <QueryError
        error={query.error}
        fallback="Couldn't load upcoming posts."
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data?.status === "unconfigured") {
    return (
      <EmptyState
        title="Postiz is not connected"
        description="Set POSTIZ_API_URL to your Postiz API root, for example https://social.ict365.ky/api, and POSTIZ_WORK_API_KEY to the work key Postiz ops already uses. Or set POSTIZ_USE_FIXTURES=true to preview upcoming drafts."
      />
    );
  }
  if (query.data?.status === "error") {
    return (
      <EmptyState
        kind="error"
        title="Couldn't load upcoming posts"
        description={query.data.message}
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        }
      />
    );
  }
  return <UpcomingPosts posts={posts} pending={query.isPending} />;
}
