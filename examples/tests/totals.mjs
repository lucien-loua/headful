import { chromium, webkit } from "playwright";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0;
  for (const scheme of ["light", "dark"]) for (const w of [320, 375, 480, 560, 640, 690, 699, 700, 720, 768, 900, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, colorScheme: scheme });
    await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("tbody tr[data-id]");
    const r = await p.evaluate(() => {
      const boxes = [...document.querySelectorAll(".total")].map(e => e.getBoundingClientRect());
      const tops = new Set(boxes.map(b => Math.round(b.top))), lefts = new Set(boxes.map(b => Math.round(b.left)));
      const wrapped = [...document.querySelectorAll(".total")].some(e => { const [dt, dd] = e.children; return dd.getBoundingClientRect().top >= dt.getBoundingClientRect().bottom - 1 && getComputedStyle(e).display === "flex"; });
      return { rows: tops.size, cols: lefts.size, wrapped };
    });
    const good = (r.rows === 1 && r.cols === 3) || (r.rows === 3 && r.cols === 1);
    if (good && !(w >= 375 && r.wrapped)) pass++; else { fail++; console.log("FAIL", name, scheme, w, JSON.stringify(r)); }
    if (scheme === "dark" && [560, 690].includes(w) && name === "chromium") await p.screenshot({ path: `tests/shots/totals-${w}.png`, clip: { x: 0, y: 140, width: w, height: 260 } });
    await p.close();
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
