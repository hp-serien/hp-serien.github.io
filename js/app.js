import * as M from "./model.js";
import * as S from "./store.js";

const app = document.getElementById("app");
const dialog = document.getElementById("dialog");
const programs = new Map();
const open = new Set(); // utfällda kurser
const state = { profiles: [], base: null, dirty: false, locked: false, stale: false, file: null, password: "" };

// ---------- Små hjälpare ----------

/** Bygger element. Text läggs alltid in som text, aldrig som HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "width") el.style.width = v;
    else if (k in el && typeof v !== "string") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}
/** Pixelfigur som alltid blir densamma för samma profil. */
function avatar(id) {
  let seed = 2166136261;
  for (const ch of id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 2 ** 32;
  };
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 9 9");
  svg.setAttribute("class", `avatar av-${Math.floor(next() * 6)}`);
  svg.setAttribute("aria-hidden", "true");
  const pixel = (x, y, cls) => {
    const r = document.createElementNS(NS, "rect");
    for (const [k, v] of Object.entries({ x, y, width: 1.02, height: 1.02, class: cls })) r.setAttribute(k, v);
    svg.append(r);
  };
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 4; x++) {
      const eye = y === 2 && x === 2;
      const body = (y > 0 && y < 5 && x > 0) || next() < 0.45;
      if (!eye && !body) continue;
      pixel(1 + x, 1 + y, eye ? "eye" : "px");
      if (x < 3) pixel(7 - x, 1 + y, eye ? "eye" : "px");
    }
  }
  return svg;
}

const fmt = (n) => n.toLocaleString("sv-SE", { maximumFractionDigits: 1 });
const pct = (p) => `${Math.round(p * 100)} %`;
const programOf = (p) => programs.get(p.program);

function changed() {
  state.dirty = true;
  S.saveDraft({ profiles: state.profiles, base: state.base, dirty: true });
  render();
}

const toast = document.getElementById("toast");

/** Gör en ändring i en kurs och visar hur många hp den gav. */
function score(p, c, change) {
  const before = M.earnedHp(c, p);
  const wasDone = p.done[c.code];
  change();
  changed();
  const diff = M.earnedHp(c, p) - before;
  if (!diff) return;
  toast.replaceChildren(h("div", { class: diff > 0 ? "pop" : "pop loss" },
    h("b", {}, `${diff > 0 ? "+" : "−"}${fmt(Math.abs(diff))} hp`),
    h("span", {}, p.done[c.code] && !wasDone ? `${c.name} klar!` : c.name)));
}

// ---------- Delar ----------

function formBadge(f) {
  return h("span", { class: `badge form-${f.key}`, title: f.text }, h("span", { "aria-hidden": "true" }, f.icon), ` ${f.label}`);
}

function progressBar(pr) {
  const label = `${fmt(pr.earned)} av ${pr.total} hp, enligt plan ${fmt(pr.expected)} hp`;
  const part = (hp) => `${Math.min(100, (hp / pr.total) * 100)}%`;
  const mark = h("span", { class: "plan-mark" });
  mark.style.left = part(pr.expected);
  return h("span", { class: "bar", role: "img", "aria-label": label, title: label },
    h("span", { class: "behind", width: part(pr.expected) }),
    h("span", { class: "fill", width: part(pr.earned) }), mark);
}

function diffText(pr) {
  if (Math.abs(pr.diff) < 0.5) return "I fas med planen";
  return pr.diff > 0 ? `${fmt(pr.diff)} hp före planen` : `${fmt(-pr.diff)} hp efter planen`;
}

const RESULTS = { pass: "Klarade", fail: "Kuggade", skip: "Skippade" };
const ORDER = ["U", "3", "4", "5", "G", "VG"];

function distribution(sitting) {
  const n = M.gradeCount(sitting);
  const parts = ORDER.filter((g) => sitting.grades[g]);
  const label = parts.map((g) => `${g}: ${sitting.grades[g]}`).join(", ");
  return h("div", { class: "dist", role: "img", "aria-label": label, title: label },
    parts.map((g) => h("span", { class: `g g-${g}`, width: `${(sitting.grades[g] / n) * 100}%` })));
}

