import type { PollOption } from "@/lib/types";
import type { TallyResult } from "@/lib/voting/tally";

/** How long an event with a start time lasts. Long enough for a dinner or a
 * meeting; people can stretch it in their calendar. */
const DEFAULT_HOURS = 2;

/**
 * What goes in the calendar once a date poll has picked a day. The times are
 * "floating" (no timezone), like the poll stores them: 19:00 means 19:00
 * wherever the person adding it is, which is what the group meant.
 */
export type CalendarEvent = {
  uid: string;
  title: string;
  description: string;
  /** YYYYMMDD for an all-day event, YYYYMMDDTHHMMSS otherwise. */
  start: string;
  end: string;
  allDay: boolean;
};

/** The winning date of a closed poll, or null when there isn't one to add:
 * still open, a tie, no votes, or the winner isn't a date option. */
export function winningDateEvent({
  pollId,
  title,
  resultsUrl,
  closed,
  tally,
  options,
}: {
  pollId: string;
  title: string;
  resultsUrl: string;
  closed: boolean;
  tally: TallyResult;
  options: Pick<PollOption, "id" | "metadata">[];
}): CalendarEvent | null {
  if (!closed || tally.ballotCount === 0 || tally.winnerOptionIds.length !== 1) return null;
  const winnerId = tally.winnerOptionIds[0];
  const metadata = options.find((o) => o.id === winnerId)?.metadata;
  if (metadata?.kind !== "date" || !metadata.date) return null;
  const day = new Date(`${metadata.date}T${metadata.time ?? "00:00"}:00Z`);
  if (Number.isNaN(day.getTime())) return null;

  // Worked out in UTC only as plain arithmetic; the result is printed back
  // without a zone.
  const stamp = (d: Date, withTime: boolean) => {
    const iso = d.toISOString();
    const date = iso.slice(0, 10).replaceAll("-", "");
    return withTime ? `${date}T${iso.slice(11, 19).replaceAll(":", "")}` : date;
  };
  const allDay = !metadata.time;
  const end = new Date(day.getTime() + (allDay ? 24 : DEFAULT_HOURS) * 60 * 60 * 1000);
  return {
    uid: `${pollId}-${winnerId}@usepickly.com`,
    title,
    description: [metadata.note, `Picked with Pickly: ${resultsUrl}`].filter(Boolean).join("\n\n"),
    start: stamp(day, !allDay),
    end: stamp(end, !allDay),
    allDay,
  };
}

/** Opens Google Calendar with the event filled in, ready to save. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${event.start}/${event.end}`,
    details: event.description,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** RFC 5545 text: backslash, semicolon, comma and line breaks escaped, and
 * other control characters dropped. A lone CR left in would end the line
 * for some parsers, letting a poll title add its own properties. */
function escapeText(value: string): string {
  return (
    value
      .replace(/[\\;,]/g, (ch) => `\\${ch}`)
      .replace(/\r\n|[\r\n]/g, "\\n")
      .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "")
  );
}

/** Lines longer than 75 bytes are folded onto continuation lines that start
 * with a space, without splitting a character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    // Continuation lines lose a byte to the leading space.
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** A one-event .ics file, which every calendar app opens. */
export function icsFile(event: CalendarEvent, now = new Date()): string {
  const date = event.allDay ? ";VALUE=DATE" : "";
  const dtstamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Pickly//usepickly.com//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART${date}:${event.start}`,
    `DTEND${date}:${event.end}`,
    `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
