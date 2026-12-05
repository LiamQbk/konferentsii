// Prints the data the intake page needs: conferences, their sections and published theses.
//   node tools/export-config.mjs > config.json
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { isUpcoming, archiveDate } from "./dates.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const dir = path.join(ROOT, "data/conferences");
const conferences = fs.readdirSync(dir).filter((f) => f.endsWith(".yml")).map((f) => {
  const c = yaml.load(fs.readFileSync(path.join(dir, f), "utf8"));
  return {
    id: c.id, title: c.title, type: c.type, date_start: String(c.date_start), date_end: String(c.date_end || c.date_start),
    upcoming: isUpcoming(c), archive_on: archiveDate(c),
    kind: /Всеукр/.test((c.type || {}).uk || "") ? "national" : "intl",
    announce: c.announce || null,
    sections: (c.sections || []).map((s) => ({ id: s.id, uk: s.title.uk, en: s.title.en })),
    theses: (c.sections || []).flatMap((s) => (s.theses || []).map((t) => ({
      id: t.id, title: t.title.uk, authors: (t.authors || []).map((a) => a.uk),
    }))),
  };
}).sort((a, b) => b.date_start.localeCompare(a.date_start));
const sections = [];
for (const c of conferences) for (const s of c.sections) if (!sections.some((x) => x.uk === s.uk)) sections.push({ uk: s.uk, en: s.en });
console.log(JSON.stringify({ updated: new Date().toISOString(), conferences, sections }, null, 1));