const legend = () => h("p", { class: "legend" },
  [["U", "U"], ["3", "3 eller G"], ["4", "4"], ["5", "5"]].map(([g, t]) => h("span", {}, h("i", { class: `g g-${g}` }), t)));

function dots(list) {
  return h("span", { class: "dots" }, list.slice(-8).map((a) => {
    const text = `${a.course.name} ${a.date}: ${RESULTS[a.result]}${a.grade ? ` med ${a.grade}` : ""}`;
    return h("i", { class: `dot dot-${a.result}`, title: text, role: "img", "aria-label": text },
      { pass: "✓", fail: "✕", skip: "–" }[a.result]);
  }));
}

// ---------- Vyer ----------

function viewHome() {
  if (state.locked) return viewLocked();
  const rows = state.profiles
    .map((p) => {
      const program = programOf(p);
      const list = M.attempts(program, p);
      return { p, program, list, pr: M.progress(program, p), f: M.form(list), o: M.odds(program, p) };
    })
    .sort((a, b) => b.pr.earned - a.pr.earned || a.p.name.localeCompare(b.p.name, "sv"));

  return [
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Topplistan"),
        h("p", { class: "muted" }, "Gult är klarade hp. Rött är det man ligger efter planen.")),
      h("button", { class: "primary", onclick: newProfileDialog }, "Ny spelare")),
    !state.file && h("p", { class: "note" }, "Inget är publicerat än. Det du fyller i sparas i den här webbläsaren tills du trycker Publicera."),
    rows.length
      ? h("ol", { class: "people" }, rows.map(({ p, program, list, pr, f, o }, i) =>
        h("li", {}, h("a", { href: `#/p/${p.id}` },
          h("span", { class: "rank" }, String(i + 1)),
          avatar(p.id),
          h("span", { class: "who" }, h("strong", {}, p.name), h("small", {}, program.name)),
          h("span", { class: "hp" }, h("span", {}, h("b", {}, fmt(pr.earned)), ` av ${pr.total} hp`, h("small", {}, diffText(pr))), progressBar(pr)),
          h("span", { class: "state" }, formBadge(f), dots(list)),
          h("span", { class: "chance" }, h("b", {}, o ? pct(o.p) : "–"), h("small", {}, "på fem år"))))))
      : h("p", { class: "empty" }, "Inga spelare än. Lägg till den första med Ny spelare."),
  ];
}

function viewLocked() {
  const input = h("input", { type: "password", id: "pw", autocomplete: "current-password", required: true });
  const error = h("p", { class: "error", role: "alert" });
  return h("form", {
    class: "lock",
    onsubmit: async (e) => {
      e.preventDefault();
      error.textContent = "";
      if (await unlock(input.value)) { S.rememberPassword(input.value); render(); }
      else { error.textContent = "Fel lösenord. Försök igen."; input.select(); }
    },
  },
  h("h1", {}, "Profilerna är låsta"),
  h("p", {}, "Skriv gruppens lösenord. Webbläsaren kommer ihåg det till nästa gång."),
  h("label", { for: "pw" }, "Lösenord"), input, error,
  h("button", { class: "primary" }, "Lås upp"));
}

