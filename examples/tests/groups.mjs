import { chromium, webkit } from "playwright";
const measure = () => [...document.querySelectorAll(".group:not([hidden])")].filter(g => g.getClientRects().length).map(g => {
  const gr = g.getBoundingClientRect(); const rows = [...g.children];
  const seps = rows.map((r, i) => { const st = getComputedStyle(r, "::before"); if (st.content === "none" || st.content === "normal") return null; const rr = r.getBoundingClientRect(); return { i, left: rr.left + parseFloat(st.left), right: rr.left + parseFloat(st.left) + parseFloat(st.width) } }).filter(Boolean);
  const textLeft = Math.min(...rows.map(r => r.firstElementChild.getBoundingClientRect().left));
  const toRgb = (c) => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3) };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) };
  const muted = rows[0].querySelector("dd, dt") ; const fg = lum(toRgb(getComputedStyle(g.querySelector("dt")).color)), bg = lum(toRgb(getComputedStyle(g).backgroundColor));
  return { rows: rows.length, seps: seps.length, firstHasNone: !seps.some(s => s.i === 0), toEdge: seps.every(s => Math.abs(s.right - gr.right) < 1), fromText: seps.every(s => Math.abs(s.left - gr.left) < 1), contrast: +((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)).toFixed(2) };
});
for (const e of [chromium, webkit]) for (const scheme of ["light", "dark"]) {
  const b = await e.launch(); const p = await b.newPage({ colorScheme: scheme, viewport: { width: 1280, height: 1000 } });
  let pass = 0, fail = 0; const ok = (c, n, x = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", e.name(), scheme, n, x) };
  await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("#rows tr[data-id]");
  await p.click("h1"); await p.keyboard.press("Shift+Slash"); await p.waitForTimeout(450);
  const sc = await p.evaluate(measure);
  ok(sc.length === 3 && sc.every(g => g.seps === g.rows - 1 && g.firstHasNone), "shortcut groups: a line between rows only", JSON.stringify(sc));
  ok(sc.every(g => g.toEdge && g.fromText), "lines run from edge to edge of the group");
  ok(sc.every(g => g.contrast >= 4.5), "labels 4.5:1 on the group", sc.map(g => g.contrast).join());
  await p.screenshot({ path: `tests/shots/group-${e.name()}-${scheme}.png`, clip: { x: 400, y: 90, width: 480, height: 700 } });
  await p.keyboard.press("Escape"); await p.waitForTimeout(450);
  await p.click('#rows tr[data-id] .col-due'); await p.waitForTimeout(450);
  const dt = await p.evaluate(measure);
  ok(dt.length === 1 && dt[0].seps === dt[0].rows - 1 && dt[0].toEdge && dt[0].fromText && dt[0].contrast >= 4.5, "the detail is one group", JSON.stringify(dt));
  await p.screenshot({ path: `tests/shots/groupdetail-${e.name()}-${scheme}.png`, clip: { x: 400, y: 150, width: 480, height: 520 } });
  console.log(e.name(), scheme, `${pass}/${pass + fail}`); await b.close();
}
