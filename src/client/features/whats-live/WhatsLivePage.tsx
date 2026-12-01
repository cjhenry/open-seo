import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { PageHeader } from "@/client/components/PageHeader";
import { EmptyState } from "@/client/components/EmptyState";
import { QueryError } from "@/client/components/QueryState";
import { Button } from "@/client/components/ui/button";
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
  DayList,
  MonthGrid,
  countByDay,
  countPlannedByDay,
  resolveSelected,
} from "@/client/features/whats-live/LiveCalendar";
import {
  CalendarControls,
  DayAgenda,
  WeekColumns,
  calendarViewTitle,
} from "@/client/features/whats-live/CalendarViews";
import { collectCalendarQueries } from "@/client/features/whats-live/calendarQueryState";
import { UpcomingPosts } from "@/client/features/whats-live/UpcomingPosts";
import {
  monthsForCalendarView,
  postsOnDays,
  shiftCalendarDay,
  shiftMonth,
  weekDays,
  type CalendarViewMode,
} from "@/shared/calendarRange";
import { calendarMonth, currentMonthKey, dayKey } from "@/shared/postiz";
import { CAYMAN_TIME_ZONE, type UpcomingPost } from "@/shared/postizUpcoming";

const whatsLiveRoute = getRouteApi("/_app/whats-live");

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function WhatsLivePage() {
  const timeZone = browserTimeZone();
  const search = whatsLiveRoute.useSearch();
  const navigate = whatsLiveRoute.useNavigate();
  const calendarView = search.view ?? "month";
  const [month, setMonth] = useState(() => currentMonthKey(timeZone));
  const [focusDay, setFocusDay] = useState(
    () =>
      dayKey(new Date().toISOString(), timeZone) ??
      `${currentMonthKey(timeZone)}-01`,
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<"live" | "upcoming">("live");
  const calendar = calendarMonth(month, timeZone);
  const months = useMemo(
    () => monthsForCalendarView(calendarView, month, focusDay),
    [calendarView, month, focusDay],
  );
  const monthQueries = useQueries({
    queries: months.map((key) => whatsLiveQueryOptions(key, timeZone)),
  });
  const upcomingQuery = useQuery({
    ...whatsLiveUpcomingQueryOptions(),
    enabled: tab === "upcoming",
  });
  const collected = collectCalendarQueries(monthQueries);
  const visibleDays =
    calendarView === "week"
      ? (weekDays(focusDay) ?? [])
      : calendarView === "day"
        ? [focusDay]
        : null;
  const posts =
    collected.status === "ok"
      ? visibleDays
        ? postsOnDays([collected.posts], visibleDays, timeZone)
        : collected.posts
      : [];
  const planned =
    collected.status === "ok"
      ? visibleDays
        ? postsOnDays([collected.planned], visibleDays, timeZone)
        : collected.planned
      : [];
  const upcoming =
    upcomingQuery.data?.status === "ok" ? upcomingQuery.data.posts : [];
  const today = dayKey(new Date().toISOString(), timeZone);
  const selected = resolveSelected(calendar, picked, timeZone);
  const dayPosts = posts.filter(
    (post) => dayKey(post.publishDate, timeZone) === selected,
  );
  const dayPlanned = planned.filter(
    (post) => dayKey(post.publishDate, timeZone) === selected,
  );
  const counts = countByDay(posts, timeZone);
  const plannedCounts = countPlannedByDay(planned, timeZone);
  const label = calendarViewTitle(
    calendarView,
    focusDay,
    calendar?.label ?? month,
  );

  function selectView(next: CalendarViewMode) {
    if (next === calendarView) return;
    if (calendarView === "month" && next !== "month") {
      const day = resolveSelected(calendar, picked, timeZone);
      if (day) setFocusDay(day);
    }
    if (next === "month") {
      const nextMonth = focusDay.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(nextMonth)) setMonth(nextMonth);
      setPicked(focusDay);
    }
    void navigate({
      search: (current) => ({
        ...current,
        view: next === "month" ? undefined : next,
      }),
      replace: true,
    });
  }

  function step(amount: number) {
    if (calendarView === "month") {
      setMonth((current) => shiftMonth(current, amount));
      return;
    }
    const delta = calendarView === "week" ? amount * 7 : amount;
    setFocusDay((current) => shiftCalendarDay(current, delta) ?? current);
  }

  function goToday() {
    if (!today) return;
    setFocusDay(today);
    setMonth(today.slice(0, 7));
    setPicked(today);
  }

  function openDay(day: string) {
    setFocusDay(day);
    void navigate({
      search: (current) => ({ ...current, view: "day" }),
      replace: true,
    });
  }

  return (
    <div className="h-full overflow-auto px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <PageHeader
          title="What's live"
          description={
            tab === "live"
              ? `Published posts, drafts, scheduled posts, and errors on one calendar. Times shown in ${timeZone}. Read-only.`
              : `Drafts and scheduled posts for the next 30 days. Times shown in ${CAYMAN_TIME_ZONE}. Read-only.`
          }
          actions={
            tab === "live" ? (
              <CalendarControls
                view={calendarView}
                label={label}
                onViewChange={selectView}
                onPrevious={() => step(-1)}
                onNext={() => step(1)}
                onToday={goToday}
              />
            ) : null
          }
        />

        {collected.source === "fixture" ? (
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
          value={tab}
          onValueChange={(value) => {
            setTab(value === "upcoming" ? "upcoming" : "live");
          }}
        >
          <TabsList aria-label="What's live">
            <TabsTrigger value="live">Calendar</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          </TabsList>
          {tab === "upcoming" ? (
            <UpcomingView query={upcomingQuery} posts={upcoming} />
          ) : collected.isError ? (
            <QueryError
              error={collected.error}
              fallback="Couldn't load posts."
              onRetry={collected.refetch}
            />
          ) : collected.status === "unconfigured" ? (
            <EmptyState
              title="Postiz is not connected"
              description="Set POSTIZ_API_URL to your Postiz API root, for example https://social.ict365.ky/api, and POSTIZ_WORK_API_KEY to the work key Postiz ops already uses. Or set POSTIZ_USE_FIXTURES=true to preview this calendar with sample posts."
            />
          ) : collected.status === "error" ? (
            <EmptyState
              kind="error"
              title="Couldn't load posts"
              description={collected.message}
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={collected.refetch}
                >
                  Try again
                </Button>
              }
            />
          ) : calendarView === "week" ? (
            <WeekColumns
              focusDay={focusDay}
              timeZone={timeZone}
              posts={posts}
              planned={planned}
              pending={collected.pending}
              today={today}
              onOpenDay={openDay}
            />
          ) : calendarView === "day" ? (
            <DayAgenda
              day={focusDay}
              timeZone={timeZone}
              posts={posts}
              planned={planned}
              pending={collected.pending}
            />
          ) : calendar ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
              <MonthGrid
                calendar={calendar}
                selected={selected}
                counts={counts}
                plannedCounts={plannedCounts}
                pending={collected.pending}
                onSelect={setPicked}
              />
              <DayList
                day={selected}
                timeZone={timeZone}
                posts={dayPosts}
                planned={dayPlanned}
                pending={collected.pending}
              />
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
