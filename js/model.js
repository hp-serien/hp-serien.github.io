// Ren logik: poäng, form och odds. Inget här rör sidan eller lagringen.

const iso = (y, md) => `${y}-${md}`;
export const today = () => new Date().toISOString().slice(0, 10);
export const isAutumn = (t) => t % 2 === 1;
const yearOf = (start, t) => start + Math.floor(t / 2);

export const termName = (start, t) => `${isAutumn(t) ? "Autumn" : "Spring"} ${yearOf(start, t)}`;

// Tidigaste datum för terminens ordinarie tentor. Omtentor precis före terminen räknas inte.
export const termStart = (start, t) => iso(yearOf(start, t), isAutumn(t) ? "09-10" : "01-20");

// Datum då en kurs senast borde vara klar om man följer planen.
export function dueDate(start, t, period) {
  const y = yearOf(start, t);
  if (isAutumn(t)) return period < 2 ? iso(y, "11-05") : iso(y + 1, "01-20");
  return period < 2 ? iso(y, "04-05") : iso(y, "06-15");
}

/**
 * Datum då ett moment borde vara klart. Höstens andra period har undervisning före jul och tentor
 * i januari, så labbar, projekt och kontrollskrivningar räknas från jul i stället för att vänta på tentorna.
 */
export function moduleDue(course, module, start, t) {
  const due = dueDate(start, t, course.terms[t]);
  if (!isAutumn(t) || course.terms[t] < 2) return due;
  const written = /tentamen/i.test(module.name) || course.exams.some((e) => e.module === module.code);
  return written ? due : iso(yearOf(start, t), "12-22");
}

export function currentTerm(start, date = today()) {
  for (let t = 1; t <= 10; t++) if (date <= dueDate(start, t, 2)) return t;
  return 10;
}

export const firstTerm = (course) => Math.min(...Object.keys(course.terms).map(Number));
export const isElective = (course) => course.vof !== "O" && course.vof !== "F";

/** Termin som kursen ligger i för en viss profil. */
export const termFor = (course, profile) => profile.electives[course.code] ?? firstTerm(course);

export const hpOf = (course) => (course.vof === "F" ? 0 : course.hp);

// Moment som behövs för hela kursen. Ett moment som ersätter andra räknas via dem.
export const requiredModules = (course) => course.modules.filter((m) => !m.replaces);

/** Koder för de moment som är ikryssade. */
export const tickedModules = (course, profile) => new Set(profile.parts?.[course.code]
  ?? (profile.done[course.code] ? requiredModules(course).map((m) => m.code) : []));

/** Ikryssade moment plus de som ett ikryssat moment ersätter. */
export function coveredModules(course, profile) {
  const ticked = tickedModules(course, profile);
  const replaced = course.modules.filter((m) => m.replaces && ticked.has(m.code)).flatMap((m) => m.replaces);
  return new Set([...ticked, ...replaced]);
}

/** Klarade hp i en kurs, även när bara vissa moment är klara. */
export function earnedHp(course, profile) {
  if (profile.done[course.code]) return course.hp;
  const covered = coveredModules(course, profile);
  return requiredModules(course).reduce((s, m) => s + (covered.has(m.code) ? m.hp : 0), 0);
}

export function setCourse(course, profile, on) {
  delete profile.parts?.[course.code];
  if (on) profile.done[course.code] = true;
  else delete profile.done[course.code];
}

export function setModule(course, profile, code, on) {
  const ticked = tickedModules(course, profile);
  if (on) ticked.add(code);
  else ticked.delete(code);
  setCourse(course, profile, false);
  if (!ticked.size) return;
  profile.parts ??= {};
  profile.parts[course.code] = [...ticked];
  const covered = coveredModules(course, profile);
  if (requiredModules(course).every((m) => covered.has(m.code))) profile.done[course.code] = true;
}

