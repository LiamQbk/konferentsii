// One verification page per certificate per language.
import confs from "./confs.js";

export default function () {
  const out = [];
  const all = confs();
  for (const lang of ["uk", "en"]) {
    for (const c of all) {
      for (const s of c.sections) for (const t of s.theses || []) {
        (t.authors || []).forEach((a) => {
          if (a.cert) out.push({ lang, cert: a.cert, conf: c, thesis: t, author: a });
        });
      }
    }
  }
  return out;
}
