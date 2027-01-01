import { describe, expect, it } from "vitest";

import { clockShift, momentOnDay, shiftNote } from "../src/page/strip.js";

const LA = "America/Los_Angeles";
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17].map((hour) => hour * 60);

describe("a Day whose hours aren't the rail's", () => {
  const notes = (days: string[], host: string, booker: string, hours = HOURS) => {
    const shift = clockShift(momentOnDay(days[0]!, hours[0]!, host), host, booker);
    return days.map((day) => shiftNote(day, hours, shift, host, booker));
  };

  it("says so once London falls back and Los Angeles hasn't", () => {
    expect(notes(["2026-10-21", "2026-10-24", "2026-10-26"], LA, "Europe/London")).toEqual([null, null, "1h earlier"]);
  });

  it("says nothing where both clocks change, or neither", () => {
    expect(notes(["2026-10-30", "2026-11-02"], LA, "America/New_York")).toEqual([null, null]);
    expect(notes(["2026-10-21", "2026-10-26"], LA, "Asia/Kolkata")).toEqual([null, null]);
  });

  it("says so where the host's clock is the one that changes", () => {
    expect(notes(["2026-10-30", "2026-11-02"], LA, "Asia/Kolkata")).toEqual([null, "1h later"]);
  });

  it("says half an hour, for Lord Howe", () => {
    expect(notes(["2027-04-02", "2027-04-05"], LA, "Australia/Lord_Howe")).toEqual([null, "30m earlier"]);
  });

  it("says from when, on a Day the clock changes partway down, the first Day too", () => {
    // Sydney springs forward at 2 AM on Sunday the 4th, 9 AM on Saturday in Los Angeles.
    const hours = [8, 9, 10].map((hour) => hour * 60);
    expect(notes(["2026-10-02", "2026-10-03", "2026-10-05"], LA, "Australia/Sydney", hours)).toEqual([null, "1h later from 3a", "1h later"]);
    expect(notes(["2026-10-03", "2026-10-05"], LA, "Australia/Sydney", hours)).toEqual(["1h later from 3a", "1h later"]);
  });
});
