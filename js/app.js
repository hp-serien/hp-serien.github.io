import * as M from "./model.js";
import * as S from "./store.js";
import { refreshIfOld } from "./fresh.js";
import { facts } from "./facts.js";
import * as L from "./ladok.js";

const app = document.getElementById("app");
const dialog = document.getElementById("dialog");
const programs = new Map();
const open = new Set(); // utfällda kurser
const state = { profiles: [], base: null, dirty: false, locked: false, stale: false, file: null, password: "", token: S.savedToken() };

// Utan nyckel går sidan bara att läsa. Det verkliga skyddet är att GitHub kräver nyckeln för att publicera.
const canEdit = () => !!state.token;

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
const fmt = (n) => n.toLocaleString("en-GB", { maximumFractionDigits: 1 });
const pct = (p) => `${Math.round(p * 100)}%`;
const programOf = (p) => programs.get(p.program);

function changed() {
  if (!canEdit()) return;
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
  toast.replaceChildren(h("div", { class: "pop" },
    h("b", {}, `${diff > 0 ? "+" : "−"}${fmt(Math.abs(diff))} hp`),
    h("span", {}, p.done[c.code] && !wasDone ? `${c.name} complete` : c.name)));
}

// ---------- Delar ----------

function formBadge(f) {
  return h("span", { class: `badge form-${f.key}`, title: f.text }, h("span", { "aria-hidden": "true" }, f.icon), ` ${f.label}`);
}

/** Mätare med en ruta per läsår. Den ljusa delen är det som saknas fram till planen. */
function progressBar(pr, big = false) {
  const label = `${pr.earned ? `${fmt(pr.earned)} of ${pr.total} hp` : "No results yet"}, plan ${fmt(pr.expected)} hp`;
  const share = (hp) => Math.min(100, (hp / pr.total) * 100);
  const at = share(pr.expected);
  const mark = h("span", { class: "plan-mark" });
  mark.style.left = `${at}%`;
  const bar = h("span", { class: "bar", role: "img", "aria-label": label, title: label },
    pr.earned > 0 && h("span", { class: "gap", width: `${at}%` }), // utan resultat vet vi inte om något saknas
    h("span", { class: "fill", width: `${share(pr.earned)}%` }), mark);
  if (!big) return bar;
  const plan = h("span", { class: "plan-label" }, `Plan ${fmt(pr.expected)} hp`);
  plan.style.left = `${at}%`;
  plan.style.transform = `translateX(-${at}%)`;
  return h("div", { class: "meter" }, h("div", { class: "plan-row", "aria-hidden": "true" }, plan), bar,
    h("div", { class: "years", "aria-hidden": "true" }, [1, 2, 3, 4, 5].map((y) =>
      h("span", {}, `Year ${y}`, h("small", {}, `${fmt((pr.total / 5) * y)} hp`)))));
}

function diffText(pr) {
  if (!pr.earned) return "No results yet"; // som i listan: noll hp betyder nästan alltid att intygen inte är inlästa
  if (Math.abs(pr.diff) < 0.5) return "On plan";
  return pr.diff > 0 ? `${fmt(pr.diff)} hp ahead of plan` : `${fmt(-pr.diff)} hp behind plan`;
}

/** Kryssruta i redigeringsläget, annars bara en markering. */
function tick(props, partial = false) {
  if (canEdit()) return h("input", { type: "checkbox", indeterminate: partial, ...props });
  const [cls, sign, text] = props.checked ? ["on", "✓", "done"] : partial ? ["part", "–", "partly done"] : ["", "", "not done"];
  return h("span", { class: `tick ${cls}`, role: "img", "aria-label": text }, sign);
}

const RESULTS = { pass: "Passed", fail: "Failed", skip: "Skipped" };
const ORDER = ["U", "3", "G", "4", "5", "VG"];

function distribution(sitting) {
  const n = M.gradeCount(sitting);
  const parts = ORDER.filter((g) => sitting.grades[g]);
  const label = parts.map((g) => `${g}: ${sitting.grades[g]}`).join(", ");
  return h("div", { class: "dist", role: "img", "aria-label": label, title: label },
    parts.map((g) => h("span", { class: `g g-${g}`, width: `${(sitting.grades[g] / n) * 100}%` })));
}

const legend = () => h("p", { class: "legend" },
  [["U", "U"], ["3", "3 or G"], ["4", "4"], ["5", "5"]].map(([g, t]) => h("span", {}, h("i", { class: `g g-${g}` }), t)));

function dots(list) {
  return h("span", { class: "dots" }, list.slice(-8).map((a) => {
    const text = `${a.course.name} ${a.date}: ${RESULTS[a.result]}${a.grade ? ` with ${a.grade}` : ""}`;
    return h("i", { class: `dot dot-${a.result}`, title: text, role: "img", "aria-label": text },
      { pass: "✓", fail: "✕", skip: "–" }[a.result]);
  }));
}

// ---------- Vyer ----------

/** Talet räknas upp från noll när sidan visas, se countUp(). */
const counter = (n) => h("span", { "data-count": String(n) }, fmt(n));

/** Initialerna i rundeln: "Anna Berg" blir AB, "Albin" blir A. */
function initials(name) {
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0][0]).toUpperCase();
}

/** De tre första på pallen. Ordningen i koden är 1, 2, 3; CSS ställer ettan i mitten. */
function podium(top) {
  return h("ol", { class: `podium n${top.length}`, "aria-label": "Podium" }, top.map(({ p, pr, o }, i) =>
    h("li", { class: `place place-${i + 1}` },
      h("a", { href: `#/p/${p.id}`, "aria-label": `${["First", "Second", "Third"][i]}: ${p.name}, ${fmt(pr.earned)} of ${fmt(pr.expected)} hp by plan, ${o ? `${pct(o.p)} chance to graduate in 5 years` : "no odds yet"}` },
        h("span", { class: "who-top", "aria-hidden": "true" },
          h("span", { class: "medal" }, String(i + 1)),
          h("strong", {}, p.name),
          h("span", { class: "pts" }, counter(pr.earned), h("small", {}, " hp")), // planen är samma för alla och står under rubriken
          // Chansen att ta examen på fem år, programmets planerade tid. På smala skärmar räcker "on time", annars bryts raden i tre.
          h("small", {}, o ? [pct(o.p), h("span", { class: "odds-long" }, " chance to graduate in 5 years"), h("span", { class: "odds-short" }, " to graduate on time")] : "No odds yet")),
        h("span", { class: "step", "aria-hidden": "true" })))));
}

// ---------- Flikar på startsidan ----------

const TABS = [
  { key: "global", label: "Ranking" },
  { key: "predict", label: "Predictions" },
  { key: "facts", label: "Fun facts" },
];
let tab = "global";
let slide = null; // "left" eller "right": åt vilket håll innehållet glider in när man byter flik
let fromIndicator = null; // markeringens läge före bytet, så att den kan glida till den nya fliken

function setTab(key) {
  if (key === tab) return;
  const order = TABS.map((t) => t.key);
  slide = order.indexOf(key) > order.indexOf(tab) ? "right" : "left";
  const old = app.querySelector(".tab-indicator");
  fromIndicator = old && { x: old.offsetLeft + parseFloat(old.style.getPropertyValue("--x")), w: old.offsetWidth };
  tab = key;
  render();
}

function tabs() {
  return h("div", { class: "tabs", role: "group", "aria-label": "View", "data-tab": tab },
    h("span", { class: "tab-indicator", "aria-hidden": "true" }),
    TABS.map((t) => t.soon
      ? h("button", { type: "button", disabled: true, title: "Coming soon" }, t.label)
      : h("button", {
        type: "button", "aria-pressed": String(t.key === tab), "data-focus": `tab-${t.key}`, onclick: () => setTab(t.key),
      }, t.label)));
}