function viewProfile(id) {
  if (state.locked) return viewLocked();
  const p = state.profiles.find((x) => x.id === id);
  if (!p) return [h("h1", {}, "Profilen finns inte"), h("p", {}, h("a", { href: "#/" }, "Till listan"))];
  const program = programOf(p);
  const pr = M.progress(program, p);
  const list = M.attempts(program, p);
  const f = M.form(list);
  const o = M.odds(program, p);
  const now = M.currentTerm(program.startYear);
  const passed = list.filter((a) => a.result === "pass").length;
  const written = list.filter((a) => a.result !== "skip").length;
  const decimal = (x) => x.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return [
    h("p", { class: "crumb" }, h("a", { href: "#/" }, "← Topplistan")),
    h("div", { class: "head" },
      avatar(p.id),
      h("div", {}, h("h1", {}, p.name),
        h("p", { class: "muted" }, `${program.name} · började ${program.startYear} · termin ${now}`)),
      h("button", { onclick: () => editProfileDialog(p) }, "Redigera")),
    h("section", { class: "summary", "aria-label": "Sammanfattning" },
      h("div", {}, h("h2", {}, "Poäng"),
        h("p", { class: "big" }, fmt(pr.earned), h("small", {}, ` av ${pr.total} hp`)), progressBar(pr),
        h("p", {}, `${diffText(pr)}. Planen ligger på ${fmt(pr.expected)} hp nu.`,
          pr.extra ? ` Dessutom ${fmt(pr.extra)} hp frivilligt.` : "")),
      h("div", {}, h("h2", {}, "Form"), h("p", { class: "big" }, formBadge(f)), dots(list),
        h("p", {}, f.text, written ? ` Klarat ${passed} av ${written} skrivna tentor.` : "")),
      h("div", {}, h("h2", {}, "Klar på fem år"),
        h("p", { class: "big" }, o ? pct(o.p) : "–", o && h("small", {}, ` odds ${decimal(1 / o.p)}`)),
        h("p", {}, o ? "En lekfull uppskattning från takt, släpande kurser och form." : "Kryssa i några kurser för att få odds."))),
    Array.from({ length: 10 }, (_, i) => termSection(program, p, i + 1, now)),
  ];
}

function termSection(program, p, t, now) {
  const courses = M.plannedCourses(program, p).filter((c) => M.termFor(c, p) === t)
    .sort((a, b) => a.terms[t] - b.terms[t] || a.code.localeCompare(b.code));
  const total = courses.reduce((s, c) => s + M.hpOf(c), 0);
  const done = courses.filter((c) => c.vof !== "F").reduce((s, c) => s + M.earnedHp(c, p), 0);
  const electives = program.courses.some((c) => M.isElective(c) && t in c.terms);
  return h("section", { class: total && done >= total ? "term cleared" : "term" },
    h("div", { class: "term-head" },
      h("h2", {}, `Termin ${t} `, h("small", {}, M.termName(program.startYear, t), t === now ? " · nu" : "")),
      h("span", { class: "muted" }, `${fmt(done)} av ${fmt(total)} hp`)),
    courses.length ? h("ul", { class: "courses" }, courses.map((c) => courseRow(program, p, c))) : null,
    electives && h("button", { class: "quiet", onclick: () => electiveDialog(program, p, t) }, "Lägg till valbar kurs"));
}

function courseRow(program, p, c) {
  const id = `${p.id}-${c.code}`;
  const done = !!p.done[c.code];
  const earned = M.earnedHp(c, p);
  const mine = M.attempts(program, p).filter((a) => a.code === c.code);
  const canOpen = c.modules.length > 1 || c.exams.length > 0 || M.isElective(c);
  const isOpen = canOpen && open.has(id);
  const text = [c.name, h("small", {}, c.code, c.vof === "F" ? " · frivillig" : "")];
  return h("li", { class: done ? "done" : earned ? "partial" : "" },
    h("div", { class: "course" },
      h("input", {
        type: "checkbox", id: `c-${c.code}`, checked: done, indeterminate: !done && earned > 0,
        "aria-label": `Hela ${c.name} klar`, title: "Hela kursen klar", "data-focus": `done-${c.code}`,
        onchange: (e) => score(p, c, () => M.setCourse(c, p, e.target.checked)),
      }),
      canOpen
        ? h("button", {
          class: "name", "aria-expanded": String(isOpen), "data-focus": `open-${c.code}`,
          onclick: () => { if (isOpen) open.delete(id); else open.add(id); render(); },
        }, text)
        : h("label", { class: "name", for: `c-${c.code}` }, text),
      dots(mine),
      courseBar(c, p),
      h("span", { class: "hp-cell" }, done || !earned ? `${fmt(c.hp)} hp` : `${fmt(earned)} av ${fmt(c.hp)} hp`)),
    isOpen && h("div", { class: "inside" },
      moduleList(p, c),
      c.exams.length > 0 && [h("div", { class: "exam-head" }, h("h3", {}, "Tentor"), legend()),
        c.exams.map((m) => examModule(program, p, c, m, M.termFor(c, p)))],
      M.isElective(c) && removeElective(p, c)));
}

