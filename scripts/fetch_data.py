"""Hämtar programplan och kursmoment (studieinfo.liu.se) och tentastatistik (ysektionen.se).

Kör från repots rot:  python scripts/fetch_data.py
Lägg till fler utbildningar i PROGRAMS. Bara standardbiblioteket används.
"""
import html
import json
import re
import time
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

PROGRAMS = [
    # id, studieinfo-sida, namn, startår, total hp
    ("6CDDD-2024", "6CDDD/5723", "Civilingenjör i datateknik, LiU", 2024, 300),
]
DATA = Path(__file__).resolve().parent.parent / "data"
PLAN_URL = "https://studieinfo.liu.se/program/"
COURSE_URL = "https://studieinfo.liu.se/kurs/"
STATS_URL = "https://ysektionen.se/student/tentastatistik/exam_stats/?course_code={}&newer_than={}"

EXAM_PREFIXES = ("TEN", "DAT", "DIT")
# Moment som i praktiken är tentor trots att de heter något annat.
EXTRA_EXAMS = {("TSTE24", "UPG1"), ("TSEA82", "LAB3")}
# Moment som ersätter andra moment i samma kurs.
REPLACES = {("TATB04", "TEN3"): ["TEN1", "TEN2"]}
# Tentor som bytt kod och inte kan paras ihop med ett moment automatiskt.
EXAM_MODULE = {("TATB04", "DIT1"): "TEN1"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "studiekollen-data-script"})
    for attempt in range(8):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 7:
                raise
            wait = e.headers.get("Retry-After", "")
            time.sleep(min(int(wait), 300) if wait.isdigit() else 30)


def text(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def parse_plan(page):
    """Returnerar (kurser, inriktningar). Kurser som inte ges ett visst år hoppas över."""
    specs = {
        code: text(name)
        for code, name in re.findall(r'<option value="(D[A-Z]{3})">([^<]*)</option>', page)
    }
    courses = {}
    for sem in re.split(r'<section class="accordion semester', page)[1:]:
        term = int(re.search(r"<h3>Termin (\d+)", sem)[1])
        for block in re.split(r'<div class="specialization"', sem)[1:]:
            spec = re.search(r'data-specialization="([^"]*)"', block)[1]
            for per in re.split(r'<tbody class="period">', block)[1:]:
                period = int(re.search(r"Period (\d)", per)[1])
                for row in re.split(r'<tr class="main-row', per)[1:]:
                    if row.split('"', 1)[0].strip() == "inactive":
                        continue
                    code, name, hp, level, _, vof = [
                        text(c) for c in re.findall(r"<td>(.*?)</td>", row, re.S)[:6]
                    ]
                    c = courses.setdefault(code, {
                        "code": code, "name": name, "level": level, "vof": vof,
                        "hp": float(hp.rstrip("*").replace(",", ".")), "terms": {}, "specs": [],
                    })
                    c["terms"][term] = max(period, c["terms"].get(term, 0))
                    if spec and spec not in c["specs"]:
                        c["specs"].append(spec)
    return list(courses.values()), specs


def parse_modules(page):
    """Examinationsmomenten i kursplanen: kod, namn och hp."""
    table = re.search(r"<th>Kod</th>.*?</table>", page, re.S)
    modules = []
    for row in re.findall(r"<tr>(.*?)</tr>", table[0] if table else "", re.S):
        cells = [text(c) for c in re.findall(r"<td>(.*?)</td>", row, re.S)]
        if len(cells) < 3:
            continue
        hp = re.search(r"[\d.,]+", cells[2])
        if hp and float(hp[0].replace(",", ".")):  # frivilliga moment ger inga hp
            modules.append({"code": cells[0], "name": cells[1], "hp": float(hp[0].replace(",", "."))})
    return modules


def course_modules(course, start_year):
    """Moment ur kursplanen för terminen då årskullen läser kursen, annars den senaste."""
    term = min(course["terms"])
    semester = f"{'ht' if term % 2 else 'vt'}-{start_year + term // 2}"
    for path in (f"{course['code']}/{semester}", course["code"]):
        try:
            modules = parse_modules(get(COURSE_URL + path))
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
            continue
        if modules:
            for m in modules:
                if (course["code"], m["code"]) in REPLACES:
                    m["replaces"] = REPLACES[course["code"], m["code"]]
            return sorted(modules, key=lambda m: "replaces" in m)
    return []


def link_exams(course):
    """Kopplar varje tenta till momentet den ger hp för, även om koden har bytts."""
    codes = [m["code"] for m in course["modules"]]
    exam_codes = [c for c in codes if c.startswith(EXAM_PREFIXES)]
    for exam in course["exams"]:
        if exam["code"] in codes:
            exam["module"] = exam["code"]
        elif (course["code"], exam["code"]) in EXAM_MODULE:
            exam["module"] = EXAM_MODULE[course["code"], exam["code"]]
        elif len(exam_codes) == 1:
            exam["module"] = exam_codes[0]


def exam_stats(code, since):
    raw = json.loads(get(STATS_URL.format(code, since)))
    modules = []
    for mod, exam in (raw.get("exams") or {}).items():
        if not (mod.startswith(EXAM_PREFIXES) or (code, mod) in EXTRA_EXAMS):
            continue
        rows = []
        for i, day in enumerate(exam["dates"]):
            grades = {s["name"]: s["data"][i] for s in exam["data"] if s["data"][i]}
            rows.append({"date": day[:10], "grades": grades, "n": sum(grades.values())})
        # Enstaka resultat nära en större tenta är efterrapporteringar, inte egna tillfällen.
        def real(r):
            if r["n"] >= 5:
                return True
            d = date.fromisoformat(r["date"])
            near = any(o is not r and o["n"] >= r["n"]
                       and abs(date.fromisoformat(o["date"]) - d) <= timedelta(days=21) for o in rows)
            return r["n"] >= 2 and not near
        rows = [{"date": r["date"], "grades": r["grades"]} for r in rows if real(r)]
        if rows:
            modules.append({"code": mod, "name": exam["name"], "sittings": rows})
    return modules


def main():
    DATA.mkdir(exist_ok=True)
    index = []
    for pid, path, name, year, total in PROGRAMS:
        courses, specs = parse_plan(get(PLAN_URL + path))
        for n, c in enumerate(courses, 1):
            c["modules"] = course_modules(c, year)
            c["exams"] = exam_stats(c["code"], year)
            link_exams(c)
            print(f"{n}/{len(courses)} {c['code']}: {sum(len(m['sittings']) for m in c['exams'])} tillfällen")
            time.sleep(0.4)
        out = {"id": pid, "name": name, "startYear": year, "totalHp": total,
               "fetched": date.today().isoformat(), "source": PLAN_URL + path,
               "specs": specs, "courses": courses}
        (DATA / f"{pid}.json").write_text(
            json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        index.append({"id": pid, "name": name, "startYear": year})
    (DATA / "programs.json").write_text(json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