/**
 * Lägger markeringen under vald flik. Efter ett flikbyte glider den dit från den gamla fliken. Den får sin nya bredd
 * direkt och ritas sedan från det gamla läget med transform (FLIP), så att webbläsaren inte räknar om layouten i varje bildruta.
 */
function placeIndicator() {
  const group = app.querySelector(".tabs");
  const mark = group?.querySelector(".tab-indicator");
  const button = group?.querySelector('[aria-pressed="true"]');
  if (!mark || !button) return;
  const from = fromIndicator;
  fromIndicator = null;
  const x = button.offsetLeft, w = button.offsetWidth;
  mark.style.setProperty("--x", `${x}px`);
  mark.style.setProperty("--w", `${w}px`);
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  mark.animate([
    { transform: `translateX(${from.x}px) scaleX(${from.w / w})` },
    { transform: `translateX(${x}px)` },
  ], { duration: 300, easing: "cubic-bezier(.22, 1, .36, 1)" });
}
addEventListener("resize", () => { placeIndicator(); placeNavMark(true); fitNames(); paintSky(); });
// Måtten beror på typsnittet, så de räknas om när det har laddats. fonts.ready räcker inte: den är klar direkt om
// ingen text har bett om typsnittet än, och då mäts namnen på pallen med reservtypsnittet. load() hämtar det på en gång.
document.fonts.load('600 1rem "Chakra Petch"').catch(() => {}) // utan typsnittet gäller måtten för reservtypsnittet
  .then(() => { placeIndicator(); placeNavMark(true); fitNames(); paintSky(); });

/**
 * Strecket under den aktiva länken i sidhuvudet. Vid sidbyte sträcker det sig över till den nya länken: framkanten
 * hinner först och bakkanten följer efter, så att strecket ser ut att dra sig över. Det ritas med translate och
 * scaleX på ett element som är 1 px brett, så att grafikkortet kan sköta rörelsen.
 */
