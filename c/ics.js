// Builds the calendar file (.ics) for a shared countdown, used by the page (index.html).
//
// The event is described by these fields (all strings):
//   t   title
//   s   start: 20261111T202000Z (timed, UTC) or 20261225 (all-day)
//   end end, same format (all-day: the day after the last day)
//   r   repeat: D, W, M, or Y plus how many, e.g. M1 = every month
//   rd  repeat details (1.5): w weekdays (1 = Sunday), d days of the month, m months, p position
//       ("4:5" = fourth Thursday, "-1:W" = last weekday), e end (seconds since 2001), e.g. w=2,4,6;e=815853600

// The repeat details, or null. Shared with index.html.
function imminentRepeatDetails(text) {
  if (!text) return null;
  const details = { w: [], d: [], m: [], p: null, e: null };
  for (const part of text.split(";")) {
    const [key, value] = part.split("=");
    if (!value) continue;
    const numbers = value.split(",").map(Number).filter(Number.isInteger);
    if (key === "w") details.w = numbers.filter(n => n >= 1 && n <= 7);
    if (key === "d") details.d = numbers.filter(n => n >= 1 && n <= 31);
    if (key === "m") details.m = numbers.filter(n => n >= 1 && n <= 12);
    if (key === "p") {
      const [ordinal, day] = value.split(":");
      if ([1, 2, 3, 4, 5, -1].includes(+ordinal) && /^([1-7]|D|W|E)$/.test(day || "")) details.p = { ordinal: +ordinal, day };
    }
    if (key === "e" && /^\d+$/.test(value)) details.e = new Date((+value + 978307200) * 1000);
  }
  return details;
}

// iCalendar's RRULE parts for the repeat details.
function imminentRuleParts(details, allDay) {
  if (!details) return "";
  const names = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  let rule = "";
  if (details.w.length) rule += ";BYDAY=" + details.w.map(n => names[n - 1]).join(",");
  if (details.d.length) rule += ";BYMONTHDAY=" + details.d.join(",");
  if (details.m.length) rule += ";BYMONTH=" + details.m.join(",");
  if (details.p) {
    const { ordinal, day } = details.p;
    if (/^[1-7]$/.test(day)) rule += ";BYDAY=" + ordinal + names[+day - 1];
    else if (day === "D") rule += ";BYMONTHDAY=" + ordinal;
    else rule += ";BYDAY=" + (day === "W" ? "MO,TU,WE,TH,FR" : "SA,SU") + ";BYSETPOS=" + ordinal;
  }
  if (details.e) {
    const pad = n => String(n).padStart(2, "0");
    const e = details.e;
    rule += ";UNTIL=" + e.getFullYear() + pad(e.getMonth() + 1) + pad(e.getDate()) + (allDay ? "" : "T235959Z");
  }
  return rule;
}

function imminentCalendarFile(fields) {
  const escape = s => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Imminent//Countdowns//EN", "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:" + (self.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())) + "@imminent",
    "DTSTAMP:" + stamp];
  const allDay = /^\d{8}$/.test(fields.s || "");
  if (allDay) {
    lines.push("DTSTART;VALUE=DATE:" + fields.s);
    if (/^\d{8}$/.test(fields.end || "")) lines.push("DTEND;VALUE=DATE:" + fields.end);
  } else if (/^\d{8}T\d{6}Z$/.test(fields.s || "")) {
    lines.push("DTSTART:" + fields.s);
    if (/^\d{8}T\d{6}Z$/.test(fields.end || "")) lines.push("DTEND:" + fields.end);
  } else {
    return null;
  }
  const repeat = /^([DWMY])(\d{1,3})$/.exec(fields.r || "");
  if (repeat) {
    const freq = { D: "DAILY", W: "WEEKLY", M: "MONTHLY", Y: "YEARLY" }[repeat[1]];
    lines.push("RRULE:FREQ=" + freq + ";INTERVAL=" + repeat[2] + imminentRuleParts(imminentRepeatDetails(fields.rd), allDay));
  }
  lines.push("SUMMARY:" + escape((fields.t || "Countdown").slice(0, 200)),
    "DESCRIPTION:" + escape("Count down to it with Imminent: https://apps.apple.com/app/id6830674834"),
    "END:VEVENT", "END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
