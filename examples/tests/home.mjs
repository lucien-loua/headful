import { chromium, webkit } from "playwright";
const out = "tests/shots";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m) };
  for (const [w, scheme] of [[1280, "light"], [1280, "dark"], [375, "dark"], [375, "light"], [768, "light"]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
    const errors = []; p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    const bad = []; p.on("response", r => r.status() >= 400 && bad.push(r.url()));
    await p.goto("http://localhost:8771/"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(300);
    // the previews further down load as they are scrolled to: ask for them now
    await p.evaluate(() => Promise.all([...document.querySelectorAll(".shot img")].filter((i) => i.checkVisibility()).map((i) => { i.loading = "eager"; return i.decode().catch(() => {}) })));
    const r = await p.evaluate(() => {
      const imgs = [...document.querySelectorAll(".shot img")].filter(i => i.checkVisibility());
      const cards = [...document.querySelectorAll(".example")].map(a => a.getBoundingClientRect());
      const shot = document.querySelector(".shot").getBoundingClientRect(), card = cards[0];
      const range = document.createRange(); range.selectNodeContents(document.querySelector("h1"));
      return {
        dark: document.documentElement.classList.contains("dark"), visible: imgs.length, loaded: imgs.every(i => i.complete && i.naturalWidth > 0),
        srcs: imgs.map(i => i.currentSrc.split("/").pop()), cols: new Set(cards.map(c => c.left)).size,
        inset: [shot.left - card.left, shot.top - card.top, card.right - shot.right],
        radii: [getComputedStyle(document.querySelector(".example")).borderTopLeftRadius, getComputedStyle(document.querySelector(".shot")).borderTopLeftRadius],
        edge: [parseFloat(getComputedStyle(document.querySelector(".topbar")).paddingLeft), range.getClientRects()[0].left, card.left],
        overflow: document.documentElement.scrollWidth > innerWidth,
        names: [...document.querySelectorAll(".example")].map(a => a.textContent.trim().split(/\s{2,}|\n/)[0]),
      };
    });
    const tag = `${w} ${scheme}`;
    ok(r.dark === (scheme === "dark"), `${tag} theme`);
    ok(r.visible === 7 && r.loaded && r.srcs.every(s => s.endsWith(`-${scheme}.webp`) && s.includes("-phone-") === (w < 560)), `${tag} previews ${JSON.stringify(r.srcs)} loaded ${r.loaded}`);
    ok(r.cols === (w >= 768 ? 2 : 1), `${tag} columns ${r.cols}`);
    ok(r.inset.every(v => Math.abs(v - 6) < 0.5) && r.radii[0] === "14px" && r.radii[1] === "8px", `${tag} concentric ${JSON.stringify(r)}`);
    ok(Math.abs(r.edge[0] - r.edge[1]) < 1 && Math.abs(r.edge[0] - r.edge[2]) < 1, `${tag} one edge ${r.edge}`);
    ok(!r.overflow, `${tag} no sideways scroll`);
    ok(errors.length === 0 && bad.length === 0, `${tag} errors ${errors} ${bad}`);
    await p.screenshot({ path: `${out}/home2-${w}-${scheme}-${name}.png`, fullPage: true });
    if (w === 1280 && scheme === "light") {
      // keyboard: Tab order bar title? source link, theme, then the 7 cards
      await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
      const seq = []; for (let i = 0; i < 9; i++) { await p.keyboard.press("Tab"); seq.push(await p.evaluate(() => document.activeElement.getAttribute("href") || document.activeElement.getAttribute("aria-label"))); }
      const from = seq.indexOf("Theme"); if (name === "chromium") ok(from >= 0 && JSON.stringify(seq.slice(from + 1, from + 8)) === JSON.stringify(["invoices/", "settings/", "stories/", "event/", "reminders/", "wallet/", "music/"]), `tab order ${seq}`); /* WebKit on macOS skips links on Tab */
      await p.focus('a[href="stories/"]'); await p.keyboard.press("Enter"); await p.waitForURL(/stories\/$/);
      ok(true, "Enter opens a card");
      await p.goto("http://localhost:8771/"); await p.getByRole("link", { name: /Event/ }).click(); await p.waitForURL(/event\/$/);
      ok(true, "click opens a card");
    }
    await p.close();
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