let navMark = null; // där strecket står nu: { x, w } i pixlar inom nav
function placeNavMark(still = false) {
  const nav = document.querySelector("nav");
  const mark = nav?.querySelector(".nav-mark");
  const link = nav?.querySelector("[aria-current]");
  if (!mark || !link) return;
  const W = 16;
  const to = { x: link.offsetLeft + (link.offsetWidth - W) / 2, w: W };
  const at = ({ x, w }) => `translateX(${x}px) scaleX(${w})`;
  const from = navMark;
  navMark = to;
  mark.getAnimations().forEach((a) => a.cancel());
  mark.style.setProperty("transform", at(to));
  if (still || !from || from.x === to.x || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Mitt i rörelsen täcker strecket hela vägen mellan den gamla och den nya platsen.
  const left = Math.min(from.x, to.x), right = Math.max(from.x + from.w, to.x + to.w);
  mark.animate([
    { transform: at(from) },
    { transform: at({ x: left, w: right - left }), offset: 0.45 },
    { transform: at(to) },
  ], { duration: 600, easing: "cubic-bezier(.65, 0, .35, 1)" });
}


/** Slumptal som blir samma varje gång (mulberry32), så att himlen inte hoppar runt mellan besök. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stjärnhimmel bakom hela sidan: små stjärnor, några ljusa med halo, ett stjärnfall då och då
 * och några svaga dis. Bara utanför listans kanter, så att mittkolumnen är helt ren.
 * Ritas om efter varje rendering, eftersom sidans höjd och terminsnamnets plats ändras.
 */
function paintSky() {
  // Den gamla himlen tas bort innan höjden mäts. Annars ärver en kort sida höjden från en lång sida man just
  // lämnat, och botten blir för djup.
  document.getElementById("art")?.remove();
  document.getElementById("rays")?.remove();
  const main = app.getBoundingClientRect();
  // body.offsetHeight räknar bara det vanliga innehållet. scrollHeight skulle även räkna med himlen och
  // element mitt i en animation, och då kan sidan ärva en djup botten från fliken man just lämnat.
  const W = document.documentElement.clientWidth;
  const H = Math.max(document.body.offsetHeight, document.documentElement.clientHeight);
  const ns = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  // Mittkolumnen: innehållets kanter (samma som listans), plus lite luft. Där ritas ingenting.
  const col = { l: main.left + 20 - 24, r: main.right - 20 + 24 };
  const inFree = (x) => x > col.l && x < col.r;
  // Hörnen med loggan och temaknappen hålls också fria, så att ingen stjärna ser ut som en del av dem.
  const inCorner = (x, y) => y < 80 && (x < 80 || x > W - 80);

  const rnd = seeded(2024);
  const stars = [];
  const want = Math.round((W * H) / 15000);
  for (let tries = 0; stars.length < want && tries < want * 20; tries++) {
    const x = rnd() * W, y = rnd() * H;
    const off = Math.abs(x - W / 2) / (W / 2);
    if (!inFree(x) && !inCorner(x, y) && rnd() < 0.15 + off) stars.push({ x, y, r: 0.5 + rnd() ** 2 * 1.6 });
  }

  const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
  const halo = el("radialGradient", { id: "halo" });
  halo.append(el("stop", { offset: "0", class: "halo-in" }), el("stop", { offset: "1", class: "halo-out" }));
  const defs = el("defs");
  defs.append(halo);
  svg.append(defs);

  // Stjärnorna blinkar i tre grupper med var sin takt, inte en och en: varje animation blir ett eget lager på
  // grafikkortet, och med ett hundratal lager blev scrollen seg i mörkt läge.
  const groups = [[6, -2], [8.5, -7], [11, -4]].map(([t, d]) => {
    const g = el("g", { class: "twinkle" });
    g.style.setProperty("--t", `${t}s`);
    g.style.setProperty("--d", `${d}s`);
    return g;
  });
  stars.forEach((s, i) => {
    const group = groups[i % groups.length];
    const bright = s.r > 1.5;
    if (bright) group.append(el("circle", { cx: s.x, cy: s.y, r: s.r * 7, fill: "url(#halo)" }));
    const kind = bright ? "star bright" : rnd() < 0.1 ? "star blue" : "star";
    const twinkles = kind === "star blue" || (!bright && rnd() < 0.35);
    (twinkles ? group : svg).append(el("circle", { cx: s.x, cy: s.y, r: s.r, class: kind }));
  });
  svg.append(...groups);

  // Norrskensfläckar: några små, utdragna ljusblå sken ute vid kanterna som andas långsamt, var och en i sin takt.
  const glows = [];
  // Varannan till vänster och varannan till höger, så att båda sidor alltid får lika många.
  const count = 2 * Math.max(1, Math.round(H / 1400));
  for (let tries = 0; glows.length < count && tries < 400; tries++) {
    const left = glows.length % 2 === 0;
    const x = W * (left ? 0.04 + rnd() * 0.16 : 0.8 + rnd() * 0.16), y = 120 + rnd() * (H - 240);
    if (inFree(x, y) || glows.some((g) => Math.hypot(g.x - x, g.y - y) < 500)) continue;
    glows.push({ x, y });
  }
  const spots = glows.map(({ x, y }) => {
    const g = h("i", { class: "glow" });
    for (const [k, v] of [["--x", `${x}px`], ["--y", `${y}px`], ["--s", `${440 + rnd() * 240}px`],
      ["--r", `${-40 + rnd() * 80}deg`], ["--t", `${14 + rnd() * 16}s`], ["--d", `${-rnd() * 30}s`]]) g.style.setProperty(k, v);
    return g;
  });
  // Solstrålar för ljust läge: de utgår från mitten av horisonten under pallen, där solen står.
  // De ligger utanför himlens mask, så att de fläktar ut bakom hela pallen och inte bara i marginalerna.
  // Bara på startsidan: de andra sidorna har ingen sol som strålarna kan komma från.
  const rays = app.querySelector(".home-head") && h("div", { id: "rays", "aria-hidden": "true" });
  const arena = app.querySelector(".arena")?.getBoundingClientRect();
  rays?.style.setProperty("--cx", `${W / 2}px`);
  rays?.style.setProperty("--cy", `${arena ? arena.bottom + scrollY : 600}px`);
  const sky = h("div", { id: "art", "aria-hidden": "true" }, spots, h("i", { class: "shoot" }), svg);
  sky.style.setProperty("--l", `${col.l}px`);
  sky.style.setProperty("--r", `${col.r}px`);
  sky.style.setProperty("width", `${W}px`);
  sky.style.setProperty("height", `${H}px`);
  rays?.style.setProperty("height", `${H}px`);
  document.body.prepend(...[rays, sky].filter(Boolean));
  placePlanet(H);
}

/**
 * Himlen står still medan sidan öppnas och scrollas, och börjar röra sig först efter två lugna sekunder (klassen
 * sky-awake, se CSS). Annars ritar grafikkortet himlen samtidigt som öppningen och planeten, och då hackar den första
 * scrollen efter en omladdning. Rörelsen är så långsam att pausen inte syns.
 */
let skyTimer;
function restSky() {
  document.documentElement.classList.remove("sky-awake");
  clearTimeout(skyTimer);
  skyTimer = setTimeout(() => document.documentElement.classList.add("sky-awake"), 2000);
}
addEventListener("scroll", restSky, { passive: true });

/**
 * Planeten under pallen täcker listan när sidan öppnas. När man börjar scrolla rullar täcket undan och listan lyfts
 * fram (klassen sunk, övergångarna står i CSS), medan golvet ligger kvar under pallen. Här placeras täcket på
 * horisonten. Om sidan knappt går att scrolla, så att täckets nederkant skulle synas, används inget täcke.
 */
function placePlanet(pageHeight) {
  const stage = app.querySelector(".stage");
  const globe = stage?.querySelector(".globe");
  if (!globe) return;
  const V = document.documentElement.clientHeight;
  // Radien väljs så att horisonten ligger högst 30 px under pallens ytterhörn (pilhöjden är ungefär x² / 2R),
  // men planeten är alltid bredare än skärmen.
  const half = stage.querySelector(".podium").offsetWidth / 2;
  stage.style.setProperty("--R", `${Math.round(Math.max(half * half / 60, document.documentElement.clientWidth * 0.9))}px`);
  // Horisonten, räknat från scenens överkant: där pallen slutar.
  stage.style.setProperty("--horizon", `${stage.querySelector(".arena").getBoundingClientRect().bottom - stage.getBoundingClientRect().top}px`);
  // Hur långt man kan scrolla innan listans slut kommer upp på skärmen.
  const room = Math.min(stage.getBoundingClientRect().bottom + scrollY - V, pageHeight - V);
  stage.classList.toggle("still", room < 24);
  stage.classList.toggle("sunk", scrollY > 4);
}
// Klassen byts bara när läget faktiskt ändras, så att scrollen inte räknar om stilen i onödan.
// Scrollar man snabbt är man framme vid listan innan den hunnit tona in, och ser en tom yta. Därför följer övergångarnas
// takt scrollhastigheten: lugn scroll ger MIN_PACE, och ju snabbare man scrollar desto fortare går de (högst
// MAX_PACE). Takten 1 är tiderna i CSS. Takten ändras mitt i övergången, så att inget hoppar, och sänks aldrig: scrollen stannar ju när man är framme.
const SPEED_WINDOW = 100; // ms som hastigheten mäts över, så att ett ensamt hack från mushjulet inte räknas som snabbt
const CALM_SPEED = 1; // px per ms: upp till hit går övergångarna i MIN_PACE
const FULL_SPEED = 5; // px per ms: härifrån går de i MAX_PACE
const MIN_PACE = 0.65;
const MAX_PACE = 1.8;
let trail = []; // [tid, scrollläge] under det senaste fönstret
let pace = 0;
addEventListener("scroll", () => {
  const stage = app.querySelector(".stage");
  if (!stage) return;
  const now = performance.now();
  const sunk = scrollY > 4;
  if (sunk !== stage.classList.contains("sunk")) {
    stage.classList.toggle("sunk", sunk);
    trail = [[now, sunk ? 0 : scrollY]];
    pace = 0; // så att första scrollhändelsen alltid sätter takten
  }
  if (!sunk) return;
  trail = trail.filter(([t]) => now - t <= SPEED_WINDOW);
  trail.push([now, scrollY]);
  const speed = (scrollY - trail[0][1]) / SPEED_WINDOW; // px per ms
  const t = Math.min(1, Math.max(0, (speed - CALM_SPEED) / (FULL_SPEED - CALM_SPEED)));
  const wanted = MIN_PACE + (MAX_PACE - MIN_PACE) * t;
  if (wanted <= pace) return;
  pace = wanted;
  for (const el of stage.querySelectorAll(":scope > .below, .cover, .horizon-cue")) {
    for (const a of el.getAnimations()) if (a instanceof CSSTransition) a.updatePlaybackRate(pace); // inte öppningsanimationen
  }
}, { passive: true });

/**
 * Namnen på pallen ska helst stå på en rad. Ett namn som är lite för långt krymper tills det får plats,
 * högst till 80 %. Är det längre än så bryts det mellan orden, och då krymper det bara om ett enskilt ord inte får plats.
 * Ett ord bryts aldrig mitt i. Tvåan och trean får samma storlek, så att pallen ser jämn ut.
 */
function fitNames() {
  const names = [...document.querySelectorAll(".who-top strong")];
  const wanted = names.map((el) => {
    el.style.removeProperty("font-size");
    el.style.setProperty("white-space", "nowrap");
    const size = parseFloat(getComputedStyle(el).fontSize);
    const line = el.scrollWidth / el.clientWidth;
    if (line <= 1) return size;
    if (line <= 1.25) return size / line;
    el.style.removeProperty("white-space");
    return size / Math.max(1, el.scrollWidth / el.clientWidth);
  });
  const sides = names.map((el, i) => (el.closest(".place-1") ? null : wanted[i])).filter((x) => x !== null);
  const side = Math.min(...sides);
  names.forEach((el, i) => {
    const size = el.closest(".place-1") ? wanted[i] : side;
    el.style.setProperty("font-size", `${size}px`);
    el.style.setProperty("white-space", "nowrap");
    if (el.scrollWidth > el.clientWidth) el.style.removeProperty("white-space");
  });
}

const ARROWS = { up: "↗", down: "↘", flat: "→" };

/** Ett kort med en stor siffra, för prognosernas höjdpunkter och för fun facts. */
function factCard({ big, title, text, who }, i) {
  const li = h("li", { class: "fact" },
    h("span", { class: "fact-big" }, big),
    h("strong", {}, title),
    h("p", {}, text),
    who && h("a", { href: `#/p/${who.id}` }, `See ${who.name}`));
  li.style.setProperty("--i", i);
  return li;
}

/** Prognos för terminens slut och för examen, utifrån takten de senaste terminerna och formen. */
function predictions(rows, program) {
  const now = M.currentTerm(program.startYear);
  const list = rows.map((r, i) => ({ ...r, now: i + 1, x: M.predict(programOf(r.p), r.p) }))
    .sort((a, b) => b.x.endOfTerm - a.x.endOfTerm || a.now - b.now);
  list.forEach((r, i) => { r.next = i + 1; });

  const first = list.filter((r) => r.x.finishName).sort((a, b) => a.x.finish - b.x.finish || b.x.pace - a.x.pace)[0];
  const climb = [...list].sort((a, b) => (b.now - b.next) - (a.now - a.next))[0];
  const last = [...list].sort((a, b) => (b.x.finish ?? 99) - (a.x.finish ?? 99))[0];
  const hot = [...list].sort((a, b) => b.x.recent - a.x.recent)[0];
  const highlights = [
    first && { big: first.x.finishName, title: "First to graduate", who: first.p,
      text: `${first.p.name} graduates first at the current pace, ${first.x.late ? `${first.x.late} ${first.x.late === 1 ? "term" : "terms"} behind plan` : "on schedule"}.` },
    climb && climb.now > climb.next
      ? { big: `▲ ${climb.now - climb.next}`, title: "Biggest climber", who: climb.p,
        text: `${climb.p.name} goes from place ${climb.now} to place ${climb.next} by the end of the term.` }
      : last && { big: last.x.finishName ?? "Far off", title: "Furthest to go", who: last.p,
        text: last.x.finishName
          ? `${last.p.name} graduates ${last.x.late ? `${last.x.late} ${last.x.late === 1 ? "term" : "terms"} behind plan` : "on time"} at the current pace. Nobody changes places this term.`
          : `At the current pace, ${last.p.name} is a long way from graduating. Nobody changes places this term.` },
    hot && { big: `${fmt(Math.round(hot.x.recent))} hp`, title: "Fastest pace", who: hot.p,
      text: `${hot.p.name} has earned ${fmt(Math.round(hot.x.recent))} hp per term over the last two terms.` },
  ].filter(Boolean);

  return [
    h("ul", { class: "facts three", "aria-label": "Highlights" }, highlights.map(factCard)),
    h("section", { class: "board predict", "aria-label": "Forecast" },
      h("div", { class: "board-head", "aria-hidden": "true" }, h("span", {}, "#"), h("span", {}, "Name"),
        h("span", {}, `After ${M.termName(program.startYear, now)}`)),
      h("ol", { class: "people" }, list.map(({ p, x, now: was, next }, i) => {
        const move = was - next;
        const li = h("li", {}, h("a", { href: `#/p/${p.id}` },
          h("span", { class: "rank" }, String(next),
            move !== 0 && h("small", { class: `move ${move > 0 ? "up" : "down"}`, title: `Place ${was} now` },
              move > 0 ? `▲${move}` : `▼${-move}`)),
          h("span", { class: "who" },
            h("span", { class: "avatar", "aria-hidden": "true" }, initials(p.name)),
            h("span", { class: "who-text" }, h("strong", {}, p.name),
              h("small", {}, `${ARROWS[x.trend]} forecast ${fmt(Math.round(x.pace))}\u00a0hp/term`, // pilen gäller bara takten, så formen står utan sin egen pil
                x.form.key === "none" ? "" : ` · ${x.form.label}`))),
          h("span", { class: "hp" },
            h("b", {}, "≈ ", counter(Math.round(x.endOfTerm))), h("small", {}, " hp"),
            h("small", { class: `finish${x.late ? " late" : ""}` },
              !x.finish ? "Graduation unknown" : x.finishName ? `Graduates ${x.finishName}` : "Graduation far off"))));
        li.style.setProperty("--i", i);
        return li;
      }))),
    h("p", { class: "fine" }, "The pace mixes the last two terms with the whole time so far, and form pulls it up or down. It is a toy model, not a real forecast."),
  ];
}

function funFacts(rows, program) {
  const list = facts(program, rows.map((r) => r.p));
  return [
    h("ul", { class: "facts", "aria-label": "Fun facts" }, list.map(factCard)),
    h("p", { class: "fine" }, "Based on the exams the group has filled in and on the statistics for everyone who sat them. More facts show up when there is more to count."),
  ];
}

/** Gruppens senaste n tentaresultat, nyast först. */
function latest(rows, n) {
  return rows.flatMap(({ p }) => M.written(M.attempts(programOf(p), p)).map((a) => ({ p, a })))
    .sort((x, y) => y.a.date.localeCompare(x.a.date)).slice(0, n);
}

/** Ett tentaresultat i flödet: datum, hp eller U, vem och vilken kurs, och en kommentar om tentan var ovanlig. */
function feedItem({ p, a }) {
  const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const pass = a.result === "pass";
  const hp = a.course.modules.find((m) => m.code === a.mod)?.hp;
  const note = a.rate == null ? null
    : pass && a.rate < 0.4 ? `Only ${Math.round(a.rate * 100)}% passed it`
    : !pass && a.rate > 0.75 ? `${Math.round(a.rate * 100)}% of everyone passed it` : null;
  return h("li", {},
    h("span", { class: "feed-date" }, day(a.date)),
    h("span", { class: "feed-text" }, h("b", {}, p.name.split(" ")[0]), pass ? " passed " : " failed ", a.course.name,
      note && h("span", { class: "feed-note" }, note)),
    h("span", { class: pass ? "feed-pass" : "feed-fail" }, pass ? (hp ? `+${fmt(hp)} hp` : "Passed") : "U"));
}

function standings(rows, program) {
  return [
    h("div", { class: "stage" },
      h("div", { class: "arena" },
        // Planetens horisont: atmosfären bakom pallen och planetens golv framför stegens fötter,
        // så att pallen står precis bortom horisonten.
        h("div", { class: "haze", "aria-hidden": "true" }),
        podium(rows.slice(0, 3)),
        h("div", { class: "globe", "aria-hidden": "true" })),
      // Täcket: en hel planet över listan tills man scrollar, se placePlanet(). På det står resten av gruppen
      // som en låg pall på marken, så att alla syns på första skärmen. Det är bara en bild av listan: länkarna
      // finns i tabellen under, och skärmläsare läser den i stället.
      h("div", { class: "globe cover", "aria-hidden": "true" },
        h("div", { class: "horizon-cue" },
          rows.length > 3 && h("ol", { class: "ground", start: "4" }, rows.slice(3, 6).map(({ p, pr }, i) =>
            h("li", {}, h("span", { class: "rank-chip" }, String(i + 4)),
              h("span", {}, h("strong", {}, p.name), h("small", {}, pr.earned ? `${fmt(pr.earned)} hp` : "No results yet"))))),
          h("span", { class: "more" }, "Overview"))),
      h("div", { class: "below" }, overview(rows, program))),
  ];
}

/**
 * Under planeten: en översikt av hela sidan. Listan står smal till vänster. Till höger står en fun fact och ett
 * smakprov från prognoserna bredvid varandra, och under dem gruppens senaste tentaresultat, med länkar till resten.
 */
function overview(rows, program) {
  const card = (cls, head, link, ...body) => h("section", { class: `ov-card ${cls}`, "aria-label": head },
    h("div", { class: "ov-head" }, h("h2", {}, head), link), ...body);
  const go = (key, text) => h("button", { type: "button", class: "ov-link", onclick: () => { scrollTo({ top: 0, behavior: "smooth" }); setTab(key); } }, text);

  const events = latest(rows, 4);
  const fun = facts(program, rows.map((r) => r.p))[0];
  const list = rows.map((r) => ({ ...r, x: M.predict(programOf(r.p), r.p) }));
  const first = list.filter((r) => r.x.finishName).sort((a, b) => a.x.finish - b.x.finish || b.x.pace - a.x.pace)[0];

  return h("div", { class: "overview" },
    board(rows),
    h("div", { class: "ov-side" },
      fun && card("ov-fact", "Fun fact", go("facts", "All"),
        h("span", { class: "fact-big" }, fun.big), h("strong", {}, fun.title), fun.text && h("p", {}, fun.text)),
      first && card("ov-fact", "Forecast", go("predict", "All"),
        h("span", { class: "fact-big" }, first.x.finishName), h("strong", {}, "First to graduate"),
        h("p", {}, `${first.p.name} graduates first at the current pace.`)),
      events.length > 0 && card("ov-feed", "Latest results", h("a", { class: "ov-link", href: "#/tentor" }, "Exam stats"),
        h("ul", { class: "ov-list" }, events.map(feedItem)))));
}

function board(rows) {
  return h("section", { class: "board", "aria-label": "Full standings" },
      h("div", { class: "board-head", "aria-hidden": "true" }, h("span", {}, "#"), h("span", {}, "Name"),
        h("span", {}, `Out of ${fmt(rows[0].pr.expected)} hp`)),
      h("ol", { class: "people" }, rows.map(({ p, pr }, i) => {
        const li = h("li", {}, h("a", { href: `#/p/${p.id}` },
          h("span", { class: "rank" }, String(i + 1)),
          h("span", { class: "who" },
            h("span", { class: `avatar${i < 3 ? ` m${i + 1}` : ""}`, "aria-hidden": "true" }, initials(p.name)),
            h("strong", {}, p.name)),
          // Jämförs med hur mycket man borde ha enligt planen just nu, inte med examens 300 hp.
          // Noll hp betyder nästan alltid att intygen inte är inlästa än, inte att personen inte har klarat något.
          pr.earned ? h("span", { class: "hp", title: `${fmt(pr.expected)} hp by now according to plan` },
            h("b", {}, counter(pr.earned)), h("small", {}, " hp")) // planen står i tabellhuvudet
            : h("span", { class: "hp none" }, "No results yet")));
        li.style.setProperty("--i", i); // CSP:n tillåter inte style-attribut, men väl att sätta stilen från skriptet
        return li;
      })));
}

function viewHome() {
  if (state.locked) return viewLocked();
  const program = [...programs.values()][0];
  const now = M.currentTerm(program.startYear);
  const rows = state.profiles
    .map((p) => {
      const program = programOf(p);
      const list = M.attempts(program, p);
      return { p, pr: M.progress(program, p), f: M.form(list), o: M.odds(program, p) };
    })
    .sort((a, b) => b.pr.earned - a.pr.earned || a.p.name.localeCompare(b.p.name, "sv"));
  const panel = h("div", { class: `panel${slide ? ` from-${slide}` : ""}` },
    !rows.length ? h("p", { class: "empty" }, "No profiles yet.")
      : tab === "predict" ? predictions(rows, program) : tab === "facts" ? funFacts(rows, program) : standings(rows, program));
  slide = null;

  return [
    h("div", { class: "home-head" },
      h("h1", {}, "HP Leaderboard"),
      // Två halvor som var för sig håller ihop, så att raden bryts mellan dem på smala skärmar.
      h("p", { class: "muted term" },
        h("span", {}, `Term ${now} of 10, ${M.termName(program.startYear, now)}`,
          rows.length ? ` · ${rows.length} ${rows.length === 1 ? "person" : "people"}` : ""),
        h("span", { class: "term-sep" }, " · "),
        h("span", {}, rows.length ? `Plan ${fmt(rows[0].pr.expected)} hp · ` : "", "Ends in ", h("span", { class: "countdown" }, `${Math.max(0, Math.ceil((new Date(M.dueDate(program.startYear, now, 2)) - new Date(M.today())) / 864e5))} days`))),
      h("div", { class: "controls" }, tabs(),
        canEdit() && rows.length > 0 && h("button", { onclick: missedDialog }, "Fill in failed exams"),
        canEdit() && h("button", { onclick: () => importDialog() }, "Import certificate"),
        canEdit() && h("button", { class: "primary", onclick: newProfileDialog }, "New profile"))),
    !state.file && h("p", { class: "note" }, "Nothing is published yet."),
    panel,
  ];
}

/** Låssidan är det första en ny besökare ser: samma scen som startsidan, men pallen är tom tills man låst upp. */
function viewLocked() {
  const input = h("input", { type: "password", id: "pw", autocomplete: "current-password", required: true });
  const error = h("p", { class: "error", role: "alert" },
    state.badInvite ? "The sign-in link does not work. Ask for a new one or type the password." : "");
  const form = h("form", {
    class: "lock",
    onsubmit: async (e) => {
      e.preventDefault();
      error.textContent = "";
      if (await unlock(input.value)) { S.rememberPassword(input.value); render(); }
      else { error.textContent = "Wrong password. Try again."; input.select(); }
    },
  },
  h("label", { for: "pw" }, "Group password"),
  h("div", { class: "lock-row" }, input, h("button", { class: "primary" }, "Unlock")),
  error);
  return [
    h("div", { class: "home-head" },
      h("h1", {}, "HP Leaderboard"),
      h("p", { class: "muted lock-intro" }, "A group of friends at LiU racing to 300\u00a0hp. Unlock it to see who is in the lead."),
      form),
    h("div", { class: "stage locked", "aria-hidden": "true" },
      h("div", { class: "arena" },
        h("div", { class: "haze" }),
        h("ol", { class: "podium" }, [1, 2, 3].map((n) => h("li", { class: `place place-${n}` },
          h("span", { class: "who-top" }, h("span", { class: "medal" }, String(n))),
          h("span", { class: "step" })))),
        h("div", { class: "globe" }))),
  ];
}

function viewProfile(id) {
  if (state.locked) return viewLocked();
  const p = state.profiles.find((x) => x.id === id);
  if (!p) return [h("h1", {}, "Profile not found"), h("p", {}, h("a", { href: "#/" }, "Back to the leaderboard"))];
  const program = programOf(p);
  const pr = M.progress(program, p);
  const list = M.attempts(program, p);
  const f = M.form(list);
  const o = M.odds(program, p);
  const now = M.currentTerm(program.startYear);
  const passed = list.filter((a) => a.result === "pass").length;
  const written = M.written(list).length;
  const decimal = (x) => x.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return [
    h("div", { class: "head" },
      h("div", {}, h("p", { class: "crumb" }, h("a", { href: "#/" }, "← Leaderboard")), h("h1", {}, p.name),
        h("p", { class: "muted" }, `${program.name} · started ${program.startYear} · term ${now}`)),
      canEdit() && h("div", { class: "head-actions" },
        h("button", { onclick: () => importDialog(p) }, "Import certificate"),
        h("button", { onclick: () => editProfileDialog(p) }, "Edit"))),
    h("section", { class: "summary", "aria-label": "Summary" },
      h("div", {}, h("h2", {}, "Credits"),
        h("p", { class: "big" }, pr.earned ? fmt(pr.earned) : "–", h("small", {}, ` of ${pr.total} hp`)), progressBar(pr, true),
        h("p", {}, `${diffText(pr)}.`, pr.earned > 0 && ` ${fmt(Math.max(0, pr.total - pr.earned))} hp left to graduate.`,
          pr.extra ? ` Plus ${fmt(pr.extra)} optional hp.` : "")),
      h("div", {}, h("h2", {}, "Form"), h("p", { class: "big" }, formBadge(f)), dots(M.written(list)),
        h("p", {}, f.text, written ? ` Passed ${passed} of ${written} exams sat.` : "")),
      h("div", {}, h("h2", {}, "Graduating in 5 years"),
        h("p", { class: "big" }, o ? pct(o.p) : "–", o && h("small", {}, ` odds ${decimal(1 / o.p)}`)),
        h("p", {}, o ? "A playful estimate from pace, lagging courses and form." : "The odds show up once there are passed courses."))),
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
      h("h2", {}, `Term ${t} `, h("small", {}, M.termName(program.startYear, t), t === now ? " · now" : "")),
      h("span", { class: "muted" }, `${fmt(done)} of ${fmt(total)} hp`)),
    courses.length ? h("ul", { class: "courses" }, courses.map((c) => courseRow(program, p, c))) : null,
    electives && canEdit() && h("button", { class: "quiet", onclick: () => electiveDialog(program, p, t) }, "Add elective"));
}

