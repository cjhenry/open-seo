import type { LivePost } from "@/shared/postiz";
import type { UpcomingPost } from "@/shared/postizUpcoming";

type CalendarPayload = {
  status: "ok" | "unconfigured" | "error";
  source: "live" | "fixture" | "unconfigured" | "error";
  posts: LivePost[];
  planned: UpcomingPost[];
  message: string | null;
};

type CalendarQuery = {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data?: CalendarPayload;
  refetch: () => Promise<unknown>;
};

export function collectCalendarQueries(queries: readonly CalendarQuery[]) {
  const refetch = () => {
    for (const query of queries) void query.refetch();
  };
  const thrown = queries.find((query) => query.isError);
  if (thrown) {
    return empty("error", true, thrown.error, refetch);
  }
  const data = queries.flatMap((query) => (query.data ? [query.data] : []));
  if (
    data.length !== queries.length ||
    queries.some((query) => query.isPending)
  ) {
    return empty("pending", false, null, refetch);
  }
  const failed = data.find((item) => item.status === "error");
  if (failed) {
    return {
      ...empty("error", false, null, refetch),
      source: failed.source,
      message: failed.message,
    };
  }
  const missing = data.find((item) => item.status === "unconfigured");
  if (missing) {
    return {
      ...empty("unconfigured", false, null, refetch),
      source: missing.source,
      message: missing.message,
    };
  }
  return {
    isError: false,
    error: null,
    status: "ok" as const,
    source: data.some((item) => item.source === "fixture")
      ? ("fixture" as const)
      : ("live" as const),
    message: null,
    posts: data.flatMap((item) => item.posts),
    planned: data.flatMap((item) => item.planned),
    pending: false,
    refetch,
  };
}

function empty(
  status: "error" | "pending" | "unconfigured",
  isError: boolean,
  error: unknown,
  refetch: () => void,
) {
  return {
    isError,
    error,
    status,
    source: null,
    message: null as string | null,
    posts: [] as LivePost[],
    planned: [] as UpcomingPost[],
    pending: status === "pending",
    refetch,
  };
}
