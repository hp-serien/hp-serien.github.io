// Läser texten från ett resultatintyg ur Ladok och för in den i en profil.
// Intyget listar bara godkända resultat, så inläsningen lägger bara till: inget som redan finns tas bort.
// Personnummer och kontrollkod läses aldrig in.

import * as M from "./model.js";

const DATE = String.raw`(\d{4}-\d{2}-\d{2})`;
const HP = String.raw`(\d+(?:[,.]\d+)?)\s*hp`;
const GRADE = String.raw`(5|4|3|G|VG|TH)`;
const NOTE = String.raw`(?:\s+\d+)?`;

const RE = {
  person: /^(.+?)\s+\d{6,8}[-+]\d{4}$/,
  done: /^avslutade kurser$/i,
  partial: /^delar i ej avslutade kurser$/i,
  end: /^(summering|noter och information)$/i,
  // Kursrad i avslutade kurser: "6,0 hp 3 2024-11-12 1", ibland med kursnamnet först på samma rad.
  course: new RegExp(String.raw`^(.*?)\s*${HP}\s+${GRADE}\s+${DATE}${NOTE}$`),
  // Moment i avslutade kurser: "Skriftlig tentamen ( 4,0 hp ) 3 2024-10-28 1".
  module: new RegExp(String.raw`^(.+?)\s*\(\s*${HP}\s*\)\s+${GRADE}\s+${DATE}${NOTE}$`),
  // Kursrubrik i ej avslutade kurser: "Fysik (5,0 hp)".
  partialCourse: new RegExp(String.raw`^(.+?)\s*\(\s*${HP}\s*\)$`),
  // Moment i ej avslutade kurser: "Laborationer 0,5 hp G 2026-06-04 2".
  partialModule: new RegExp(String.raw`^(.+?)\s+${HP}\s+${GRADE}\s+${DATE}${NOTE}$`),
  noise: /^(betygsfördelning|benämning|kontrollera intyget|verifierbart|sida \d|resultatintyg|utskriftsdatum|namn\b|\d{6,8}[-+]\d{4}|\d+(?:,\d+)?\s*%|totalt\b|postadress|linköpings universitet|581 83|https?:)/i,
};

const clean = (s) => s.replace(/[ \t]+/g, " ").replace(/\s+/g, " ").trim();
const norm = (s) => clean(s).toLowerCase().replace(/[‐–—]/g, "-");
const num = (s) => Number(s.replace(",", "."));

/** Gör om intygets text till { name, courses: [{ name, hp, done, modules: [{ name, hp, grade, date }] }] }. */
export function parse(text) {
  const out = { name: "", courses: [] };
  let section = null;
  let pending = "";
  let course = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw);
    if (!line) continue;
    let m;
    if (/resultatintyg|utskriftsdatum/i.test(line)) continue; // sidhuvud
    if (!out.name && !line.includes(":") && (m = line.match(RE.person))) { out.name = m[1]; continue; }
    if (RE.done.test(line)) { section = "done"; continue; }
    if (RE.partial.test(line)) { section = "partial"; course = null; continue; }
    if (RE.end.test(line)) { section = null; continue; }
    if (!section) continue;
    if (section === "done") {
      if ((m = line.match(RE.module)) && course) {
        course.modules.push({ name: m[1], hp: num(m[2]), grade: m[3], date: m[4] });
      } else if ((m = line.match(RE.course))) {
        course = { name: clean(m[1]) || pending, hp: num(m[2]), grade: m[3], date: m[4], done: true, modules: [] };
        out.courses.push(course);
        pending = "";
      } else if (!RE.noise.test(line) && !/^[\d,%() \-–]+$/.test(line) && !/^\d+,\d+%/.test(line)) {
        pending = line.includes(" - ") && /%/.test(line) ? pending : line;
      }
    } else {
      if ((m = line.match(RE.partialCourse))) {
        course = { name: m[1], hp: num(m[2]), done: false, modules: [] };
        out.courses.push(course);
      } else if ((m = line.match(RE.partialModule)) && course) {
        course.modules.push({ name: m[1], hp: num(m[2]), grade: m[3], date: m[4] });
      }
    }
  }
  return out;
}

function findCourse(program, name) {
  const n = norm(name);
  return program.courses.find((c) => norm(c.name) === n);
}

/** Matchar intygets moment mot kursens moment på namn och hp. Två moment med samma namn tar var sitt. */
function matchModules(course, modules) {
  const used = new Set();
  return modules.map((x) => {
    const hit = course.modules.find((m) => !used.has(m.code) && norm(m.name) === norm(x.name) && Math.abs(m.hp - x.hp) < 0.01)
      ?? course.modules.find((m) => !used.has(m.code) && Math.abs(m.hp - x.hp) < 0.01 && x.hp > 0
        && norm(m.name).split(" ")[0] === norm(x.name).split(" ")[0]);
    if (hit) used.add(hit.code);
    return { ...x, module: hit };
  });
}

/** Tentan som hör till ett moment. Har flera tentor samma moment väljs den som gick det datumet. */
function examFor(course, module, date) {
  const exams = course.exams.filter((e) => e.module === module.code);
  return exams.find((e) => e.sittings.some((s) => s.date === date)) ?? exams[0];
}

/**
 * För in ett tolkat intyg i profilen. Returnerar vad som hände, för att kunna visa det.
 * Kurser och moment kryssas i, och tentor läggs till som klarade med betyg.
 */
export function apply(program, profile, parsed) {
  const report = { courses: 0, modules: 0, exams: 0, unknown: [] };
  for (const x of parsed.courses) {
    const c = findCourse(program, x.name);
    if (!c) { report.unknown.push(x.name); continue; }
    if (M.isElective(c) && !(c.code in profile.electives)) profile.electives[c.code] = M.firstTerm(c);
    const modules = matchModules(c, x.modules);
    for (const m of modules) {
      if (!m.module) continue;
      const exam = examFor(c, m.module, m.date);
      if (exam) {
        const key = M.attemptKey(c.code, exam.code, m.date);
        if (profile.attempts[key]?.result !== "pass") report.exams++;
        profile.attempts[key] = /^[345]$/.test(m.grade) ? { result: "pass", grade: m.grade } : { result: "pass" };
      }
    }
    if (x.done) {
      if (!profile.done[c.code]) report.courses++;
      M.setCourse(c, profile, true);
    } else {
      for (const m of modules) {
        if (!m.module || M.tickedModules(c, profile).has(m.module.code)) continue;
        M.setModule(c, profile, m.module.code, true);
        report.modules++;
      }
    }
  }
  return report;
}