function courseRow(program, p, c) {
  const id = `${p.id}-${c.code}`;
  const done = !!p.done[c.code];
  const earned = M.earnedHp(c, p);
  const mine = M.attempts(program, p).filter((a) => a.code === c.code);
  const canOpen = c.modules.length > 1 || c.exams.length > 0 || M.isElective(c);
  const isOpen = canOpen && open.has(id);
  const text = [c.name, h("small", {}, c.code, c.vof === "F" ? " · optional" : "")];
  return h("li", { class: done ? "done" : earned ? "partial" : "" },
    h("div", { class: "course" },
      tick({
        id: `c-${c.code}`, checked: done,
        "aria-label": `All of ${c.name} done`, title: "Whole course done", "data-focus": `done-${c.code}`,
        onchange: (e) => score(p, c, () => M.setCourse(c, p, e.target.checked)),
      }, !done && earned > 0),
      canOpen
        ? h("button", {
          class: "name", "aria-expanded": String(isOpen), "data-focus": `open-${c.code}`,
          onclick: () => { if (isOpen) open.delete(id); else open.add(id); render(); },
        }, text)
        : h("label", { class: "name", for: `c-${c.code}` }, text),
      dots(mine),
      courseBar(c, p),
      h("span", { class: "hp-cell" }, done || !earned ? `${fmt(c.hp)} hp` : `${fmt(earned)} of ${fmt(c.hp)} hp`)),
    isOpen && h("div", { class: "inside" },
      moduleList(p, c),
      c.exams.length > 0 && [h("div", { class: "exam-head" }, h("h3", {}, "Exams"), legend()),
        c.exams.map((m) => examModule(program, p, c, m, M.termFor(c, p)))],
      M.isElective(c) && canEdit() && removeElective(p, c)));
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
    const note = by ? ` · replaced by ${by.code}` : m.replaces ? ` · replaces ${m.replaces.join(" and ")}` : "";
    return h("li", {}, h("label", {},
      tick({
        checked: covered.has(m.code), disabled: !!by, "data-focus": `mod-${c.code}-${m.code}`,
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
}, "Remove the course from the profile");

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
  const dateInput = h("input", { type: "date", max: M.today(), "aria-label": "Date of another sitting" });
  return h("div", { class: "module" },
    h("h4", {}, m.name, " ", h("small", {}, m.code)),
    rows.length
      ? h("ul", {}, rows.map((s) => sittingRow(p, c, m, s)))
      : h("p", { class: "muted" }, "No sittings with results since the course started."),
    canEdit() && h("div", { class: "add-date" }, dateInput,
      h("button", {
        class: "quiet",
        onclick: () => {
          if (!dateInput.value || dateInput.value > M.today()) { dateInput.focus(); return; }
          if (M.attemptKey(c.code, m.code, dateInput.value) in p.attempts) return;
          score(p, c, () => M.setAttempt(c, p, m, dateInput.value, { result: "pass" }));
        },
      }, "Add another date")));
}

function sittingRow(p, c, m, s) {
  const key = M.attemptKey(c.code, m.code, s.date);
  const a = p.attempts[key];
  const n = M.gradeCount(s);
  const set = (value) => score(p, c, () => M.setAttempt(c, p, m, s.date, value));
  const graded = m.sittings.some((x) => x.grades["3"] || x.grades["4"] || x.grades["5"]);
  return h("li", { class: "sitting" },
    h("time", { datetime: s.date }, s.date),
    n ? h("div", { class: "stat" }, distribution(s), h("small", {}, `${pct(M.passRate(s))} of ${n} passed`))
      : h("div", { class: "stat" }, h("small", {}, "No statistics")),
    !canEdit() ? a && h("span", { class: `result r-${a.result}` }, RESULTS[a.result], a.grade ? ` with ${a.grade}` : "")
      : h("div", { class: "choice", role: "group", "aria-label": `Result ${s.date}` },
      ["skip", "fail", "pass"].map((r) => h("button", {
        class: `c-${r}`, "aria-pressed": String(a?.result === r), "data-focus": `${key}-${r}`,
        onclick: () => set(a?.result === r ? null : { result: r }),
      }, RESULTS[r])),
      a?.result === "pass" && graded && h("select", {
        "aria-label": "Grade", "data-focus": `${key}-grade`,
        onchange: (e) => set(e.target.value ? { result: "pass", grade: e.target.value } : { result: "pass" }),
      }, ["", "3", "4", "5"].map((g) => h("option", { value: g, selected: (a.grade ?? "") === g }, g || "Grade")))));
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
    results.replaceChildren(...(hits.length ? hits.map(statCourse) : [h("p", { class: "empty" }, "No course with exam statistics matches.")]));
  };
  draw();
  return [
    h("div", { class: "head" }, h("div", {}, h("h1", {}, "Exam stats"),
      h("p", { class: "muted" }, `Every sitting since ${program.startYear}. Search to include electives.`))),
    h("input", {
      type: "search", class: "search", placeholder: "Course code or name", "aria-label": "Search courses", value: search,
      oninput: (e) => { search = e.target.value; draw(); },
    }),
    legend(), results,
  ];
}

function statCourse(c) {
  const all = c.exams.flatMap((m) => m.sittings);
  const n = all.reduce((s, x) => s + M.gradeCount(x), 0);
  const failed = all.reduce((s, x) => s + (x.grades.U ?? 0), 0);
  const total = {}; // alla tillfällen ihop, så att kurserna går att jämföra utan att öppnas
  for (const s of all) for (const [g, k] of Object.entries(s.grades)) total[g] = (total[g] ?? 0) + k;
  return h("details", { class: "stat-course" },
    h("summary", {}, h("span", { class: "name" }, c.name, h("small", {}, `${c.code} · term ${M.firstTerm(c)}`)),
      distribution({ grades: total }),
      h("span", {}, h("b", {}, pct(1 - failed / n)), " pass")),
    c.exams.map((m) => h("div", { class: "module" }, h("h2", {}, m.name, " ", h("small", {}, m.code)),
      h("ul", {}, m.sittings.map((s) => h("li", { class: "sitting" }, h("time", {}, s.date),
        h("div", { class: "stat" }, distribution(s), h("small", {}, `${pct(M.passRate(s))} of ${M.gradeCount(s)} passed`))))))),
    h("p", {}, h("a", { href: `https://studieinfo.liu.se/kurs/${c.code}` }, "Syllabus on Studieinfo")));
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
  h("div", { class: "actions" }, extra, h("button", { type: "button", onclick: () => dialog.close() }, "Cancel"), submit)));
  dialog.showModal();
  dialog.scrollTop = 0; // fokus hamnar på första knappen, som i en lång dialog ligger längst ner
}

