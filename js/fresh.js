// GitHub Pages låter webbläsaren spara filerna i tio minuter, och en vanlig omladdning hämtar inte alltid om dem.

const FILES = ["./", "css/style.css", "js/theme.js", "js/fresh.js", "js/app.js", "js/model.js", "js/store.js", "js/facts.js", "js/ladok.js"];
const KEY = "studiekollen.refreshed";

/** Laddar om sidan om någon fil är äldre än den på servern. Svarar true när en omladdning är på väg. */
export async function refreshIfOld() {
  if (Date.now() - Number(sessionStorage.getItem(KEY)) < 30_000) return false; // aldrig i en slinga
  const text = async (file, cache) => {
    const r = await fetch(file, { cache });
    if (!r.ok) throw new Error(file);
    return r.text();
  };
  try {
    const changed = await Promise.all(FILES.map(async (file) => {
      const saved = await text(file, "force-cache");
      return saved !== await text(file, "no-cache"); // frågar servern och uppdaterar den sparade kopian
    }));
    if (!changed.includes(true)) return false;
  } catch {
    return false; // utan nät går den sparade versionen bra
  }
  sessionStorage.setItem(KEY, Date.now());
  location.reload();
  return true;
}
