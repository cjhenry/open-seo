import { describe, expect, it } from "vitest";
import {
  monthsForCalendarView,
  postsOnDays,
  shiftCalendarDay,
  shiftMonth,
  weekDays,
} from "./calendarRange";

describe("calendar week range", () => {
  it("starts the week on Monday and lists seven days", () => {
    expect(weekDays("2026-12-01")).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("keeps a Sunday in the week that started the previous Monday", () => {
    expect(weekDays("2026-12-06")?.[0]).toBe("2026-11-30");
    expect(weekDays("2026-11-30")?.[0]).toBe("2026-11-30");
  });

  it("fetches both months when a week crosses a month boundary", () => {
    expect(monthsForCalendarView("week", "2026-12", "2026-12-01")).toEqual([
      "2026-11",
      "2026-12",
    ]);
  });

  it("fetches one month when the week stays inside it", () => {
    expect(monthsForCalendarView("week", "2026-12", "2026-12-07")).toEqual([
      "2026-12",
    ]);
  });

  it("fetches both months when a week crosses a year boundary", () => {
    expect(weekDays("2027-01-01")?.[0]).toBe("2026-12-28");
    expect(monthsForCalendarView("week", "2027-01", "2027-01-01")).toEqual([
      "2026-12",
      "2027-01",
    ]);
  });

  it("fetches the month that contains a day, and one month for the month view", () => {
    expect(monthsForCalendarView("day", "2026-11", "2026-12-01")).toEqual([
      "2026-12",
    ]);
    expect(monthsForCalendarView("month", "2026-12", "2026-12-01")).toEqual([
      "2026-12",
    ]);
  });
});

describe("calendar navigation steps", () => {
  it("steps a day across a month boundary and a week onto the next Monday", () => {
    expect(shiftCalendarDay("2026-12-01", -1)).toBe("2026-11-30");
    const nextWeek = shiftCalendarDay("2026-12-01", 7);
    expect(weekDays(nextWeek ?? "")?.[0]).toBe("2026-12-07");
    expect(monthsForCalendarView("week", "2026-12", nextWeek ?? "")).toEqual([
      "2026-12",
    ]);
  });

  it("steps a month across the year", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("rejects a calendar day that does not exist", () => {
    expect(shiftCalendarDay("2026-02-31", 1)).toBeNull();
    expect(weekDays("2026-11-31")).toBeNull();
    expect(monthsForCalendarView("week", "2026-11", "2026-11-31")).toEqual([]);
  });
});

describe("posts on a month-spanning week", () => {
  const week = weekDays("2026-12-01") ?? [];

  it("keeps one copy when both months return the same post", () => {
    const posts = postsOnDays(
      [
        [{ id: "shared", publishDate: "2026-12-01T15:00:00.000Z" }],
        [
          { id: "shared", publishDate: "2026-12-01T15:00:00.000Z" },
          { id: "later", publishDate: "2026-12-03T15:00:00.000Z" },
        ],
      ],
      week,
      "UTC",
    );

    expect(posts.map((post) => post.id)).toEqual(["shared", "later"]);
  });

  it("keeps the copy whose day is inside the week when an id is reused", () => {
    const posts = postsOnDays(
      [
        [{ id: "fixture-day-one", publishDate: "2026-11-01T14:00:00.000Z" }],
        [{ id: "fixture-day-one", publishDate: "2026-12-01T14:00:00.000Z" }],
      ],
      week,
      "UTC",
    );

    expect(posts).toEqual([
      { id: "fixture-day-one", publishDate: "2026-12-01T14:00:00.000Z" },
    ]);
  });

  it("places a Cayman evening on the local day before filtering the week", () => {
    expect(
      postsOnDays(
        [[{ id: "late", publishDate: "2026-12-01T02:00:00.000Z" }]],
        ["2026-11-30"],
        "America/Cayman",
      ).map((post) => post.id),
    ).toEqual(["late"]);
    expect(
      postsOnDays(
        [[{ id: "late", publishDate: "2026-12-01T02:00:00.000Z" }]],
        ["2026-12-01"],
        "America/Cayman",
      ),
    ).toEqual([]);
  });
});
