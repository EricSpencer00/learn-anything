const datePattern = /^\d{4}-\d\d-\d\d$/;
function date(value) {
  if (!datePattern.test(value)) throw Error("Choose a valid date.");
  const ms = Date.parse(value + "T12:00:00Z");
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw Error("Choose a valid date.");
  }
  return ms;
}
export function schedule(course, start, target, origin) {
  const first = date(start), last = date(target);
  if (last < first || last - first > 730 * 86400000) {
    throw Error("Choose a goal within two years of the start.");
  }
  const total = course.modules.reduce((n, m) => n + m.minutes, 0);
  let used = 0;
  return course.modules.map((m) => {
    const fraction = course.modules.length === 1 ? 0 : used / (total - course.modules.at(-1).minutes);
    const day = new Date(first + Math.round((last - first) / 86400000 * fraction) * 86400000).toISOString()
      .slice(0, 10);
    used += m.minutes;
    return {
      course: course.id,
      module: m.id,
      title: m.title,
      minutes: m.minutes,
      day,
      url: origin + "/#lesson/" + course.id + "/" + m.id,
    };
  });
}
export function calendar(events, stamp) {
  const escape = (s) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => "\\" + c);
  const basic = (d) => d.replaceAll("-", "");
  const now = new Date(stamp).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Numerical Studio//Study plan//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Numerical Studio",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + e.course + "-" + e.module + "@" + new URL(e.url).host,
      "DTSTAMP:" + now,
      "DTSTART;VALUE=DATE:" + basic(e.day),
      "SUMMARY:" + escape(e.title + " · " + e.minutes + " min"),
      "DESCRIPTION:" + escape("Study target. Resume your lesson: " + e.url),
      "URL:" + e.url,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map((line) => {
    let out = "", bytes = 0;
    for (const c of line) {
      const n = new TextEncoder().encode(c).length;
      if (bytes + n > 74) {
        out += "\r\n ";
        bytes = 1;
      }
      out += c;
      bytes += n;
    }
    return out;
  }).join("\r\n") + "\r\n";
}
