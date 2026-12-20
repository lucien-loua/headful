import { chromium, webkit } from "playwright";
// shadcn's default neutral theme, pasted as a project would paste it
const THEME = `:root{--radius:0.625rem;--background:oklch(1 0 0);--foreground:oklch(0.145 0 0);--card:oklch(1 0 0);--card-foreground:oklch(0.145 0 0);--popover:oklch(1 0 0);--popover-foreground:oklch(0.145 0 0);--primary:oklch(0.205 0 0);--primary-foreground:oklch(0.985 0 0);--secondary:oklch(0.97 0 0);--secondary-foreground:oklch(0.205 0 0);--muted:oklch(0.97 0 0);--muted-foreground:oklch(0.556 0 0);--accent:oklch(0.97 0 0);--accent-foreground:oklch(0.205 0 0);--destructive:oklch(0.577 0.245 27.325);--border:oklch(0.922 0 0);--input:oklch(0.922 0 0);--ring:oklch(0.708 0 0)}
.dark{--background:oklch(0.145 0 0);--foreground:oklch(0.985 0 0);--card:oklch(0.205 0 0);--card-foreground:oklch(0.985 0 0);--popover:oklch(0.205 0 0);--popover-foreground:oklch(0.985 0 0);--primary:oklch(0.922 0 0);--primary-foreground:oklch(0.205 0 0);--secondary:oklch(0.269 0 0);--secondary-foreground:oklch(0.985 0 0);--muted:oklch(0.269 0 0);--muted-foreground:oklch(0.708 0 0);--accent:oklch(0.269 0 0);--accent-foreground:oklch(0.985 0 0);--destructive:oklch(0.704 0.191 22.216);--border:oklch(1 0 0 / 10%);--input:oklch(1 0 0 / 15%);--ring:oklch(0.556 0 0)}`;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL", m)); };
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  pass = fail = 0;
  const b = await type.launch();
  for (const scheme of ["light", "dark"]) {
    const ctx = await b.newContext({ colorScheme: scheme });
    const p = await ctx.newPage();
    await p.addInitScript(() => localStorage.setItem("examples:color-scheme", "system"));
    await p.goto("http://localhost:8771/invoices/");
    await p.waitForSelector("tbody tr[data-id]");
    ok(await p.evaluate(() => document.documentElement.classList.contains("dark")) === (scheme === "dark"), `${scheme}: .dark follows the system`);
    const before = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector(".table-card")).borderTopLeftRadius]);
    await p.addStyleTag({ content: THEME });
    const after = await p.evaluate(() => {
      const probe = document.createElement("div"); document.body.append(probe);
      const col = (v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
      const r = { bg: getComputedStyle(document.body).backgroundColor, bgToken: col("--background"), radius: getComputedStyle(document.querySelector(".table-card")).borderTopLeftRadius, primary: col("--primary"), fg: getComputedStyle(document.body).color, fgToken: col("--foreground") };
      probe.remove(); return r;
    });
    ok(after.bg === after.bgToken && after.bg !== before[0], `${scheme}: page background follows the pasted theme (${before[0]} → ${after.bg})`);
    ok(after.fg === after.fgToken, `${scheme}: text follows the pasted foreground`);
    ok(after.radius === "10px", `${scheme}: card radius follows the pasted --radius (${after.radius})`);
    // switching the theme from the menu flips .dark, and the pasted values with it
    await p.click(".topbar button[aria-label='Theme']"); await p.click(`ui-menu-radio-item[value='${scheme === "dark" ? "light" : "dark"}']`); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const flipped = await p.evaluate(() => [document.documentElement.classList.contains("dark"), getComputedStyle(document.body).backgroundColor]);
    ok(flipped[0] === (scheme !== "dark") && flipped[1] !== after.bg, `${scheme}: switching the theme flips .dark and the colours (${flipped})`);
    await ctx.close();
  }
  console.log(`${name} ${pass}/${pass + fail}`);
  await b.close();
}
