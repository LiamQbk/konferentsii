// Adds theses from an intake job to the site data.
//   node tools/ingest.mjs <job.json> <files-dir>
// job.json:
//   { id, conference: { id, title:{uk,en}, type:{uk,en}, date_start, date_end },
//     theses: [{ key, section:{uk,en}, udc, lang, authors:[{uk,en,gender?}],
//                affiliation:{uk,en}, title:{uk,en} }] }
// <files-dir>/<key>.pdf  – PDF of the thesis (preferred), or
// <files-dir>/<key>.docx – converted to PDF with LibreOffice.
// Prints a JSON summary to stdout.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import yaml from "js-yaml";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [jobPath, filesDir] = process.argv.slice(2);
if (!jobPath || !filesDir) { console.error("usage: ingest.mjs <job.json> <files-dir>"); process.exit(2); }
const job = JSON.parse(fs.readFileSync(jobPath, "utf8"));
const cj = job.conference || {};
if (!/^\d{4}-\d{2}-\d{2}$/.test(cj.id || "")) throw new Error("conference.id must be YYYY-MM-DD");

const confPath = path.join(ROOT, "data/conferences", `${cj.id}.yml`);
const isNew = !fs.existsSync(confPath);
const conf = isNew ? {
  id: cj.id,
  status: "archive",
  title: cj.title,
  type: cj.type || { uk: "Міжнародна науково-практична конференція", en: "International Scientific and Practical Conference" },
  proceedings: { uk: "матеріали Міжнар. наук.-практ. конф.", en: "Proceedings of the International Scientific and Practical Conference" },
  date_start: cj.date_start || cj.id,
  date_end: cj.date_end || cj.date_start || cj.id,
  sections: [],
  materials: [],
  certificate: { enabled: true, issued: "", hours: 6, hours_words: "шість",
    type_loc: "Міжнародній науково-практичній конференції", format: "", vector_id: "", vector_url: "" },
} : yaml.load(fs.readFileSync(confPath, "utf8"));
if (isNew && !(cj.title && cj.title.uk && cj.title.en)) throw new Error("new conference needs title.uk and title.en");
conf.sections = conf.sections || [];

const norm = (s) => String(s || "").toLowerCase().replace(/[’'`ʼ]/g, "'").replace(/\s+/g, " ").trim();
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 3).join("-") || "section";
const allTheses = () => conf.sections.flatMap((s) => s.theses || []);
let nextId = allTheses().reduce((m, t) => Math.max(m, parseInt(t.id, 10) || 0), 0) + 1;

const added = [], skipped = [];
const outDir = path.join(ROOT, "src/files", conf.id, "theses");
fs.mkdirSync(outDir, { recursive: true });

for (const t of job.theses || []) {
  if (allTheses().some((x) => norm(x.title && x.title.uk) === norm(t.title.uk))) {
    skipped.push({ key: t.key, reason: "already published in this conference", title: t.title.uk });
    continue;
  }
  let sec = conf.sections.find((s) => norm(s.title.uk) === norm(t.section.uk));
  if (!sec) {
    let id = slug(t.section.en || t.section.uk), n = 2;
    while (conf.sections.some((s) => s.id === id)) id = `${slug(t.section.en)}-${n++}`;
    sec = { id, title: { uk: t.section.uk, en: t.section.en || t.section.uk }, theses: [] };
    conf.sections.push(sec);
  }
  sec.theses = sec.theses || [];
  const id = String(nextId++).padStart(2, "0");
  const dst = path.join(outDir, `${id}.pdf`);
  const pdf = path.join(filesDir, `${t.key}.pdf`), docx = path.join(filesDir, `${t.key}.docx`);
  if (fs.existsSync(pdf)) {
    fs.copyFileSync(pdf, dst);
  } else if (fs.existsSync(docx)) {
    const tmp = fs.mkdtempSync(path.join(filesDir, "conv-"));
    execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", tmp, docx], { stdio: "ignore", timeout: 180000 });
    fs.copyFileSync(path.join(tmp, `${t.key}.pdf`), dst);
  } else {
    skipped.push({ key: t.key, reason: "no PDF or DOCX file", title: t.title.uk });
    nextId--;
    continue;
  }
  const authors = (t.authors || []).map((a) => {
    const o = { uk: a.uk.trim(), en: (a.en || a.uk).trim() };
    if (a.gender === "m" || a.gender === "f") o.gender = a.gender;
    return o;
  });
  sec.theses.push({
    id, lang: t.lang === "en" ? "en" : "uk", udc: String(t.udc || "").replace(/^УДК\s*/i, "").trim(),
    authors, affiliation: { uk: t.affiliation.uk, en: t.affiliation.en || t.affiliation.uk },
    title: { uk: t.title.uk, en: t.title.en || t.title.uk }, pdf: `theses/${id}.pdf`,
  });
  added.push({ key: t.key, id, section: sec.id, title: t.title.uk, url: `/uk/konf/${conf.id}/#t${id}` });
}

fs.writeFileSync(confPath, yaml.dump(conf, { lineWidth: -1, forceQuotes: true, quotingType: '"', noRefs: true }));
console.log(JSON.stringify({ conference: conf.id, new_conference: isNew, added, skipped }, null, 1));