/** En ruta per moment, lika bred som momentets andel av kursens hp. */
function courseBar(c, p) {
  const covered = M.coveredModules(c, p);
  return h("span", { class: "course-bar", "aria-hidden": "true" }, M.requiredModules(c).map((m) => {
    const el = h("i", { class: covered.has(m.code) ? "on" : "", title: `${m.name}, ${fmt(m.hp)} hp` });
    el.style.flexGrow = m.hp;
    return el;
  }));
}

function moduleList(p, c) {
  const ticked = M.tickedModules(c, p);
  const covered = M.coveredModules(c, p);
  return h("ul", { class: "modules" }, c.modules.map((m) => {
    const by = !ticked.has(m.code) && covered.has(m.code) && c.modules.find((x) => x.replaces?.includes(m.code));
    const note = by ? ` · ersatt av ${by.code}` : m.replaces ? ` · ersätter ${m.replaces.join(" och ")}` : "";
    return h("li", {}, h("label", {},
      h("input", {
        type: "checkbox", checked: covered.has(m.code), disabled: !!by, "data-focus": `mod-${c.code}-${m.code}`,
        onchange: (e) => score(p, c, () => M.setModule(c, p, m.code, e.target.checked)),
      }),
      h("span", {}, m.name, h("small", {}, m.code, note)),
      h("b", {}, `${fmt(m.hp)} hp`)));
  }));
}

const removeElective = (p, c) => h("button", {
  class: "quiet danger",
  onclick: () => {
    M.setCourse(c, p, false);
    delete p.electives[c.code];
    for (const k of Object.keys(p.attempts)) if (k.startsWith(`${c.code}|`)) delete p.attempts[k];
    changed();
  },
}, "Ta bort kursen från profilen");

function examModule(program, p, c, m, t) {
  const from = M.termStart(program.startYear, t);
  const known = m.sittings.filter((s) => s.date >= from
    || M.attemptKey(c.code, m.code, s.date) in p.attempts);
  const knownDates = new Set(known.map((s) => s.date));
  const manual = Object.keys(p.attempts)
    .map((k) => k.split("|"))
    .filter(([code, mod, date]) => code === c.code && mod === m.code && !knownDates.has(date))
    .map(([, , date]) => ({ date, grades: {} }));
  const rows = [...known, ...manual].sort((a, b) => a.date.localeCompare(b.date));
  const dateInput = h("input", { type: "date", max: M.today(), "aria-label": "Datum för annat tillfälle" });
  return h("div", { class: "module" },
    h("h4", {}, m.name, " ", h("small", {}, m.code)),
    rows.length
      ? h("ul", {}, rows.map((s) => sittingRow(p, c, m, s)))
      : h("p", { class: "muted" }, "Inga tillfällen med resultat än sedan kursen började."),
    h("div", { class: "add-date" }, dateInput,
      h("button", {
        class: "quiet",
        onclick: () => {
          if (!dateInput.value || dateInput.value > M.today()) { dateInput.focus(); return; }
          if (M.attemptKey(c.code, m.code, dateInput.value) in p.attempts) return;
          score(p, c, () => M.setAttempt(c, p, m, dateInput.value, { result: "pass" }));
        },
      }, "Lägg till annat datum")));
}