const field = (label, input, hint) => h("label", { class: "field" }, label, input, hint && h("small", {}, hint));

function newProfileDialog() {
  const name = h("input", { required: true, maxlength: "40", autocomplete: "off" });
  const program = h("select", {}, [...programs.values()].map((p) => h("option", { value: p.id }, `${p.name}, start ${p.startYear}`)));
  showDialog("New profile", [field("Name", name), field("Programme", program)], "Create", () => {
    if (!name.value.trim()) throw new Error("Type a name.");
    const p = M.emptyProfile(name.value.trim(), program.value);
    state.profiles.push(p);
    changed();
    location.hash = `#/p/${p.id}`;
  });
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Profilen som intygets namn hör till: hela namnet eller förnamnet. */
const profileFor = (name) => name && state.profiles.find((p) => sameName(p.name, name) || sameName(p.name, name.split(" ")[0]));

/** Läser in ett resultatintyg från Ladok. Texten klistras in, den sparas inte. */
function importDialog(current) {
  const text = h("textarea", { rows: "9", required: true, spellcheck: false, autocomplete: "off", placeholder: "Resultatintyg\nNamn Personnummer\n…" });
  const target = h("select", {}, h("option", { value: "" }, "New profile"),
    state.profiles.map((p) => h("option", { value: p.id, selected: p === current }, p.name)));
  const found = h("small", { class: "found", "aria-live": "polite" });
  text.addEventListener("input", () => {
    const parsed = L.parse(text.value);
    found.textContent = parsed.courses.length ? `Found ${parsed.courses.length} courses${parsed.name ? ` for ${parsed.name}` : ""}.` : "";
    const match = !current && profileFor(parsed.name);
    if (match) target.value = match.id;
  });
  showDialog("Import a Ladok certificate", [
    h("p", { class: "muted" }, "Open the transcript of records in Ladok, select all the text with Ctrl+A, then copy and paste it here. The transcript only shows passed results, so nothing already filled in is removed. Personal identity numbers are not stored."),
    field("Text from the certificate", text), found, field("Profile", target),
  ], "Import", () => {
    const parsed = L.parse(text.value);
    if (!parsed.courses.length) throw new Error("No courses found. Copy all the text from the certificate, from the name down to the summary.");
    let p = state.profiles.find((x) => x.id === target.value);
    if (!p) {
      p = M.emptyProfile(parsed.name || "New profile", [...programs.values()][0].id);
      state.profiles.push(p);
    }
    const report = L.apply(programOf(p), p, parsed);
    changed();
    location.hash = `#/p/${p.id}`;
    setTimeout(() => importReport(p, report)); // dialogen stängs först när den här funktionen är klar
  });
}

/** Markerar alla tentatillfällen före den klarade tentan som kuggade, för alla på en gång. Skippade ändrar man sedan för hand. */
function missedDialog() {
  const people = state.profiles.map((p) => ({ p, ...M.missedSittings(programOf(p), p) }));
  const count = people.reduce((s, x) => s + x.missed.length, 0);
  const names = (list) => {
    const byCourse = new Map();
    for (const x of list) byCourse.set(x.course.name, [...(byCourse.get(x.course.name) ?? []), x.date]);
    return h("ul", {}, [...byCourse].map(([name, dates]) => h("li", {}, `${name}: ${dates.join(", ")}`)));
  };
  const unknown = people.filter((x) => x.unknown.length);
  showDialog("Fill in failed exams", [
    h("p", { class: "muted" }, count
      ? "These sittings have no result, counted from the regular exam until it was passed or until today. They will be marked as failed. Change the ones that were skipped on each profile afterwards."
      : "Every sitting already has a result."),
    people.filter((x) => x.missed.length).map((x) => [h("h3", {}, `${x.p.name} (${x.missed.length})`), names(x.missed)]),
    unknown.length > 0 && [
      h("p", { class: "muted" }, "Left alone, since the exam is ticked as passed without a date:"),
      unknown.map((x) => [h("h3", {}, x.p.name), names(x.unknown)])],
  ], count ? `Mark ${count} as failed` : "Done", () => {
    if (!count) return;
    for (const { p, missed } of people) {
      for (const { course, exam, date } of missed) M.setAttempt(course, p, exam, date, { result: "fail" });
    }
    changed();
  });
}

function importReport(p, { courses, modules, exams, unknown }) {
  const none = !courses && !modules && !exams;
  showDialog("Certificate imported", [
    h("p", {}, none ? `Everything on the certificate was already in the profile for ${p.name}.`
      : `${p.name}: added ${courses} completed courses, ${modules} modules in ongoing courses and ${exams} passed exams.`),
    unknown.length > 0 && h("p", { class: "muted" }, `Not in the programme, so skipped: ${unknown.join(", ")}.`),
    h("p", { class: "muted" }, "Others see the changes once you publish."),
  ], "Done", () => {});
}

function editProfileDialog(p) {
  const program = programOf(p);
  const name = h("input", { required: true, maxlength: "40", value: p.name, autocomplete: "off" });
  const spec = h("select", {}, h("option", { value: "" }, "Not chosen"),
    Object.entries(program.specs).map(([k, v]) => h("option", { value: k, selected: p.spec === k }, v)));
  const now = M.currentTerm(program.startYear);
  const remove = h("button", {
    type: "button", class: "danger",
    onclick: () => {
      if (!confirm(`Remove ${p.name} and all results?`)) return;
      state.profiles = state.profiles.filter((x) => x !== p);
      dialog.close();
      location.hash = "#/";
      changed();
    },
  }, "Remove");
  const fill = h("button", {
    type: "button",
    onclick: () => {
      for (const c of program.courses) if (c.vof === "O" && M.firstTerm(c) < now) M.setCourse(c, p, true);
      dialog.close();
      changed();
    },
  }, `Tick everything up to term ${now - 1}`);
  showDialog("Edit profile", [field("Name", name),
    field("Specialisation", spec, "Used to filter electives."), now > 1 && fill], "Save", () => {
    if (!name.value.trim()) throw new Error("Type a name.");
    p.name = name.value.trim();
    p.spec = spec.value;
    changed();
  }, remove);
}

function electiveDialog(program, p, t) {
  const q = h("input", { type: "search", placeholder: "Course code or name", "aria-label": "Search electives" });
  const only = h("input", { type: "checkbox", checked: !!p.spec });
  const select = h("select", { size: "9", required: true, "aria-label": "Electives" });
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
  showDialog(`Elective, term ${t}`, [q,
    p.spec && h("label", { class: "check" }, only, `Only ${program.specs[p.spec]}`), select], "Add", () => {
    if (!select.value) throw new Error("Pick a course from the list.");
    p.electives[select.value] = t;
    changed();
  });
}

// ---------- Inloggningslänk ----------

const SITE = "https://hp-serien.github.io/";

/** Lösenordet ligger efter #, en del av adressen som webbläsaren aldrig skickar till servern. */
function inviteLink(password) {
  const bytes = String.fromCharCode(...new TextEncoder().encode(password));
  return `${SITE}#/in/${btoa(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}`;
}

/** Läser lösenordet ur en inloggningslänk och tar bort det ur adressfältet. */
function takeInvite() {
  if (!location.hash.startsWith("#/in/")) return null;
  const code = location.hash.slice(5);
  history.replaceState(null, "", "#/");
  try {
    const bytes = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
    return new TextDecoder().decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
  } catch {
    return "";
  }
}

async function useInvite(password) {
  if (password === null || !state.locked) return;
  if (await unlock(password)) S.rememberPassword(password);
  else state.badInvite = true;
}

function inviteDialog() {
  const link = h("input", { type: "text", readonly: true, value: inviteLink(state.password), onfocus: (e) => e.target.select() });
  showDialog("Sign-in link", [
    h("p", {}, "Anyone who opens the link gets in without typing the password. Share it only with the group."),
    field("Link", link),
  ], "Copy link", async () => {
    try {
      await navigator.clipboard.writeText(link.value);
    } catch {
      link.focus();
      throw new Error("The browser did not allow copying. The link is selected, so press Ctrl+C.");
    }
    toast.replaceChildren(h("div", { class: "pop" }, "Link copied"));
  });
}

function editModeDialog() {
  const token = h("input", { type: "password", required: true, autocomplete: "off" });
  const keep = h("input", { type: "checkbox", checked: true });
  showDialog("Edit the site", [
    h("p", {}, "Only someone with a GitHub token with write access can change the profiles."),
    field("GitHub token", token),
    h("label", { class: "check" }, keep, "Remember the token in this browser"),
  ], "Unlock", async () => {
    const value = token.value.trim();
    await S.checkToken(value);
    S.rememberToken(value, keep.checked);
    state.token = value;
    if (state.file && !state.locked) await unlock(state.password); // tar med ett sparat utkast
    render();
  });
}

function stopEditing() {
  const question = state.dirty
    ? "You have unpublished changes. They stay in this browser but only show when you edit again. Stop editing?"
    : "Stop editing and forget the token in this browser?";
  if (!confirm(question)) return;
  S.rememberToken("", false);
  location.reload();
}

function publishDialog() {
  const first = !state.file;
  const pw = h("input", { type: "password", required: true, minlength: "12", autocomplete: "new-password", value: state.password });
  const token = h("input", { type: "password", required: true, autocomplete: "off", value: state.token });
  const keep = h("input", { type: "checkbox", checked: !!S.savedToken() });
  const force = h("input", { type: "checkbox" });
  const forceRow = h("label", { class: "check", hidden: true }, force, "Overwrite the newer version with mine");
  showDialog("Publish", [
    h("p", {}, "The profiles are encrypted in the browser before they are sent to GitHub. The site updates for everyone within a minute or so."),
    field(first ? "Choose a password for the group" : "Group password", pw,
      first ? "At least 12 characters, ideally several random words. The encrypted file is public, so a weak password can be guessed."
        : "Change this to change the password for everyone."),
    field("GitHub token", token, h("span", {}, "Create a ",
      h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener" }, "fine-grained token"),
      " with hp-serien as Resource owner, only the hp-serien.github.io repository and Contents: Read and write.")),
    h("label", { class: "check" }, keep, "Remember the token in this browser"), forceRow,
  ], "Publish", async () => {
    try {
      const saved = await S.publish({
        profiles: state.profiles, base: state.base, password: pw.value, force: force.checked,
        currentPassword: state.password || pw.value, token: token.value.trim(),
      });
      S.rememberToken(token.value.trim(), keep.checked);
      S.rememberPassword(pw.value);
      Object.assign(state, { base: saved.updatedAt, dirty: false, stale: false, password: pw.value, token: token.value.trim(), file: state.file ?? {} });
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
  const useDraft = canEdit() && draft?.base && (draft.dirty || draft.base > data.updatedAt);
  state.stale = !!useDraft && draft.base < data.updatedAt;
  Object.assign(state, useDraft
    ? { profiles: draft.profiles, base: draft.base, dirty: draft.dirty }
    : { profiles: data.profiles, base: data.updatedAt, dirty: false });
  return true;
}

function renderSync() {
  document.getElementById("sync").replaceChildren(...(state.locked || !state.dirty || !canEdit() ? [] : [
    h("span", { class: "muted" }, state.stale ? "You are seeing your draft; a newer version exists" : "Unpublished changes"),
    state.base && h("button", {
      class: "quiet",
      onclick: () => {
        if (!confirm("Discard your unpublished changes?")) return;
        S.clearDraft();
        location.reload();
      },
    }, state.stale ? "Show the new one" : "Undo"),
    h("button", { class: "primary", onclick: publishDialog }, "Publish"),
  ].filter(Boolean)));
  const mode = document.getElementById("mode");
  mode.hidden = !canEdit();
  mode.onclick = stopEditing;
  const invite = document.getElementById("invite");
  invite.hidden = !canEdit() || state.locked || !state.password;
  invite.onclick = inviteDialog;
}

let shown = null;
let shownPage = null;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Räknar upp talen med data-count från noll, lite efter att pallen rest sig. */
function countUp() {
  const els = [...app.querySelectorAll("[data-count]")];
  if (calm.matches || !els.length) return;
  const t0 = performance.now() + 200; // i takt med pallen: siffrorna är klara när stegen har rest sig
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - t0) / 900));
    const ease = 1 - (1 - t) ** 3;
    for (const el of els) {
      if (!el.isConnected) return;
      const n = Number(el.dataset.count);
      el.textContent = fmt(t < 1 ? Math.round(n * ease) : n);
    }
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function render() {
  const focus = document.activeElement?.dataset?.focus;
  const [, route, id] = location.hash.split("/");
  const view = route === "tentor" ? viewExams() : route === "p" ? viewProfile(id) : viewHome();
  app.replaceChildren(...[view].flat(Infinity).filter(Boolean));
  // Animationerna spelas när man kommer till en sida, inte vid varje ändring på den.
  // Rubriken tonar bara in när man kommer till sidan, innehållet även vid flikbyte.
  const page = location.hash + (state.locked ? "locked" : "");
  const where = page + tab;
  app.classList.toggle("arrive", page !== shownPage);
  app.classList.toggle("animate", where !== shown);
  shownPage = page;
  if (where !== shown) countUp();
  shown = where;
  placeIndicator();
  fitNames();
  restSky();
  paintSky();
  for (const a of document.querySelectorAll("[data-nav]")) {
    if (a.dataset.nav === (route === "tentor" ? "tentor" : "home")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  placeNavMark();
  renderSync();
  document.title = route === "p" && state.profiles.find((x) => x.id === id && !state.locked)?.name
    ? `${state.profiles.find((x) => x.id === id).name} · HP Leaderboard` : "HP Leaderboard";
  if (focus) app.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

async function start() {
  if (await refreshIfOld()) return;
  const invite = takeInvite();
  const get = async (url) => {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(`Could not load ${url} (${r.status}).`);
    return r.json();
  };
  const index = await get("data/programs.json");
  for (const p of await Promise.all(index.map((x) => get(`data/${x.id}.json`)))) programs.set(p.id, p);

  state.file = await S.fetchPublished();
  if (state.file) {
    state.locked = true;
    const saved = S.savedPassword();
    if (saved) await unlock(saved);
    await useInvite(invite);
  } else {
    const draft = canEdit() && S.loadDraft();
    if (draft) Object.assign(state, { profiles: draft.profiles, base: draft.base, dirty: draft.dirty });
  }
  const show = async () => {
    await useInvite(takeInvite());
    // Besökare ser inget om redigering. Den låses upp på #/redigera.
    const unlocking = location.hash === "#/redigera";
    if (unlocking) history.replaceState(null, "", "#/");
    render();
    if (unlocking && !canEdit()) editModeDialog();
  };
  addEventListener("hashchange", async () => { await show(); scrollTo(0, 0); });
  show();
}

start().catch((e) => app.replaceChildren(h("h1", {}, "The page could not load"), h("p", {}, e.message)));
