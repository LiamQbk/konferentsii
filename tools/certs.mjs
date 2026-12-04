// Generates certificate PDFs and data/certs.json from conference data.
//   node tools/certs.mjs            – render all eligible certificates into src/files/<conf>/certs/
//   node tools/certs.mjs --check    – only report what is missing, render nothing
//   node tools/certs.mjs --preview <conf> <thesis> <author#> <out.pdf>
//                                   – render one certificate with placeholders for missing data (not published)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import yaml from "js-yaml";
import nunjucks from "nunjucks";
import QR from "qrcode";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TPL = path.join(ROOT, "templates/certificate");
const site = yaml.load(fs.readFileSync(path.join(ROOT, "src/_data/site.yml"), "utf8"));
const confDir = path.join(ROOT, "data/conferences");
const confs = fs.readdirSync(confDir).filter((f) => f.endsWith(".yml"))
  .map((f) => yaml.load(fs.readFileSync(path.join(confDir, f), "utf8")));

const UK_MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня",
  "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
function ukDates(c) {
  const s = String(c.date_start), e = String(c.date_end || c.date_start);
  const [y1, m1, d1] = s.split("-").map(Number), [, m2, d2] = e.split("-").map(Number);
  if (s === e) return `${d1} ${UK_MONTHS[m1 - 1]} ${y1} р.`;
  if (m1 === m2) return `${d1}–${d2} ${UK_MONTHS[m1 - 1]} ${y1} р.`;
  return `${d1} ${UK_MONTHS[m1 - 1]} – ${d2} ${UK_MONTHS[m2 - 1]} ${y1} р.`;
}
const PH = (s) => `[${s}]`;
const qrOpt = { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1d232b", light: "#ffffff" } };

function confMissing(c) {
  const k = c.certificate || {}, p = k.program || {}, m = [];
  if (!k.enabled) m.push("certificate.enabled");
  if (!k.issued) m.push("certificate.issued (дата видачі)");
  if (!k.hours) m.push("certificate.hours (обсяг, год)");
  if (!k.hours_words) m.push("certificate.hours_words (обсяг словами)");
  if (!k.type_loc) m.push("certificate.type_loc (тип конференції в місцевому відмінку)");
  if (!p.modules || !p.modules.length) m.push("certificate.program.modules (зміст програми)");
  if (!k.outcomes || !k.outcomes.length) m.push("certificate.outcomes (результати навчання)");
  if (!p.approved) m.push("certificate.program.approved (ким і коли затверджено програму)");
  const sg = (site.certificates || {}).signatory || {};
  if (!sg.full_name) m.push("site.certificates.signatory.full_name (ПІБ голови повністю)");
  return m;
}

function* participants(c) {
  for (const s of c.sections || []) for (const t of s.theses || []) {
    const list = t.authors || [];
    for (let i = 0; i < list.length; i++) yield { s, t, a: list[i], i };
  }
}
const ymd = (c) => String(c.date_start).replace(/-/g, "").slice(2);
const slugOf = (c, t, i) => `${ymd(c)}-${t.id}${i + 1}`;
const numberOf = (c, t, i) => `ПК-${ymd(c)}-${t.id}${i + 1}`;

async function buildCert(c, t, a, i, preview) {
  const k = c.certificate || {}, p = k.program || {}, sc = site.certificates || {};
  const slug = slugOf(c, t, i);
  const verify = `${site.url}/uk/cert/${slug}/`;
  const programUrl = `${site.url}/uk/pk/${c.id}/`;
  const val = (v, name) => v || (preview ? PH(name) : v);
  const cert = {
    number: numberOf(c, t, i),
    issued: val(k.issued, "дата видачі"),
    hours: k.hours || (preview ? 0 : undefined),
    hours_words: val(k.hours_words, "словами"),
    vector_id: k.vector_id || "",
    vector_url: k.vector_url || "",
    issuer: { name: `Громадська організація «${site.org.uk.replace(/^ГО «|»$/g, "")}»`, code: site.org_code, kved: sc.kved || "", city: site.city.uk, logo: "" },
    participant: {
      full_name: val(a.full_name, "Прізвище Ім’я По батькові"),
      verb: a.gender === "f" ? "взяла" : a.gender === "m" ? "взяв" : "взяв(ла)",
      report: t.title.uk,
    },
    event: { type_loc: val(k.type_loc, "тип конференції"), title: c.title.uk, dates: ukDates(c), city: `м. ${site.city.uk}`, format: k.format || "" },
    program: { title: p.title || c.title.uk, approved: val(p.approved, "затверджено"), url: programUrl, form: p.form || "", modules: p.modules || [] },
    outcomes: k.outcomes || [],
    qualifications: k.qualifications || "",
    signatory: { position: (sc.signatory || {}).position || "Голова Громадської організації", full_name: val((sc.signatory || {}).full_name, "ПІБ голови") },
    qr: {},
  };
  cert.qr.verify = await QR.toString(verify, qrOpt);
  if (cert.vector_id) cert.qr.vector = await QR.toString(cert.vector_url || "VECTOR:" + cert.vector_id, qrOpt);
  return { slug, cert, verify };
}

async function renderPdf(browser, cert, outPdf) {
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(TPL), { autoescape: true });
  const html = env.render("certificate.njk", { cert });
  const tmp = path.join(TPL, `_tmp_${process.pid}_${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmp, html);
  try {
    const page = await browser.newPage();
    await page.goto("file://" + tmp, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(outPdf), { recursive: true });
    await page.pdf({ path: outPdf, format: "A4", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: true });
    await page.close();
  } finally { fs.rmSync(tmp, { force: true }); }
}

async function main() {
  const args = process.argv.slice(2);
  const { chromium } = require("playwright");

  if (args[0] === "--preview") {
    const [, confId, thesisId, n, out] = args;
    const c = confs.find((x) => x.id === confId);
    const hit = [...participants(c)].find((x) => x.t.id === thesisId && x.i === Number(n) - 1);
    const { cert } = await buildCert(c, hit.t, hit.a, hit.i, true);
    const b = await chromium.launch(); await renderPdf(b, cert, path.resolve(out)); await b.close();
    console.log("preview:", out);
    return;
  }

  const manifest = [];
  const report = [];
  let browser = null;
  for (const c of confs) {
    if (!c.certificate) { report.push(`${c.id}: сертифікати не налаштовані (немає блоку certificate)`); continue; }
    const miss = confMissing(c);
    if (miss.length) { report.push(`${c.id}: бракує – ${miss.join("; ")}`); continue; }
    for (const { t, a, i } of participants(c)) {
      const who = `${c.id} #${t.id} ${a.uk}`;
      if (!a.full_name || !["m", "f"].includes(a.gender)) { report.push(`${who}: бракує full_name або gender (m/f)`); continue; }
      const { slug, cert, verify } = await buildCert(c, t, a, i, false);
      const rel = `certs/${slug}.pdf`;
      manifest.push({ slug, number: cert.number, conf: c.id, thesis: t.id, author: i, full_name: a.full_name, issued: cert.issued, hours: cert.hours, pdf: `/files/${c.id}/${rel}`, verify });
      if (args[0] === "--check") continue;
      browser = browser || await chromium.launch();
      await renderPdf(browser, cert, path.join(ROOT, "src/files", c.id, rel));
    }
  }
  if (browser) await browser.close();
  if (args[0] !== "--check") fs.writeFileSync(path.join(ROOT, "data/certs.json"), JSON.stringify(manifest, null, 1) + "\n");
  console.log(`сертифікатів: ${manifest.length}`);
  for (const r of report) console.log("  · " + r);
}
main().catch((e) => { console.error(e); process.exit(1); });
