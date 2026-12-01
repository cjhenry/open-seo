import { describe, expect, it } from "vitest";
import {
  calendarMonth,
  dayKey,
  toPublishedLivePosts,
  type PostizPostRecord,
} from "./postiz";
import {
  formatCaymanDateTime,
  toUpcomingPosts,
  upcomingFetchWindow,
} from "./postizUpcoming";

const published = (
  overrides: Partial<PostizPostRecord> = {},
): PostizPostRecord => ({
  id: "post-1",
  content: "Hello",
  publishDate: "2026-11-05T15:00:00.000Z",
  releaseUrl: "https://www.facebook.com/example/posts/1",
  state: "PUBLISHED",
  settings: null,
  provider: "facebook",
  channelName: "Example Page",
  ...overrides,
});

describe("published Postiz posts", () => {
  it("keeps published posts and reads UTM params from the release URL and the linked destination", () => {
    const posts = toPublishedLivePosts([
      published({
        content:
          "See https://www.example.com/events?utm_source=postiz&utm_medium=social&utm_campaign=facebook-open-house.",
      }),
      published({
        id: "post-2",
        provider: "linkedin-page",
        channelName: "Example Page",
        releaseUrl:
          "https://www.linkedin.com/feed/update/1?UTM_SOURCE=postiz&utm_medium=social&utm_campaign=linkedin-search-guide",
        content: "No tracked link here.",
        settings: {
          url: "https://www.example.com/guide?utm_source=postiz&utm_medium=social&utm_campaign=linkedin-search-guide",
        },
      }),
      published({
        id: "draft",
        state: "DRAFT",
        content: "Not live",
      }),
      published({
        id: "queued",
        state: "QUEUE",
      }),
    ]);

    expect(posts.map((post) => post.id)).toEqual(["post-1", "post-2"]);
    expect(posts[0]?.channel).toEqual({
      provider: "facebook",
      label: "Facebook",
      name: "Example Page",
    });
    expect(posts[0]?.trackedLinks).toEqual([
      {
        url: "https://www.example.com/events?utm_source=postiz&utm_medium=social&utm_campaign=facebook-open-house",
        utm: {
          source: "postiz",
          medium: "social",
          campaign: "facebook-open-house",
        },
      },
    ]);
    expect(posts[0]?.releaseUtm).toBeNull();
    expect(posts[1]?.channel.label).toBe("LinkedIn Page");
    expect(posts[1]?.releaseUtm).toEqual({
      source: "postiz",
      medium: "social",
      campaign: "linkedin-search-guide",
    });
    expect(posts[1]?.trackedLinks[0]?.utm.campaign).toBe(
      "linkedin-search-guide",
    );
  });
});

const now = new Date("2026-12-01T13:00:00.000Z");