/** Sparar ett tentaresultat och låter momentet följa med när tentan klaras eller ångras. */
export function setAttempt(course, profile, exam, date, value) {
  const key = attemptKey(course.code, exam.code, date);
  const before = profile.attempts[key]?.result;
  if (value) profile.attempts[key] = value;
  else delete profile.attempts[key];
  if (!exam.module || before === value?.result) return;
  if (value?.result === "pass") setModule(course, profile, exam.module, true);
  else if (before === "pass") {
    const linked = course.exams.filter((e) => e.module === exam.module).map((e) => `${course.code}|${e.code}|`);
    const other = Object.entries(profile.attempts)
      .some(([k, a]) => a.result === "pass" && linked.some((l) => k.startsWith(l)));
    if (!other) setModule(course, profile, exam.module, false);
  }
}

export const plannedCourses = (program, profile) =>
  program.courses.filter((c) => !isElective(c) || c.code in profile.electives);

export const gradeCount = (s) => Object.values(s.grades).reduce((a, b) => a + b, 0);
export const passRate = (s) => {
  const n = gradeCount(s);
  return n ? 1 - (s.grades.U ?? 0) / n : null;
};

export const attemptKey = (code, mod, date) => `${code}|${mod}|${date}`;

export function attempts(program, profile) {
  const byCode = new Map(program.courses.map((c) => [c.code, c]));
  return Object.entries(profile.attempts)
    .map(([key, a]) => {
      const [code, mod, date] = key.split("|");
      const course = byCode.get(code);
      const sitting = course?.exams.find((m) => m.code === mod)?.sittings.find((s) => s.date === date);
      return { key, code, mod, date, course, rate: sitting ? passRate(sitting) : null, ...a };
    })
    .filter((a) => a.course)
    .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

/**
 * Poäng per tenta jämfört med alla som skrev: att klara en svår tenta ger mer
 * än att klara en lätt, och att kugga en lätt kostar mer än att kugga en svår.
 */
export function attemptScore(a) {
  const p = a.rate ?? 0.6;
  if (a.result === "pass") return Math.max(0.15, 1 - p);
  return -Math.max(0.15, p);
}

/** Kursens ordinarie tillfälle för en tenta: det första i den period då kursen läses. Null om det inte finns statistik. */
export function ordinarySitting(course, exam, start, t) {
  const due = dueDate(start, t, course.terms[t]);
  const y = yearOf(start, t);
  const from = isAutumn(t) ? iso(y, course.terms[t] < 2 ? "09-10" : "11-06") : iso(y, course.terms[t] < 2 ? "01-21" : "04-06");
  return exam.sittings.filter((s) => s.date >= from && s.date <= due)
    .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
}

/**
 * Tentatillfällen utan resultat från kursens ordinarie tenta fram till att den klarades, eller till i dag.
 * Är momentet klart utan att någon klarad tenta finns vet vi inte när den skrevs, så de hamnar i unknown.
 */
export function missedSittings(program, profile, date = today()) {
  const out = { missed: [], unknown: [] };
  if (!Object.keys(profile.done).length && !Object.keys(profile.parts ?? {}).length && !Object.keys(profile.attempts).length) return out;
  const on = (c, exams, result) => Object.entries(profile.attempts)
    .filter(([k, a]) => (!result || a.result === result) && exams.some((e) => k.startsWith(`${c.code}|${e.code}|`)))
    .map(([k]) => k.split("|")[2]);
  for (const c of plannedCourses(program, profile)) {
    if (c.vof === "F") continue;
    const covered = coveredModules(c, profile);
    for (const module of c.modules) {
      // Samma moment kan ha både en digital och en skriftlig tenta. De räknas som en, så att samma dag bara tas en gång.
      const exams = c.exams.filter((e) => e.module === module.code);
      const first = exams.map((e) => ordinarySitting(c, e, program.startYear, termFor(c, profile))?.date).filter(Boolean).sort()[0];
      if (!first || first > date) continue;
      const gives = c.modules.filter((m) => m === module || m.replaces?.includes(module.code)).map((m) => m.code);
      const passed = on(c, c.exams.filter((e) => gives.includes(e.module)), "pass").sort()[0];
      if (covered.has(module.code) && !passed) { out.unknown.push({ course: c, exam: exams[0], date: first }); continue; }
      // Vissa tentor går på flera dagar i samma vecka. Man skriver bara en av dem, så de räknas som ett tillfälle.
      const taken = [...on(c, exams), ...(passed ? [passed] : [])];
      const sameRound = (d) => taken.some((x) => Math.abs(new Date(x) - new Date(d)) < 7 * 864e5);
      for (const exam of exams) {
        for (const s of exam.sittings) {
          if (s.date < first || s.date > date || (passed && s.date >= passed) || sameRound(s.date)) continue;
          taken.push(s.date);
          out.missed.push({ course: c, exam, date: s.date });
        }
      }
    }
  }
  out.missed.sort((a, b) => a.course.name.localeCompare(b.course.name, "sv") || a.date.localeCompare(b.date));
  return out;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

export const FORMS = {
  none: { label: "Too little data", icon: "·", text: "Form shows once there are at least three exam results." },
  comeback: { label: "Comeback", icon: "↗", text: "The latest exams go clearly better than the ones before." },
  falling: { label: "Slipping", icon: "↘", text: "The latest exams go clearly worse than the ones before." },
  flying: { label: "Flying", icon: "↑", text: "Passes exams that many others fail." },
  stable: { label: "Steady", icon: "→", text: "Even results without big swings." },
  struggling: { label: "Struggling", icon: "↓", text: "The latest exams have been tough." },
};

/** Tentor man faktiskt skrev. Skippade räknas inte i formen. */
export const written = (list) => list.filter((a) => a.result !== "skip");

export function form(list) {
  const scores = written(list).map(attemptScore);
  if (scores.length < 3) return { key: "none", ...FORMS.none };
  const recent = mean(scores.slice(-3));
  const before = scores.slice(-8, -3);
  const trend = before.length >= 2 ? recent - mean(before) : 0;
  let key = "stable";
  if (trend >= 0.3 && recent > 0 && mean(before) < 0.1) key = "comeback";
  else if (trend <= -0.3 && recent < 0) key = "falling";
  else if (recent >= 0.3) key = "flying";
  else if (recent < -0.1) key = "struggling";
  return { key, recent, trend, ...FORMS[key] };
}

export function progress(program, profile, date = today()) {
  const start = program.startYear;
  let earned = 0;
  let expected = 0;
  let extra = 0;
  for (const c of program.courses) {
    const hp = earnedHp(c, profile);
    if (c.vof === "F") extra += hp;
    else earned += hp;
  }
  const fixed = program.courses.filter((c) => c.vof === "O");
  for (const c of fixed) {
    const t = firstTerm(c);
    if (dueDate(start, t, c.terms[t]) < date) expected += c.hp;
    else for (const m of requiredModules(c)) if (moduleDue(c, m, start, t) < date) expected += m.hp;
  }
  // Termin 7–9 består mest av valbara kurser, så där räknas 30 hp per avslutad termin.
  for (const t of [7, 8, 9]) {
    if (dueDate(start, t, 2) >= date) continue;
    expected += 30 - fixed.filter((c) => firstTerm(c) === t).reduce((s, c) => s + c.hp, 0);
  }
  return { earned, expected, extra, total: program.totalHp, diff: earned - expected };
}

function binomial(n, p) {
  let dist = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((v, k) => { next[k] += v * (1 - p); next[k + 1] += v * p; });
    dist = next;
  }
  return dist;
}

/**
 * Chansen att ha alla hp efter tio terminer. Kvarvarande hp delas i bitar om 6 hp.
 * Varje termin försöker man ta terminens kurser plus högst fyra släpande, och
 * exjobbet kräver att allt annat är klart. Det är en lekmodell, ingen riktig prognos.
 */
export function odds(program, profile, date = today()) {
  const { earned, expected, total } = progress(program, profile, date);
  if (earned >= total) return { p: 1, q: 1 };
  const list = attempts(program, profile);
  if (!earned) return null;
  const bonus = { flying: 0.03, comeback: 0.03, falling: -0.05, struggling: -0.04 }[form(list).key] ?? 0;
  // Egen takt, uppblandad med en gissning på 75 % så att tidiga resultat inte slår för hårt.
  const pace = (Math.min(earned, expected) + 0.75 * 45) / (expected + 45);
  const q = Math.min(0.97, Math.max(0.05, pace + bonus));
  const clear = q + (1 - q) * q * 0.5; // ordinarie tenta, sedan omtenta

  const UNIT = 6;
  const THESIS = 30;
  const backlog = Math.round(Math.max(0, expected - earned) / UNIT);
  let left = Math.max(0, Math.round((total - THESIS - earned) / UNIT) - backlog);
  const studyTerms = 10 - currentTerm(program.startYear, date);
  let dist = new Array(backlog + 1).fill(0);
  dist[backlog] = 1;

  for (let i = 0; i <= studyTerms; i++) {
    const fresh = i === studyTerms ? left : Math.min(left, Math.round(left / (studyTerms - i)));
    left -= fresh;
    const next = [];
    dist.forEach((v, b) => {
      if (!v) return;
      binomial(fresh + Math.min(b, 4), clear).forEach((pk, k) => {
        const nb = b + fresh - k;
        next[nb] = (next[nb] ?? 0) + v * pk;
      });
    });
    dist = Array.from(next, (v) => v ?? 0);
  }
  const p = (dist[0] ?? 0) * Math.max(0.85, q);
  return { p: Math.min(0.99, Math.max(0.01, p)), q };
}

export function emptyProfile(name, program) {
  return { id: crypto.randomUUID(), name, program, spec: "", done: {}, parts: {}, electives: {}, attempts: {} };
}

/** Samlade hp efter varje termin, räknat på den termin kursen ligger i: [0, efter termin 1, …, efter upTo]. */
export function hpByTerm(program, profile, upTo) {
  const per = new Array(upTo + 1).fill(0);
  for (const c of program.courses) {
    if (c.vof === "F") continue;
    const hp = earnedHp(c, profile);
    if (hp) per[Math.min(upTo, Math.max(1, termFor(c, profile)))] += hp;
  }
  for (let t = 1; t <= upTo; t++) per[t] += per[t - 1];
  return per;
}

const PACE = { flying: 1.08, comeback: 1.05, falling: 0.9, struggling: 0.9 };

/**
 * Prognos för fortsättningen. Takten (hp per termin) blandar de två senaste avslutade
 * terminerna med hela tiden hittills, och formen drar upp eller ner. Lekmodell, som oddsen.
 */
export function predict(program, profile, date = today()) {
  const start = program.startYear;
  const now = currentTerm(start, date);
  const done = now - 1;
  const { earned, total } = progress(program, profile, date);
  const series = hpByTerm(program, profile, Math.max(1, now));
  const before = series[done] ?? 0; // hp från avslutade terminer
  const overall = done ? before / done : 30;
  const recent = done >= 2 ? (before - series[done - 2]) / 2 : overall;
  const f = form(attempts(program, profile));
  const base = 0.6 * recent + 0.4 * overall;
  // Bra form ger inga extra poäng: bonusen lyfter högst till planens 30 hp, men den som redan tar mer behåller sin takt.
  const cap = Math.min(40, Math.max(30, base));
  const pace = Math.min(cap, Math.max(0, base * (PACE[f.key] ?? 1)));
  const endOfTerm = Math.min(total, Math.max(earned, before + pace));
  const left = total - endOfTerm;
  const finish = left <= 0 ? now : pace > 0 ? now + Math.ceil(left / pace) : null;
  return {
    pace, recent, overall, form: f, endOfTerm,
    trend: recent > overall * 1.1 ? "up" : recent < overall * 0.9 ? "down" : "flat",
    finish, finishName: finish && finish <= 20 ? termName(start, finish) : null, late: finish ? Math.max(0, finish - 10) : null,
  };
}
