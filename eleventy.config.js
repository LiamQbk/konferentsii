import yaml from "js-yaml";
import { bibliography, shortDateRange } from "./tools/bib.js";

const UK_MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня",
  "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

const pick = (v, lang) => (v && typeof v === "object" ? v[lang] ?? v.uk ?? v.en : v);

function longDateRange(start, end, lang) {
  end = end || start;
  const [y1, m1, d1] = start.split("-").map(Number);
  const [y2, m2, d2] = end.split("-").map(Number);
  if (lang === "en") {
    const M = EN_MONTHS;
    if (start === end) return `${M[m1 - 1]} ${d1}, ${y1}`;
    if (m1 === m2 && y1 === y2) return `${M[m1 - 1]} ${d1}–${d2}, ${y1}`;
    return `${M[m1 - 1]} ${d1}, ${y1} – ${M[m2 - 1]} ${d2}, ${y2}`;
  }
  const M = UK_MONTHS;
  if (start === end) return `${d1} ${M[m1 - 1]} ${y1} р.`;
  if (m1 === m2 && y1 === y2) return `${d1}–${d2} ${M[m1 - 1]} ${y1} р.`;
  return `${d1} ${M[m1 - 1]} ${y1} р. – ${d2} ${M[m2 - 1]} ${y2} р.`;
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "src/files": "files" });
  eleventyConfig.addPassthroughCopy({ "src/.htaccess": ".htaccess" });

  eleventyConfig.addFilter("pick", pick);
  eleventyConfig.addFilter("t", (key, lang, i18n) => pick(i18n[key], lang) ?? key);
  eleventyConfig.addFilter("dateRange", (c, lang) => longDateRange(c.date_start, c.date_end, lang));
  eleventyConfig.addFilter("shortDate", (c, lang) => shortDateRange(c.date_start, c.date_end, lang));
  eleventyConfig.addFilter("bib", (thesis, conf, site) => bibliography(thesis, conf, site));
  eleventyConfig.addFilter("altLangUrl", (url, lang) =>
    url.replace(/^\/(uk|en)\//, `/${lang === "uk" ? "en" : "uk"}/`));
  // Today in Kyiv at build time: a conference is upcoming until its last day has passed.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());
  const isUpcoming = (c) => (c.date_end || c.date_start) >= today;
  eleventyConfig.addFilter("isUpcoming", isUpcoming);
  eleventyConfig.addFilter("upcoming", (confs) => confs.filter(isUpcoming).reverse());
  eleventyConfig.addFilter("archived", (confs) => confs.filter((c) => !isUpcoming(c)));
  eleventyConfig.addFilter("dmy", (iso) => String(iso).split("-").reverse().join("."));
  eleventyConfig.addFilter("json", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));

  // Data for the thesis modal, prepared per page language.
  eleventyConfig.addFilter("thesesData", (conf, lang, site) => {
    const out = {};
    for (const s of conf.sections) {
      for (const t of s.theses || []) {
        const orig = t.lang === "en" ? "en" : "uk";
        out[t.id] = {
          authors: (t.authors || []).map((a) => pick(a, lang)).join(", "),
          title: pick(t.title, lang),
          origTitle: orig !== lang ? pick(t.title, orig) : null,
          affiliation: pick(t.affiliation, lang),
          section: pick(s.title, lang),
          textLang: orig,
          bib: bibliography(t, conf, site),
          pdf: `/files/${conf.id}/${t.pdf}`,
          certs: (t.authors || []).filter((a) => a.cert).map((a) => ({ name: a.cert.full_name, pdf: a.cert.pdf, page: `/${lang}/cert/${a.cert.slug}/` })),
        };
      }
    }
    return out;
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    templateFormats: ["njk", "md"],
    htmlTemplateEngine: "njk",
  };
}
