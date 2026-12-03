// Loads every conference from data/conferences/*.yml, newest first.
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

const DIR = path.resolve("data/conferences");

export default function () {
  const list = fs
    .readdirSync(DIR)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => {
      const c = yaml.load(fs.readFileSync(path.join(DIR, f), "utf8"));
      c.date_start = String(c.date_start);
      c.date_end = String(c.date_end || c.date_start);
      c.sections = c.sections || [];
      c.materials = c.materials || [];
      c.thesisCount = c.sections.reduce((n, s) => n + (s.theses || []).length, 0);
      return c;
    });
  list.sort((a, b) => b.date_start.localeCompare(a.date_start));
  return list;
}
