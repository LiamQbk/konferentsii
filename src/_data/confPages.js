// One page per conference per language.
import confs from "./confs.js";

export default function () {
  const out = [];
  for (const lang of ["uk", "en"]) {
    for (const conf of confs()) out.push({ lang, conf });
  }
  return out;
}