function sittingRow(p, c, m, s) {
  const key = M.attemptKey(c.code, m.code, s.date);
  const a = p.attempts[key];
  const n = M.gradeCount(s);
  const set = (value) => score(p, c, () => M.setAttempt(c, p, m, s.date, value));
  const graded = m.sittings.some((x) => x.grades["3"] || x.grades["4"] || x.grades["5"]);
  return h("li", { class: "sitting" },
    h("time", { datetime: s.date }, s.date),
    n ? h("div", { class: "stat" }, distribution(s), h("small", {}, `${pct(M.passRate(s))} klarade av ${n}`))
      : h("div", { class: "stat" }, h("small", {}, "Ingen statistik")),
    h("div", { class: "choice", role: "group", "aria-label": `Resultat ${s.date}` },
      ["skip", "fail", "pass"].map((r) => h("button", {
        class: `c-${r}`, "aria-pressed": String(a?.result === r), "data-focus": `${key}-${r}`,
        onclick: () => set(a?.result === r ? null : { result: r }),
      }, RESULTS[r])),
      a?.result === "pass" && graded && h("select", {
        "aria-label": "Betyg", "data-focus": `${key}-grade`,
        onchange: (e) => set(e.target.value ? { result: "pass", grade: e.target.value } : { result: "pass" }),
      }, ["", "3", "4", "5"].map((g) => h("option", { value: g, selected: (a.grade ?? "") === g }, g || "Betyg")))));
}

let search = "";
function viewExams() {
  const program = [...programs.values()][0];
  const results = h("div", {});
  const draw = () => {
    const q = search.trim().toLowerCase();
    const hits = program.courses
      .filter((c) => c.exams.length && (q ? `${c.code} ${c.name}`.toLowerCase().includes(q) : c.vof === "O"))
      .sort((a, b) => M.firstTerm(a) - M.firstTerm(b) || a.code.localeCompare(b.code));
    results.replaceChildren(...(hits.length ? hits.map(statCourse) : [h("p", { class: "empty" }, "Ingen kurs med tentastatistik matchar.")]));
  };
  draw();
  return [
    h("div", { class: "head" }, h("div", {}, h("h1", {}, "Tentastatistik"),
      h("p", { class: "muted" }, `Alla tillfällen sedan ${program.startYear}. Sök för att även se valbara kurser.`))),
    h("input", {
      type: "search", class: "search", placeholder: "Kurskod eller namn", "aria-label": "Sök kurs", value: search,
      oninput: (e) => { search = e.target.value; draw(); },
    }),
    legend(), results,
  ];
}

function statCourse(c) {
  const all = c.exams.flatMap((m) => m.sittings);
  const n = all.reduce((s, x) => s + M.gradeCount(x), 0);
  const failed = all.reduce((s, x) => s + (x.grades.U ?? 0), 0);
  return h("details", { class: "stat-course" },
    h("summary", {}, h("span", { class: "name" }, c.name, h("small", {}, `${c.code} · termin ${M.firstTerm(c)}`)),
      h("span", {}, h("b", {}, pct(1 - failed / n)), " klarar")),
    c.exams.map((m) => h("div", { class: "module" }, h("h3", {}, m.name, " ", h("small", {}, m.code)),
      h("ul", {}, m.sittings.map((s) => h("li", { class: "sitting" }, h("time", {}, s.date),
        h("div", { class: "stat" }, distribution(s), h("small", {}, `${pct(M.passRate(s))} klarade av ${M.gradeCount(s)}`))))))),
    h("p", {}, h("a", { href: `https://studieinfo.liu.se/kurs/${c.code}` }, "Kursplan på Studieinfo")));
}

// ---------- Dialoger ----------

