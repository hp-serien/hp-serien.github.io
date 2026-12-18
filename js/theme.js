// Laddas i <head> så att valt tema gäller innan sidan ritas.
(() => {
  const KEY = "studiekollen.theme";
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  const current = () => root.dataset.theme ?? (system.matches ? "dark" : "light");

  addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme");
    const label = () => {
      const text = current() === "dark" ? "Switch to light mode" : "Switch to dark mode";
      button.setAttribute("aria-label", text);
      button.title = text;
    };
    const flip = () => {
      root.dataset.theme = current() === "dark" ? "light" : "dark";
      localStorage.setItem(KEY, root.dataset.theme);
      label();
    };
    // Det nya temat växer fram i en cirkel från knappen. Webbläsaren tar en bild av sidan före bytet
    // (View Transitions) och visar den nya sidan ovanpå, klippt till en cirkel som växer.
    button.addEventListener("click", () => {
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return flip();
      const r = button.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); // till bortersta hörnet
      document.startViewTransition(flip).ready.then(() => {
        root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] }, {
          duration: 700, easing: "cubic-bezier(.22, 1, .36, 1)", pseudoElement: "::view-transition-new(root)",
          fill: "forwards", // annars hoppar cirkeln tillbaka till noll en bildruta innan övergången tas bort, och sidan blinkar
        });
      });
    });
    system.addEventListener("change", label);
    label();
  });
})();
