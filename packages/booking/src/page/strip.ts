import type { BookingDay } from "../types";
import { daysBetween } from "./page";
import { hourLabel, minutesIntoDate, offsetMinutes, zonedDate, zonedTime } from "./zones";

/**
 * The week strip's vertical axis: the host's wall clock on each Day, so 9
 * AM lines up across the week even on a daylight saving Day.
 */

/** The wall-clock minute `ms` reads on `day`'s clock in `timeZone`; past midnight runs over 1440. */
export function minuteOnDay(ms: number, day: string, timeZone: string): number {
  return (
    minutesIntoDate(ms, timeZone) +
    daysBetween(day, zonedDate(ms, timeZone)) * 1440
  );
}

/** The moment `day`'s wall clock reads `minute`. */
export function momentOnDay(
  day: string,
  minute: number,
  timeZone: string,
): number {
  return zonedTime(day, minute, timeZone);
}

/**
 * The minutes the strip shows: from the earliest open time across `days`
 * to the latest, widened to whole hours, and 9 to 6 when nothing is open.
 */
export function axisBounds(
  days: BookingDay[],
  timeZone: string,
): { start: number; end: number } {
  let start = Infinity;
  let end = -Infinity;
  for (const { day, open } of days) {
    for (const stretch of open) {
      start = Math.min(start, minuteOnDay(stretch.start, day, timeZone));
      end = Math.max(end, minuteOnDay(stretch.end, day, timeZone));
    }
  }
  if (!Number.isFinite(start)) return { start: 9 * 60, end: 18 * 60 };
  return {
    start: Math.floor(start / 60) * 60,
    end: Math.max(Math.ceil(end / 60) * 60, Math.floor(start / 60) * 60 + 60),
  };
}

/** The whole hours on the axis, as minutes, for its lines and labels. */
export function axisHours(bounds: { start: number; end: number }): number[] {
  const hours: number[] = [];
  for (let minute = bounds.start; minute <= bounds.end; minute += 60) {
    hours.push(minute);
  }
  return hours;
}

/** How far the booker's clock runs ahead of the host's at `ms`, in minutes. */
export function clockShift(ms: number, hostZone: string, bookerZone: string): number {
  return offsetMinutes(ms, bookerZone) - offsetMinutes(ms, hostZone);
}

/**
 * What to say of a Day whose booker's hours aren't the rail's, which are
 * `shift` ahead of the host's all the way down: "1h earlier", or "1h later
 * from 5a" where the clock changes among the Day's hours. Null where the
 * rail is right. `hours` are the axis's, in the host's minutes.
 */
export function shiftNote(
  day: string,
  hours: number[],
  shift: number,
  hostZone: string,
  bookerZone: string,
): string | null {
  const off = (minute: number) => clockShift(momentOnDay(day, minute, hostZone), hostZone, bookerZone) - shift;
  const from = hours.findIndex((minute) => off(minute) !== 0);
  if (from < 0) return null;
  const by = off(hours[from]!);
  const [h, m] = [Math.floor(Math.abs(by) / 60), Math.abs(by) % 60];
  const note = `${h ? `${h}h` : ""}${m ? `${m}m` : ""} ${by > 0 ? "later" : "earlier"}`;
  return from === 0 ? note : `${note} from ${hourLabel(momentOnDay(day, hours[from]!, hostZone), bookerZone)}`;
}
