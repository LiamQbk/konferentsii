// Adds, edits or removes a conference announcement.
//   node tools/announce.mjs <job.json>
// job.json: { action: "add" | "edit" | "remove", conference: {
//   id: "YYYY-MM-DD", title:{uk,en}, kind: "intl" | "national",
//   deadline: "YYYY-MM-DD", format:{uk,en}, fee:{uk,en}, text:{uk,en},
//   sections: [{uk,en}], new_id?: "YYYY-MM-DD" } }   – new_id on edit moves the conference to another date
// Safety: never removes a conference that has theses or certificates; editing never
// drops a section that already holds theses; the date (= id) of an existing conference is fixed.
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const job = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const c = job.conference || {};
const ISO = /^\d{4}-\d{2}-\d{2}$/;
if (!ISO.test(c.id || "")) throw new Error("conference.id must be YYYY-MM-DD");
const file = path.join(ROOT, "data/conferences", `${c.id}.yml`);
const exists = fs.existsSync(file);
const dump = (o) => yaml.dump(o, { lineWidth: -1, forceQuotes: true, quotingType: '"', noRefs: true });
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 3).join("-") || "section";
const req = (v, name) => { if (!v || (typeof v === "object" && !(v.uk && v.en))) throw new Error(`missing ${name}`); return v; };

const KINDS = {
  intl: { type: { uk: "Міжнародна науково-практична конференція", en: "International Scientific and Practical Conference" },
    proceedings: { uk: "матеріали Міжнар. наук.-практ. конф.", en: "Proceedings of the International Scientific and Practical Conference" },
    type_loc: "Міжнародній науково-практичній конференції" },
  national: { type: { uk: "Всеукраїнська науково-практична конференція", en: "All-Ukrainian Scientific and Practical Conference" },
    proceedings: { uk: "матеріали Всеукр. наук.-практ. конф.", en: "Proceedings of the All-Ukrainian Scientific and Practical Conference" },
    type_loc: "Всеукраїнській науково-практичній конференції" },
};

function mergeSections(old, wanted) {
  const out = [];
  for (const w of wanted) {
    const hit = old.find((s) => norm(s.title.uk) === norm(w.uk));
    if (hit) { hit.title.en = w.en || hit.title.en; out.push(hit); continue; }
    let id = slug(w.en || w.uk), n = 2;
    while ([...old, ...out].some((s) => s.id === id)) id = `${slug(w.en || w.uk)}-${n++}`;
    out.push({ id, title: { uk: w.uk, en: w.en || w.uk }, theses: [] });
  }
  for (const s of old) if ((s.theses || []).length && !out.includes(s)) out.push(s); // keep sections with theses
  return out;
}

let report;
if (job.action === "remove") {
  if (!exists) throw new Error(`conference ${c.id} not found`);
  const cur = yaml.load(fs.readFileSync(file, "utf8"));
  const n = (cur.sections || []).reduce((k, s) => k + (s.theses || []).length, 0);
  if (n) throw new Error(`conference ${c.id} has ${n} theses – not removed`);
  const certs = path.join(ROOT, "src/files", c.id, "certs");
  if (fs.existsSync(certs) && fs.readdirSync(certs).length) throw new Error(`conference ${c.id} has certificates – not removed`);
  fs.rmSync(file);
  fs.rmSync(path.join(ROOT, "src/files", c.id), { recursive: true, force: true });
  report = { action: "remove", id: c.id };
} else if (job.action === "add" || job.action === "edit") {
  if (job.action === "add" && exists) throw new Error(`conference ${c.id} already exists`);
  if (job.action === "edit" && !exists) throw new Error(`conference ${c.id} not found`);
  req(c.title, "title"); req(c.text, "text");
  const move = job.action === "edit" && c.new_id && c.new_id !== c.id;
  const target = move ? c.new_id : c.id;
  if (move) {
    if (!ISO.test(c.new_id)) throw new Error("new_id must be YYYY-MM-DD");
    const cur0 = yaml.load(fs.readFileSync(file, "utf8"));
    const n = (cur0.sections || []).reduce((k, s) => k + (s.theses || []).length, 0);
    if (n) throw new Error(`conference ${c.id} has ${n} theses – its date cannot change`);
    const certs = path.join(ROOT, "src/files", c.id, "certs");
    if (fs.existsSync(certs) && fs.readdirSync(certs).length) throw new Error(`conference ${c.id} has certificates – its date cannot change`);
    if (fs.existsSync(path.join(ROOT, "data/conferences", `${c.new_id}.yml`))) throw new Error(`a conference on ${c.new_id} already exists`);
  }
  if (!ISO.test(c.deadline || "") || c.deadline > target) throw new Error("deadline must be a date not later than the conference");
  if (!Array.isArray(c.sections) || !c.sections.length) throw new Error("at least one section");
  const k = KINDS[c.kind] || KINDS.intl;
  const cur = exists ? yaml.load(fs.readFileSync(file, "utf8")) : {
    id: c.id, status: "announce", title: {}, type: k.type, proceedings: k.proceedings,
    date_start: c.id, date_end: c.id, announce: {}, sections: [], materials: [],
    certificate: { enabled: true, issued: "", hours: 6, hours_words: "шість", type_loc: k.type_loc, format: "", vector_id: "", vector_url: "" },
  };
  cur.title = { uk: c.title.uk.trim(), en: c.title.en.trim() };
  if (c.kind) { cur.type = k.type; cur.proceedings = k.proceedings; if (cur.certificate) cur.certificate.type_loc = k.type_loc; }
  const fmt = c.format && c.format.uk ? c.format : { uk: "заочний", en: "in absentia (online publication)" };
  cur.announce = { ...(cur.announce || {}), deadline: c.deadline, format: fmt,
    fee: c.fee && c.fee.uk ? c.fee : { uk: "безкоштовна", en: "free of charge" }, text: { uk: c.text.uk.trim(), en: c.text.en.trim() } };
  if (cur.certificate) cur.certificate.format = `${fmt.uk} формат`;
  cur.sections = mergeSections(cur.sections || [], c.sections);
  if (move) {
    cur.id = target; cur.date_start = target; cur.date_end = target;
    fs.writeFileSync(path.join(ROOT, "data/conferences", `${target}.yml`), dump(cur));
    fs.rmSync(file);
    const oldFiles = path.join(ROOT, "src/files", c.id);
    if (fs.existsSync(oldFiles)) fs.renameSync(oldFiles, path.join(ROOT, "src/files", target));
  } else fs.writeFileSync(file, dump(cur));
  report = { action: move ? "move" : job.action, id: target, from: move ? c.id : undefined, url: `/uk/konf/${target}/` };
} else throw new Error(`unknown action ${job.action}`);
console.log(JSON.stringify(report));
