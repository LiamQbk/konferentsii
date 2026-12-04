// One rule for the whole site: a conference stays among the announcements
// until ARCHIVE_AFTER_DAYS days after its last day, then moves to the archive.
//   node tools/dates.mjs due   – prints "yes" if some conference moves to the archive today (Kyiv time)
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

export const ARCHIVE_AFTER_DAYS = 2;

export function todayKyiv(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(now);
}

export function archiveDate(c) {
  const end = String(c.date_end || c.date_start);
  const d = new Date(end + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + ARCHIVE_AFTER_DAYS);
  return d.toISOString().slice(0, 10);
}

export const isUpcoming = (c, today = todayKyiv()) => today < archiveDate(c);

if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] === "due") {
  const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../data/conferences");
  const today = todayKyiv();
  const due = fs.readdirSync(dir).filter((f) => f.endsWith(".yml"))
    .map((f) => yaml.load(fs.readFileSync(path.join(dir, f), "utf8")))
    .filter((c) => archiveDate(c) === today);
  console.error(`today ${today}; moving to archive: ${due.map((c) => c.id).join(", ") || "none"}`);
  console.log(due.length ? "yes" : "no");
}
