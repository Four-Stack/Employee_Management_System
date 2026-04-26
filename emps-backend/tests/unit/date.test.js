const { getYearMonthRange, toIsoDate } = require("../../src/utils/date");

describe("date utils", () => {
  it("returns ISO date from input", () => {
    expect(toIsoDate("2026-04-25")).toBe("2026-04-25");
  });

  it("returns month range", () => {
    const result = getYearMonthRange(2025, 2);
    expect(result.startDate).toBe("2025-02-01");
    expect(result.endDate).toBe("2025-02-28");
  });
});
