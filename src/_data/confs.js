// Loads every conference from data/conferences/*.yml, newest first,
// and attaches issued certificates from data/certs.json.
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

const DIR = path.resolve("data/conferences");
const CERTS = path.resolve("data/certs.json");

function loadCerts() {
  try { return JSON.parse(fs.readFileSync(CERTS, "utf8")); } catch { return []; }
}

export default function () {
  const certs = loadCerts();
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
      c.certs = certs.filter((x) => x.conf === c.id);
      c.hasProgram = !!(c.certificate && c.certificate.enabled && c.certs.length);
      for (const s of c.sections) for (const t of s.theses || []) {
        (t.authors || []).forEach((a, i) => {
          a.cert = c.certs.find((x) => x.thesis === t.id && x.author === i) || null;
        });
      }
      return c;
    });
  list.sort((a, b) => b.date_start.localeCompare(a.date_start));
  return list;
}