function showDialog(title, body, submitText, onSubmit, extra) {
  const error = h("p", { class: "error", role: "alert" });
  const submit = h("button", { class: "primary" }, submitText);
  dialog.replaceChildren(h("form", {
    onsubmit: async (e) => {
      e.preventDefault();
      error.textContent = "";
      submit.disabled = true;
      try {
        await onSubmit();
        dialog.close();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    },
  }, h("h2", {}, title), [body].flat().filter(Boolean), error,
  h("div", { class: "actions" }, extra, h("button", { type: "button", onclick: () => dialog.close() }, "Avbryt"), submit)));
  dialog.showModal();
}

const field = (label, input, hint) => h("label", { class: "field" }, label, input, hint && h("small", {}, hint));

function newProfileDialog() {
  const name = h("input", { required: true, maxlength: "40", autocomplete: "off" });
  const program = h("select", {}, [...programs.values()].map((p) => h("option", { value: p.id }, `${p.name}, start ${p.startYear}`)));
  showDialog("Ny spelare", [field("Namn", name), field("Utbildning", program)], "Skapa", () => {
    if (!name.value.trim()) throw new Error("Skriv ett namn.");
    const p = M.emptyProfile(name.value.trim(), program.value);
    state.profiles.push(p);
    changed();
    location.hash = `#/p/${p.id}`;
  });
}

function editProfileDialog(p) {
  const program = programOf(p);
  const name = h("input", { required: true, maxlength: "40", value: p.name, autocomplete: "off" });
  const spec = h("select", {}, h("option", { value: "" }, "Inte vald"),
    Object.entries(program.specs).map(([k, v]) => h("option", { value: k, selected: p.spec === k }, v)));
  const now = M.currentTerm(program.startYear);
  const remove = h("button", {
    type: "button", class: "danger",
    onclick: () => {
      if (!confirm(`Ta bort ${p.name} och alla resultat?`)) return;
      state.profiles = state.profiles.filter((x) => x !== p);
      dialog.close();
      location.hash = "#/";
      changed();
    },
  }, "Ta bort");
  const fill = h("button", {
    type: "button",
    onclick: () => {
      for (const c of program.courses) if (c.vof === "O" && M.firstTerm(c) < now) M.setCourse(c, p, true);
      dialog.close();
      changed();
    },
  }, `Kryssa i allt till och med termin ${now - 1}`);
  showDialog("Redigera profil", [field("Namn", name),
    field("Inriktning", spec, "Används för att filtrera valbara kurser."), now > 1 && fill], "Spara", () => {
    if (!name.value.trim()) throw new Error("Skriv ett namn.");
    p.name = name.value.trim();
    p.spec = spec.value;
    changed();
  }, remove);
}

function electiveDialog(program, p, t) {
  const q = h("input", { type: "search", placeholder: "Kurskod eller namn", "aria-label": "Sök valbar kurs" });
  const only = h("input", { type: "checkbox", checked: !!p.spec });
  const select = h("select", { size: "9", required: true, "aria-label": "Valbara kurser" });
  const draw = () => {
    const term = q.value.trim().toLowerCase();
    select.replaceChildren(...program.courses
      .filter((c) => M.isElective(c) && t in c.terms && !(c.code in p.electives)
        && (!only.checked || !p.spec || c.specs.includes(p.spec))
        && `${c.code} ${c.name}`.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name, "sv"))
      .map((c) => h("option", { value: c.code }, `${c.name} (${c.code}, ${fmt(c.hp)} hp)`)));
  };
  q.addEventListener("input", draw);
  only.addEventListener("change", draw);
  draw();
  showDialog(`Valbar kurs, termin ${t}`, [q,
    p.spec && h("label", { class: "check" }, only, `Bara ${program.specs[p.spec]}`), select], "Lägg till", () => {
    if (!select.value) throw new Error("Välj en kurs i listan.");
    p.electives[select.value] = t;
    changed();
  });
}

function publishDialog() {
  const first = !state.file;
  const pw = h("input", { type: "password", required: true, minlength: "12", autocomplete: "new-password", value: state.password });
  const token = h("input", { type: "password", required: true, autocomplete: "off", value: S.savedToken() });
  const keep = h("input", { type: "checkbox", checked: !!S.savedToken() });
  const force = h("input", { type: "checkbox" });
  const forceRow = h("label", { class: "check", hidden: true }, force, "Skriv över den nyare versionen med min");
  showDialog("Publicera", [
    h("p", {}, "Profilerna krypteras i webbläsaren innan de skickas till GitHub. Sidan uppdateras för alla inom någon minut."),
    field(first ? "Välj ett lösenord för gruppen" : "Gruppens lösenord", pw,
      first ? "Minst 12 tecken, gärna flera slumpade ord. Den krypterade filen är publik, så ett svagt lösenord går att gissa."
        : "Ändra det här om du vill byta lösenord för alla."),
    field("GitHub-nyckel", token, h("span", {}, "Skapa en ",
      h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener" }, "fine-grained token"),
      " för bara repot studiekollen med Contents: Read and write.")),
    h("label", { class: "check" }, keep, "Kom ihåg nyckeln i den här webbläsaren"), forceRow,
  ], "Publicera", async () => {
    try {
      const saved = await S.publish({
        profiles: state.profiles, base: state.base, password: pw.value, force: force.checked,
        currentPassword: state.password || pw.value, token: token.value.trim(),
      });
      S.rememberToken(token.value.trim(), keep.checked);
      S.rememberPassword(pw.value);
      Object.assign(state, { base: saved.updatedAt, dirty: false, stale: false, password: pw.value, file: state.file ?? {} });
      S.saveDraft({ profiles: state.profiles, base: state.base, dirty: false });
      render();
    } catch (e) {
      if (e.conflict) forceRow.hidden = false;
      throw e;
    }
  });
}

