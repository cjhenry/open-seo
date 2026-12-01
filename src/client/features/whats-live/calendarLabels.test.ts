import { describe, expect, it } from "vitest";
import { formatWeekSpan } from "./calendarLabels";

describe("week range labels", () => {
  it("names one month when the week stays inside it", () => {
    expect(formatWeekSpan("2026-12-07", "2026-12-13")).toBe(
      "December 7 – 13, 2026",
    );
  });

  it("names both months when the week crosses a boundary", () => {
    expect(formatWeekSpan("2026-11-30", "2026-12-06")).toBe(
      "Nov 30 – Dec 6, 2026",
    );
    expect(formatWeekSpan("2026-12-28", "2027-01-03")).toBe(
      "Dec 28, 2026 – Jan 3, 2027",
    );
  });
});
