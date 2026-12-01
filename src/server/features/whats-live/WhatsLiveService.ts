import { getOptionalEnvValue } from "@/server/lib/runtime-env";
import {
  calendarMonth,
  toPublishedLivePosts,
  zonedTimeToUtc,
  type CalendarMonth,
  type LivePost,
  type PostizPostRecord,
} from "@/shared/postiz";
import {
  toPlannedPosts,
  toUpcomingPosts,
  upcomingFetchWindow,
  upcomingWindow,
  type UpcomingPost,
} from "@/shared/postizUpcoming";
import {
  POSTIZ_LIST_CACHE_MS,
  PostizRequestError,
  fetchPostizPosts,
  postizPublicRoot,
} from "@/server/features/whats-live/postizClient";

type WhatsLiveResult = {
  status: "ok" | "unconfigured" | "error";
  source: "live" | "fixture" | "unconfigured" | "error";
  month: string;
  timeZone: string;
  posts: LivePost[];
  /** Drafts, scheduled posts, and errors in the same month window. */
  planned: UpcomingPost[];
  message: string | null;
};

type WhatsLiveUpcomingResult = {
  status: "ok" | "unconfigured" | "error";
  source: "live" | "fixture" | "unconfigured" | "error";
  timeZone: "America/Cayman";
  range: { startIso: string; endIso: string };
  posts: UpcomingPost[];
  message: string | null;
};

/**
 * Preview links for the office fixture drafts. Live mode uses the origin of
 * POSTIZ_API_URL instead, and never calls this host.
 */
const FIXTURE_PREVIEW_ORIGIN = "https://social.ict365.ky";

export const WhatsLiveService = {
  async list(input: {
    month: string;
    timeZone: string;
  }): Promise<WhatsLiveResult> {
    const month = calendarMonth(input.month, input.timeZone);
    if (!month) {
      return {
        status: "error",
        source: "error",
        month: input.month,
        timeZone: input.timeZone,
        posts: [],
        planned: [],
        message: "Choose a valid month and time zone.",
      };
    }

    const config = await readConfig();
    if (config.mode === "invalid-url") {
      return emptyResult(month, "error", "error", postizUrlMessage());
    }
    if (config.mode === "incomplete") {
      return emptyResult(
        month,
        "error",
        "error",
        "Set both POSTIZ_API_URL and POSTIZ_WORK_API_KEY. The key is the existing Postiz work key.",
      );
    }
    if (config.mode === "unconfigured") {
      return emptyResult(
        month,
        "unconfigured",
        "unconfigured",
        "Set POSTIZ_API_URL and POSTIZ_WORK_API_KEY to read published posts.",
      );
    }
    if (config.mode === "fixture") {
      const records = fixtureRecords(month);
      return result(month, "ok", "fixture", {
        posts: toPublishedLivePosts(records),
        planned: plannedInMonth(records, month, FIXTURE_PREVIEW_ORIGIN),
        message: null,
      });
    }

    try {
      const records = await fetchPostizPosts(
        config,
        month.startIso,
        month.endIso,
      );
      return result(month, "ok", "live", {
        posts: toPublishedLivePosts(records),
        planned: plannedInMonth(records, month, new URL(config.apiRoot).origin),
        message: null,
      });
    } catch (error) {
      const message = postizErrorMessage(error);
      console.warn(`[whats-live] ${message}`);
      return emptyResult(month, "error", "error", message);
    }
  },

  /**
   * Drafts, scheduled posts, and errors from now through the next 30 days.
   * Read-only: the only Postiz call is GET /posts.
   */
  async listUpcoming(input?: { now?: Date }): Promise<WhatsLiveUpcomingResult> {
    const now = input?.now ?? new Date();
    if (Number.isNaN(now.getTime())) {
      return upcomingResult(
        "error",
        "error",
        { startIso: "", endIso: "" },
        [],
        "Choose a valid date.",
      );
    }
    const range = upcomingWindow(now);
    const config = await readConfig();
    if (config.mode === "invalid-url") {
      return upcomingResult("error", "error", range, [], postizUrlMessage());
    }
    if (config.mode === "incomplete") {
      return upcomingResult(
        "error",
        "error",
        range,
        [],
        "Set both POSTIZ_API_URL and POSTIZ_WORK_API_KEY. The key is the existing Postiz work key.",
      );
    }
    if (config.mode === "unconfigured") {
      return upcomingResult(
        "unconfigured",
        "unconfigured",
        range,
        [],
        "Set POSTIZ_API_URL and POSTIZ_WORK_API_KEY to read drafts and scheduled posts.",
      );
    }
    if (config.mode === "fixture") {
      return upcomingResult(
        "ok",
        "fixture",
        range,
        toUpcomingPosts(fixtureUpcomingRecords(), {
          now,
          previewOrigin: FIXTURE_PREVIEW_ORIGIN,
        }),
        null,
      );
    }

    try {
      const previewOrigin = new URL(config.apiRoot).origin;
      const fetchWindow = upcomingFetchWindow(now, POSTIZ_LIST_CACHE_MS);
      return upcomingResult(
        "ok",
        "live",
        range,
        toUpcomingPosts(
          await fetchPostizPosts(
            config,
            fetchWindow.startIso,
            fetchWindow.endIso,
          ),
          {
            now,
            previewOrigin,
          },
        ),
        null,
      );
    } catch (error) {
      const message = postizErrorMessage(error);
      console.warn(`[whats-live] ${message}`);
      return upcomingResult("error", "error", range, [], message);
    }
  },
};

