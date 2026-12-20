import { chromium, webkit } from "playwright";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m) };
  for (const w of [1280, 375]) for (const url of ["settings/?tab=notifications&demo=deleting", "settings/?tab=appearance", "event/"]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); await p.goto(`http://localhost:8771/${url}`); await p.waitForTimeout(900);
    if (url.includes("notifications")) { await p.getByRole("tab", { name: "Notifications" }).click().catch(() => {}); await p.waitForTimeout(300); }
    if (url.includes("appearance")) { await p.getByRole("tab", { name: "Appearance" }).click().catch(() => {}); await p.waitForTimeout(300); }
    const rows = await p.evaluate(() => [...document.querySelectorAll(".group > *")].filter(r => r.offsetParent && r.lastElementChild?.matches("ui-switch, ui-radio, ui-checkbox")).map(r => {
      const c = r.lastElementChild.getBoundingClientRect(), rr = r.getBoundingClientRect(); const first = r.firstElementChild;
      const range = document.createRange(); const firstText = first.querySelector("b") || first.firstChild; range.selectNodeContents(firstText); const line = range.getClientRects()[0];
      return { text: r.textContent.trim().slice(0, 24), top: +(c.top - rr.top).toFixed(1), right: +(rr.right - c.right).toFixed(1), bottom: +(rr.bottom - c.bottom).toFixed(1), lines: first.querySelector("small") ? 2 : 1, centreOff: +Math.abs((line.top + line.height / 2) - (c.top + c.height / 2)).toFixed(1), textLeft: +(line.left - rr.left).toFixed(1), slack: +(rr.bottom - Math.max(...[...r.children].map(k => k.getBoundingClientRect().bottom + parseFloat(getComputedStyle(k).marginBottom))) - parseFloat(getComputedStyle(r).paddingBottom)).toFixed(1) };
    }));
    ok(rows.length > 0, `${w} ${url} has control rows`);
    for (const r of rows) {
      ok(Math.abs(r.top - 16) < 0.6 && Math.abs(r.right - 16) < 0.6, `${w} ${url} "${r.text}" corner ${JSON.stringify(r)}`);
      if (r.lines === 1) ok(Math.abs(r.bottom - 16) < 0.6, `${w} ${url} "${r.text}" one line: same at the bottom ${r.bottom}`);
      ok(r.centreOff <= 1.5, `${w} ${url} "${r.text}" first line centred on the control ${r.centreOff}`);
      ok(Math.abs(r.slack) < 0.6, `${w} ${url} "${r.text}" no space under the content ${r.slack}`);
      ok(Math.abs(r.textLeft - 16) < 0.6, `${w} ${url} "${r.text}" text 16 from the side ${r.textLeft}`);
    }
    if (url.includes("deleting")) {
      const bn = await p.evaluate(() => { const bar = document.querySelector("#deletion-banner"); if (bar.hidden) return null; const r = bar.getBoundingClientRect(), btn = bar.querySelector(".btn").getBoundingClientRect(); return { top: btn.top - r.top, right: r.right - btn.right, bottom: r.bottom - btn.bottom, radius: getComputedStyle(bar).borderTopLeftRadius, btnR: getComputedStyle(bar.querySelector(".btn")).borderTopLeftRadius, pageRight: document.querySelector(".page").getBoundingClientRect().right - parseFloat(getComputedStyle(document.querySelector(".page")).paddingRight), barRight: r.right } });
      ok(bn && Math.abs(bn.right - 8) < 0.6 && Math.abs(bn.bottom - 8) < 0.6 && (w < 700 || Math.abs(bn.top - 8) < 0.6), `${w} banner corner ${JSON.stringify(bn)}`);
      ok(bn && bn.radius === "18px" && bn.btnR === "10px", `${w} banner corners nest ${bn?.radius} ${bn?.btnR}`);
    }
    if (url.startsWith("settings") && w === 1280) {
      const edge = await p.evaluate(() => { const page = document.querySelector(".page"), right = page.getBoundingClientRect().right - parseFloat(getComputedStyle(page).paddingRight); const card = [...document.querySelectorAll(".group, .card")].find(e => e.offsetParent); return { right, card: card.getBoundingClientRect().right } });
      ok(Math.abs(edge.right - edge.card) < 1, `settings content reaches the right edge ${JSON.stringify(edge)}`);
    }
    await p.screenshot({ path: `tests/shots/rows-${w}-${url.split("/")[0]}-${url.includes("appearance") ? "app" : "n"}-${name}.png`, fullPage: true });
    await p.close();
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