describe("upcoming Postiz posts", () => {
  it("maps drafts, scheduled posts, and errors in the next 30 days, soonest first", () => {
    const posts = toUpcomingPosts(
      [
        published({
          id: "cmx4oqj5w0000lmaj1n4c09n0",
          state: "DRAFT",
          publishDate: "2026-12-01T22:00:00.000Z",
          provider: "linkedin-page",
          channelName: "ICT365",
          content: "<p>Is it official? Check before you click.</p>",
          releaseUrl: null,
        }),
        published({
          id: "cmx4qiy0w0006lmajjdvxpghr",
          state: "draft",
          publishDate: "2026-12-01T21:00:00.000Z",
          provider: "facebook",
          channelName: "ICT 365",
          content: "<p>Is it official? Check before you click.</p>",
          releaseUrl: null,
        }),
        published({
          id: "queued",
          state: "QUEUE",
          publishDate: "2026-12-02T15:00:00.000Z",
        }),
        published({
          id: "failed",
          state: "ERROR",
          publishDate: "2026-12-03T15:00:00.000Z",
        }),
        published({
          id: "live",
          state: "PUBLISHED",
          publishDate: "2026-12-01T21:30:00.000Z",
        }),
        published({
          id: "past",
          state: "DRAFT",
          publishDate: "2026-12-01T12:59:59.000Z",
        }),
        published({
          id: "later",
          state: "QUEUE",
          publishDate: "2027-02-01T00:00:00.000Z",
        }),
      ],
      { now, previewOrigin: "https://social.example.test/api" },
    );

    expect(posts.map((post) => [post.id, post.statusLabel])).toEqual([
      ["cmx4qiy0w0006lmajjdvxpghr", "Draft"],
      ["cmx4oqj5w0000lmaj1n4c09n0", "Draft"],
      ["queued", "Scheduled"],
      ["failed", "Error"],
    ]);
    expect(posts[0]?.channel).toEqual({
      provider: "facebook",
      label: "Facebook",
      name: "ICT 365",
    });
    expect(posts[1]?.channel).toEqual({
      provider: "linkedin-page",
      label: "LinkedIn Page",
      name: "ICT365",
    });
    expect(posts[0]?.captionPreview).toBe(
      "Is it official? Check before you click.",
    );
    expect(posts[0]?.linkUrl).toBe(
      "https://social.example.test/p/cmx4qiy0w0006lmajjdvxpghr",
    );
  });

  it("keeps a post on the 30-day boundary and drops one just outside it", () => {
    const edge = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const posts = toUpcomingPosts(
      [
        published({
          id: "on-edge",
          state: "QUEUE",
          publishDate: edge.toISOString(),
        }),
        published({
          id: "past-edge",
          state: "QUEUE",
          publishDate: new Date(edge.getTime() + 1).toISOString(),
        }),
      ],
      { now },
    );

    expect(posts.map((post) => post.id)).toEqual(["on-edge"]);
  });

  it("strips HTML and keeps the first 140 characters of a caption", () => {
    const posts = toUpcomingPosts(
      [
        published({
          id: "long",
          state: "DRAFT",
          publishDate: "2026-12-01T21:00:00.000Z",
          content: `<p>${"Is it official? Check before you click. ".repeat(8)}</p>`,
        }),
      ],
      { now },
    );
    const preview = posts[0]?.captionPreview ?? "";

    expect(preview.startsWith("Is it official? Check before you click.")).toBe(
      true,
    );
    expect(preview).not.toContain("<");
    expect(preview.endsWith("…")).toBe(true);
    expect(preview.length).toBeLessThanOrEqual(141);
  });

  it("uses the release URL when the Postiz origin is unknown", () => {
    const posts = toUpcomingPosts(
      [
        published({
          id: "queued",
          state: "QUEUE",
          publishDate: "2026-12-02T15:00:00.000Z",
          releaseUrl: "https://www.facebook.com/example/posts/queued",
        }),
      ],
      { now, previewOrigin: null },
    );

    expect(posts[0]?.linkKind).toBe("release");
    expect(posts[0]?.linkUrl).toBe(
      "https://www.facebook.com/example/posts/queued",
    );
  });
});

describe("upcoming fetch window", () => {
  it("uses one Postiz query for every instant in a five-minute bucket", () => {
    const bucketMs = 5 * 60 * 1000;
    const early = upcomingFetchWindow(
      new Date("2026-12-01T13:00:00.000Z"),
      bucketMs,
    );
    const later = upcomingFetchWindow(
      new Date("2026-12-01T13:04:59.000Z"),
      bucketMs,
    );

    expect(later).toEqual(early);
    expect(early).toEqual({
      startIso: "2026-12-01T13:00:00.000Z",
      endIso: "2026-12-31T13:05:00.000Z",
    });
  });
});

describe("Cayman time", () => {
  it("shows 4:00 PM and 5:00 PM Cayman for the December 1 drafts", () => {
    expect(formatCaymanDateTime("2026-12-01T21:00:00.000Z")).toBe(
      "Tue, Dec 1, 2026, 4:00 PM Cayman",
    );
    expect(formatCaymanDateTime("2026-12-01T22:00:00.000Z")).toBe(
      "Tue, Dec 1, 2026, 5:00 PM Cayman",
    );
  });
});

describe("calendar days", () => {
  it("places a late Cayman evening on that local day, not the next UTC day", () => {
    expect(dayKey("2026-11-05T04:30:00.000Z", "America/Cayman")).toBe(
      "2026-11-04",
    );

    const november = calendarMonth("2026-11", "America/Cayman");
    expect(november?.startIso).toBe("2026-11-01T05:00:00.000Z");
    expect(november?.cells[0]).toEqual({ date: "2026-11-01", inMonth: true });
    expect(november?.label).toBe("November 2026");
    expect(calendarMonth("2026-12", "UTC")?.label).toBe("December 2026");
  });
});
