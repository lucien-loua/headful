import { chromium, webkit } from "playwright";
// The top bar sits at the same place on every page, and its edges are the page's edges
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m) };
  for (const width of [1440, 1280, 1024, 768, 375]) {
    const seen = [];
    for (const page of ["", "invoices/", "settings/", "stories/", "stories/?story=kiln", "event/", "reminders/", "wallet/", "music/", "music/?album=kiln"]) {
      const p = await b.newPage({ viewport: { width, height: 800 } });
      await p.goto("http://localhost:8771/" + page); await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const bar = document.querySelector(".topbar"), cs = getComputedStyle(bar);
        const left = parseFloat(cs.paddingLeft), right = innerWidth - document.documentElement.clientWidth + 0;
        const icon = [...document.querySelectorAll(".topbar .icon-btn")].at(-1).querySelector("svg").getBoundingClientRect();
        const main = document.querySelector(".page"), ms = getComputedStyle(main), mr = main.getBoundingClientRect();
        const firstText = main.querySelector("h1, .hero-picture");
        return { barLeft: left, barRight: parseFloat(cs.paddingRight), iconRight: Math.round(icon.right),
          pageLeft: mr.left + parseFloat(ms.paddingLeft), pageRight: mr.right - parseFloat(ms.paddingRight) };
      });
      seen.push([page, m]);
      ok(Math.abs(m.barLeft - m.pageLeft) < 0.5, `${width} ${page} bar ${m.barLeft} page ${m.pageLeft}`);
      await p.close();
    }
    const first = seen[0][1];
    for (const [page, m] of seen) ok(Math.abs(m.barLeft - first.barLeft) < 0.5 && Math.abs(m.iconRight - first.iconRight) <= 1, `${width} ${page} differs from home: ${JSON.stringify(m)} vs ${JSON.stringify(first)}`);
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
