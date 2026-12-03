// Bibliographic reference for a thesis, per DSTU 8302:2015 (component part
// of conference proceedings). Written in the language of the thesis itself.

const UK_MONTHS_ABBR = ["січ.", "лют.", "берез.", "квіт.", "трав.", "черв.",
  "лип.", "серп.", "верес.", "жовт.", "листоп.", "груд."];
const EN_MONTHS_ABBR = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June",
  "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

function parts(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: m - 1, d };
}

export function shortDateRange(startIso, endIso, lang) {
  const a = parts(startIso);
  const b = parts(endIso || startIso);
  const M = lang === "en" ? EN_MONTHS_ABBR : UK_MONTHS_ABBR;
  const same = startIso === (endIso || startIso);
  if (lang === "en") {
    if (same) return `${M[a.m]} ${a.d}, ${a.y}`;
    if (a.m === b.m) return `${M[a.m]} ${a.d}–${b.d}, ${a.y}`;
    return `${M[a.m]} ${a.d} – ${M[b.m]} ${b.d}, ${b.y}`;
  }
  if (same) return `${a.d} ${M[a.m]} ${a.y} р.`;
  if (a.m === b.m) return `${a.d}–${b.d} ${M[a.m]} ${a.y} р.`;
  return `${a.d} ${M[a.m]} – ${b.d} ${M[b.m]} ${b.y} р.`;
}

const pick = (v, lang) => (v && typeof v === "object" ? v[lang] ?? v.uk ?? v.en : v);

export function bibliography(thesis, conf, site) {
  const L = thesis.lang === "en" ? "en" : "uk";
  const authors = (thesis.authors || []).map((a) => pick(a, L));
  const title = pick(thesis.title, L).replace(/\.$/, "");
  const city = pick(site.city, L);
  const publisher = pick(conf.publisher || site.org, L);
  const year = conf.date_start.slice(0, 4);
  const when = shortDateRange(conf.date_start, conf.date_end, L);
  const confTitle = pick(conf.title, L);
  const proc = pick(conf.proceedings, L);
  const url = `${site.url}/files/${conf.id}/${thesis.pdf}`;

  let head;
  if (authors.length <= 4) head = `${authors.join(", ")} ${title}.`;
  else head = `${title} / ${authors[0]} ${L === "en" ? "et al." : "та ін."}`;

  const place = L === "en" ? `(${city}, ${when})` : `(м. ${city}, ${when})`;
  const pages = thesis.pages ? (L === "en" ? ` P. ${thesis.pages}.` : ` С. ${thesis.pages}.`) : "";

  return `${head} ${confTitle} : ${proc} ${place}. ${city} : ${publisher}, ${year}.${pages} URL: ${url}`;
}