// ---------- Start och rendering ----------

async function unlock(password) {
  let data;
  try { data = await S.decrypt(state.file, password); } catch { return false; }
  state.password = password;
  state.locked = false;
  const draft = S.loadDraft();
  // Ett utkast vinner om det bygger på en publicerad version och har egna ändringar,
  // eller om Pages inte hunnit visa det senast publicerade.
  const useDraft = draft?.base && (draft.dirty || draft.base > data.updatedAt);
  state.stale = !!useDraft && draft.base < data.updatedAt;
  Object.assign(state, useDraft
    ? { profiles: draft.profiles, base: draft.base, dirty: draft.dirty }
    : { profiles: data.profiles, base: data.updatedAt, dirty: false });
  return true;
}

function renderSync() {
  document.getElementById("sync").replaceChildren(...(state.locked || !state.dirty ? [] : [
    h("span", { class: "muted" }, state.stale ? "Du ser ditt utkast, en nyare version finns" : "Opublicerade ändringar"),
    state.base && h("button", {
      class: "quiet",
      onclick: () => {
        if (!confirm("Släng dina opublicerade ändringar?")) return;
        S.clearDraft();
        location.reload();
      },
    }, state.stale ? "Visa den nya" : "Ångra"),
    h("button", { class: "primary", onclick: publishDialog }, "Publicera"),
  ].filter(Boolean)));
}

function render() {
  const focus = document.activeElement?.dataset?.focus;
  const [, route, id] = location.hash.split("/");
  const view = route === "tentor" ? viewExams() : route === "p" ? viewProfile(id) : viewHome();
  app.replaceChildren(...[view].flat(Infinity).filter(Boolean));
  for (const a of document.querySelectorAll("[data-nav]")) {
    if (a.dataset.nav === (route === "tentor" ? "tentor" : "home")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  renderSync();
  document.title = route === "p" && state.profiles.find((x) => x.id === id && !state.locked)?.name
    ? `${state.profiles.find((x) => x.id === id).name} · Full HP` : "Full HP";
  if (focus) app.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

async function start() {
  const get = async (url) => {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(`Kunde inte hämta ${url} (${r.status}).`);
    return r.json();
  };
  const index = await get("data/programs.json");
  for (const p of await Promise.all(index.map((x) => get(`data/${x.id}.json`)))) programs.set(p.id, p);
  document.getElementById("fetched").textContent = `Hämtat ${[...programs.values()][0].fetched}.`;

  state.file = await S.fetchPublished();
  if (state.file) {
    state.locked = true;
    const saved = S.savedPassword();
    if (saved) await unlock(saved);
  } else {
    const draft = S.loadDraft();
    if (draft) Object.assign(state, { profiles: draft.profiles, base: draft.base, dirty: draft.dirty });
    else Object.assign(state, { profiles: [M.emptyProfile("spink67", index[0].id)], dirty: true });
  }
  // Mätarna fylls bara när man byter vy, inte vid varje kryss.
  const enter = () => {
    render();
    app.classList.add("enter");
    setTimeout(() => app.classList.remove("enter"), 900);
  };
  addEventListener("hashchange", () => { enter(); scrollTo(0, 0); });
  enter();
}

start().catch((e) => app.replaceChildren(h("h1", {}, "Sidan kunde inte laddas"), h("p", {}, e.message)));
