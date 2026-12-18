// Fun facts om gruppen och tentorna. Ren logik som model.js: inget här rör sidan.
// Varje fakta är { big, title, text, who? } och kommer bara med när datan räcker till.

import * as M from "./model.js";

const fmt = (n) => n.toLocaleString("en-GB", { maximumFractionDigits: 1 });
const pct = (p) => `${Math.round(p * 100)}%`;
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const examName = (course, mod) => `${course.name} (${mod})`;
const by = (f) => (a, b) => f(b) - f(a);

/** Alla skrivna och skippade tentor i gruppen, med vem som skrev. */
function allAttempts(program, profiles) {
  return profiles.flatMap((p) => M.attempts(program, p).map((a) => ({ ...a, p })));
}

/** Tentor grupperade på kurs och moment. */
function byExam(list) {
  const map = new Map();
  for (const a of list) {
    if (a.result === "skip") continue;
    const k = `${a.code}|${a.mod}`;
    if (!map.has(k)) map.set(k, { course: a.course, mod: a.mod, list: [] });
    map.get(k).list.push(a);
  }
  return [...map.values()];
}

const RULES = [
  // Bara en i gruppen kuggade, de andra som skrev klarade.
  ({ exams }) => {
    const hit = exams
      .map((e) => {
        const failed = new Set(e.list.filter((a) => a.result === "fail").map((a) => a.p));
        const passed = new Set(e.list.filter((a) => a.result === "pass" && !failed.has(a.p)).map((a) => a.p));
        return { e, failed: [...failed], passed: passed.size };
      })
      .filter((x) => x.failed.length === 1 && x.passed >= 1)
      .sort(by((x) => x.passed))[0];
    return hit && {
      big: `1 of ${hit.passed + 1}`, title: "Lone failer", who: hit.failed[0],
      text: `Only ${hit.failed[0].name} has failed ${examName(hit.e.course, hit.e.mod)}. Everyone else in the group who sat it passed.`,
    };
  },
  // En tenta som ingen i gruppen har klarat.
  ({ exams }) => {
    const hit = exams
      .filter((e) => e.list.every((a) => a.result === "fail") && new Set(e.list.map((a) => a.p)).size >= 2)
      .sort(by((e) => e.list.length))[0];
    return hit && {
      big: `0 of ${new Set(hit.list.map((a) => a.p)).size}`, title: "Nobody has passed it",
      text: `Nobody in the group has passed ${examName(hit.course, hit.mod)} yet, after ${hit.list.length} attempts.`,
    };
  },
  // Längst sedan senaste klarade tentan.
  ({ list, people, date }) => {
    const hit = people
      .map((p) => ({ p, last: list.filter((a) => a.p === p && a.result === "pass" && a.date <= date).at(-1) }))
      .filter((x) => x.last)
      .sort(by((x) => days(x.last.date, date)))[0];
    if (!hit || days(hit.last.date, date) < 30) return null;
    return {
      big: `${days(hit.last.date, date)} d`, title: "Longest drought", who: hit.p,
      text: `${hit.p.name} last passed an exam on ${hit.last.date}: ${hit.last.course.name}.`,
    };
  },
  // Flest klarade tentor i rad.
  ({ list, people }) => {
    const best = people.map((p) => {
      let run = 0;
      let top = 0;
      for (const a of list.filter((x) => x.p === p && x.result !== "skip")) {
        run = a.result === "pass" ? run + 1 : 0;
        top = Math.max(top, run);
      }
      return { p, top, now: run };
    }).sort(by((x) => x.top))[0];
    return best && best.top >= 3 && {
      big: `${best.top} in a row`, title: "Longest streak", who: best.p,
      text: best.now === best.top
        ? `${best.p.name} has passed ${best.top} exams in a row and the streak is still alive.`
        : `${best.p.name} passed ${best.top} exams in a row before it ended.`,
    };
  },
  // Klarade tentan som flest andra kuggade.
  ({ list }) => {
    const hit = list.filter((a) => a.result === "pass" && a.rate != null).sort((a, b) => a.rate - b.rate)[0];
    return hit && hit.rate < 0.6 && {
      big: pct(hit.rate), title: "Giant slayer", who: hit.p,
      text: `${hit.p.name} passed ${hit.course.name} on ${hit.date}, when only ${pct(hit.rate)} of everyone who sat it passed.`,
    };
  },
  // Kuggade en tenta som nästan alla klarade.
  ({ list }) => {
    const hit = list.filter((a) => a.result === "fail" && a.rate != null).sort((a, b) => b.rate - a.rate)[0];
    return hit && hit.rate > 0.6 && {
      big: pct(hit.rate), title: "Bad luck cubed", who: hit.p,
      text: `${hit.p.name} failed ${hit.course.name} on ${hit.date}, although ${pct(hit.rate)} of everyone who sat it passed.`,
    };
  },
  // Flest försök på samma tenta.
  ({ exams }) => {
    const hit = exams.flatMap((e) => {
      const count = new Map();
      for (const a of e.list) count.set(a.p, (count.get(a.p) ?? 0) + 1);
      return [...count].map(([p, n]) => ({ e, p, n, passed: e.list.some((a) => a.p === p && a.result === "pass") }));
    }).sort(by((x) => x.n))[0];
    return hit && hit.n >= 2 && {
      big: `${hit.n}×`, title: "Most stubborn", who: hit.p,
      text: `${hit.p.name} has sat ${examName(hit.e.course, hit.e.mod)} ${hit.n} times${hit.passed ? " and finally passed it." : ". It has not stuck yet."}`,
    };
  },
  // Gruppen mot alla som skrev samma tentor.
  ({ list }) => {
    const rated = list.filter((a) => a.result !== "skip" && a.rate != null);
    if (rated.length < 5) return null;
    const group = rated.filter((a) => a.result === "pass").length / rated.length;
    const all = rated.reduce((s, a) => s + a.rate, 0) / rated.length;
    return {
      big: pct(group), title: group >= all ? "Better than average" : "Worse than average",
      text: `The group passes ${pct(group)} of the exams it sits. Everyone who sat the same exams passed ${pct(all)}.`,
    };
  },
  // Dagen då flest i gruppen klarade något.
  ({ list, people }) => {
    const count = new Map();
    for (const a of list) if (a.result === "pass") count.set(a.date, new Set([...(count.get(a.date) ?? []), a.p]));
    const hit = [...count].sort(by(([, ps]) => ps.size))[0];
    return hit && hit[1].size >= 3 && {
      big: `${hit[1].size} of ${people.length}`, title: "Best exam day",
      text: `On ${hit[0]}, ${hit[1].size} in the group passed at least one exam each. No other day has gone as well.`,
    };
  },
  // Flest skippade tentor.
  ({ list, people }) => {
    const hit = people.map((p) => ({ p, n: list.filter((a) => a.p === p && a.result === "skip").length })).sort(by((x) => x.n))[0];
    return hit && hit.n >= 2 && {
      big: `${hit.n}`, title: "Skip king", who: hit.p,
      text: `${hit.p.name} has skipped ${hit.n} exams. There is always a resit.`,
    };
  },
  // Två som ligger nästan lika i poäng.
  ({ ranked }) => {
    const hit = ranked.slice(1).map((r, i) => ({ a: ranked[i], b: r, gap: ranked[i].earned - r.earned }))
      .filter((x) => x.gap > 0).sort((x, y) => x.gap - y.gap)[0];
    return hit && hit.gap <= 6 && {
      big: `${fmt(hit.gap)} hp`, title: "Dead heat",
      text: `Only ${fmt(hit.gap)} hp separate ${hit.a.p.name} and ${hit.b.p.name}. One exam could flip it.`,
    };
  },
  // Ettans försprång.
  ({ ranked }) => ranked.length >= 2 && ranked[0].earned - ranked[1].earned >= 1 && {
    big: `${fmt(ranked[0].earned - ranked[1].earned)} hp`, title: "The lead", who: ranked[0].p,
    text: `${ranked[0].p.name} leads ${ranked[1].p.name} by ${fmt(ranked[0].earned - ranked[1].earned)} hp.`,
  },
  // Programmets svåraste tenta, från statistiken för alla som skrivit.
  ({ program, date }) => {
    const hit = programExams(program, date).sort((a, b) => a.rate - b.rate)[0];
    return hit && {
      big: pct(hit.rate), title: "Hardest in the programme",
      text: `Only ${pct(hit.rate)} of everyone who sits ${examName(hit.course, hit.exam.code)} passes it, counted over ${fmt(hit.n)} sittings.`,
    };
  },
  // Den största tentan någonsin.
  ({ program, date }) => {
    const hit = program.courses.flatMap((c) => c.exams.flatMap((e) => e.sittings.filter((s) => s.date <= date)
      .map((s) => ({ c, e, s, n: M.gradeCount(s) })))).sort(by((x) => x.n))[0];
    return hit && hit.n > 0 && {
      big: `${hit.n}`, title: "Biggest exam",
      text: `On ${hit.s.date}, ${hit.n} people sat ${examName(hit.c, hit.e.code)}. ${pct(M.passRate(hit.s))} passed it.`,
    };
  },
];

/** Tentor i programmet med minst 100 skrivningar totalt. */
function programExams(program, date) {
  return program.courses.flatMap((course) => course.exams.map((exam) => {
    const sittings = exam.sittings.filter((s) => s.date <= date);
    const n = sittings.reduce((s, x) => s + M.gradeCount(x), 0);
    const failed = sittings.reduce((s, x) => s + (x.grades.U ?? 0), 0);
    return { course, exam, n, rate: n ? 1 - failed / n : null };
  })).filter((x) => x.n >= 100);
}

export function facts(program, profiles, date = M.today()) {
  const list = allAttempts(program, profiles);
  const ctx = {
    program, date, list, people: profiles, exams: byExam(list),
    ranked: profiles.map((p) => ({ p, earned: M.progress(program, p, date).earned })).sort(by((x) => x.earned)),
  };
  return RULES.map((rule) => rule(ctx)).filter(Boolean);
}