async function readConfig(): Promise<
  | { mode: "live"; apiRoot: string; apiKey: string }
  | { mode: "fixture" }
  | { mode: "unconfigured" }
  | { mode: "incomplete" }
  | { mode: "invalid-url" }
> {
  const apiKey = await getOptionalEnvValue("POSTIZ_WORK_API_KEY");
  const apiUrl = await getOptionalEnvValue("POSTIZ_API_URL");
  const fixtures = await getOptionalEnvValue("POSTIZ_USE_FIXTURES");
  if (apiKey && apiUrl) {
    const apiRoot = postizPublicRoot(apiUrl);
    if (!apiRoot) return { mode: "invalid-url" };
    return { mode: "live", apiRoot, apiKey };
  }
  if (apiKey || apiUrl) return { mode: "incomplete" };
  if (fixturesEnabled(fixtures)) return { mode: "fixture" };
  return { mode: "unconfigured" };
}

function fixtureRecords(month: CalendarMonth): PostizPostRecord[] {
  const [year, monthNumber] = month.month.split("-").map(Number);
  const at = (day: number, hour: number) =>
    zonedTimeToUtc({
      year: year ?? 2026,
      month: monthNumber ?? 1,
      day,
      hour,
      minute: 0,
      timeZone: month.timeZone,
    }).toISOString();
  return [
    {
      id: "fixture-day-one",
      state: "PUBLISHED",
      publishDate: at(1, 9),
      content: "Already live: a short note from the office.",
      releaseUrl: "https://www.facebook.com/example/posts/day-one",
      settings: null,
      provider: "facebook",
      channelName: "Example Page",
    },
    {
      id: "fixture-facebook",
      state: "PUBLISHED",
      publishDate: at(3, 10),
      content:
        "Open house this Saturday. Details: https://www.example.com/events/open-house?utm_source=postiz&utm_medium=social&utm_campaign=facebook-open-house",
      releaseUrl: "https://www.facebook.com/example/posts/fixture",
      settings: null,
      provider: "facebook",
      channelName: "Example Page",
    },
    {
      id: "fixture-linkedin",
      state: "PUBLISHED",
      publishDate: at(5, 15),
      content: "A short guide for teams planning their search content.",
      releaseUrl: "https://www.linkedin.com/feed/update/fixture",
      settings: {
        url: "https://www.example.com/guides/search?utm_source=postiz&utm_medium=social&utm_campaign=linkedin-search-guide",
      },
      provider: "linkedin-page",
      channelName: "Example Page",
    },
    {
      id: "fixture-x",
      state: "PUBLISHED",
      publishDate: at(12, 9),
      content: "Shipping a small site fix today.",
      releaseUrl: "https://x.com/example/status/fixture",
      settings: null,
      provider: "twitter",
      channelName: "Example",
    },
    {
      id: "fixture-draft",
      state: "DRAFT",
      publishDate: at(3, 11),
      content: "A draft for later in the week.",
      releaseUrl: null,
      settings: null,
      provider: "facebook",
      channelName: "Example Page",
    },
    ...fixtureUpcomingRecords(),
  ];
}

function plannedInMonth(
  records: PostizPostRecord[],
  month: CalendarMonth,
  previewOrigin: string,
): UpcomingPost[] {
  return toPlannedPosts(records, {
    start: new Date(month.startIso),
    end: new Date(month.endIso),
    previewOrigin,
  });
}

/** Office drafts used when Postiz cannot be reached and fixtures are on. */
function fixtureUpcomingRecords(): PostizPostRecord[] {
  const caption = "<p>Is it official? Check before you click.</p>";
  return [
    {
      id: "cmx4qiy0w0006lmajjdvxpghr",
      state: "DRAFT",
      publishDate: "2026-12-01T21:00:00.000Z",
      content: caption,
      releaseUrl: null,
      settings: null,
      provider: "facebook",
      channelName: "ICT 365",
    },
    {
      id: "cmx4oqj5w0000lmaj1n4c09n0",
      state: "DRAFT",
      publishDate: "2026-12-01T22:00:00.000Z",
      content: caption,
      releaseUrl: null,
      settings: null,
      provider: "linkedin-page",
      channelName: "ICT365",
    },
  ];
}

function fixturesEnabled(value: string | undefined): boolean {
  return ["1", "true", "yes"].includes((value ?? "").trim().toLowerCase());
}

function postizUrlMessage(): string {
  return "POSTIZ_API_URL must be an http(s) URL, for example https://social.ict365.ky/api.";
}

function result(
  month: CalendarMonth,
  status: WhatsLiveResult["status"],
  source: WhatsLiveResult["source"],
  fields: {
    posts: LivePost[];
    planned: UpcomingPost[];
    message: string | null;
  },
): WhatsLiveResult {
  return {
    status,
    source,
    month: month.month,
    timeZone: month.timeZone,
    ...fields,
  };
}

function emptyResult(
  month: CalendarMonth,
  status: WhatsLiveResult["status"],
  source: WhatsLiveResult["source"],
  message: string,
): WhatsLiveResult {
  return result(month, status, source, {
    posts: [],
    planned: [],
    message,
  });
}

function upcomingResult(
  status: WhatsLiveUpcomingResult["status"],
  source: WhatsLiveUpcomingResult["source"],
  range: WhatsLiveUpcomingResult["range"],
  posts: UpcomingPost[],
  message: string | null,
): WhatsLiveUpcomingResult {
  return {
    status,
    source,
    timeZone: "America/Cayman",
    range,
    posts,
    message,
  };
}

function postizErrorMessage(error: unknown): string {
  return error instanceof PostizRequestError
    ? error.message
    : "Postiz could not be reached. Check POSTIZ_API_URL.";
}
