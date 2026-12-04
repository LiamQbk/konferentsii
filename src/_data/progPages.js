// Published programme of professional development, per conference with certificates.
import confs from "./confs.js";
export default function () {
  const out = [];
  for (const lang of ["uk", "en"]) for (const c of confs()) if (c.hasProgram) out.push({ lang, conf: c });
  return out;
}
