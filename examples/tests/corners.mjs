import { chromium, webkit } from "playwright";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m); };
  for (const width of [1280, 768, 375, 320]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    await p.goto("http://localhost:8771/settings/");
    await p.waitForSelector("#delete-trigger"); await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const card = box(document.querySelector(".danger-row")), btn = box(document.querySelector("#delete-trigger"));
      const r = document.createRange(); r.selectNodeContents(document.querySelector(".danger-row b")); const line = r.getClientRects()[0];
      const form = box(document.querySelector("#save").closest("form")), save = box(document.querySelector("#save button"));
      const foot = box(document.querySelector(".form-foot"));
      const nr = document.createRange(); nr.selectNodeContents(document.querySelector("#account-note")); const note = nr.getClientRects()[0];
      return { side: btn.left > line.right, top: btn.top - card.top, right: card.right - btn.right, bottom: card.bottom - btn.bottom,
        left: line.left - card.left, lineTop: line.top - card.top, midDiff: (line.top + line.height / 2) - (btn.top + btn.height / 2),
        saveRight: form.right - save.right, saveBottom: form.bottom - save.bottom, saveTop: save.top - foot.top,
        noteLeft: note.left - card.left, noteGap: note.top - card.bottom };
    });
    const close = (a, b2) => Math.abs(a - b2) < 0.5;
    if (m.side) {
      ok(close(m.top, 16) && close(m.right, 16) && close(m.bottom, 16), `${width} button ${m.top}/${m.right}/${m.bottom}`);
      ok(Math.abs(m.midDiff) < 1, `${width} title off centre by ${m.midDiff}`);
    } else {
      ok(close(m.right, m.right) && close(m.bottom, 16), `${width} stacked bottom ${m.bottom}`);
    }
    ok(close(m.left, 16), `${width} title left ${m.left}`);
    ok(close(m.saveRight, 16) && close(m.saveBottom, 16) && close(m.saveTop, 16), `${width} save ${m.saveTop}/${m.saveRight}/${m.saveBottom}`);
    ok(close(m.noteLeft, 16) && m.noteGap >= 8 && m.noteGap < 11, `${width} note ${m.noteLeft} gap ${m.noteGap}`);
    console.log(name, width, m.side ? "side" : "stacked", JSON.stringify(m));
    if (width === 1280 || width === 375) await p.screenshot({ path: `tests/shots/corner-${name}-${width}.png`, fullPage: true, clip: await p.evaluate(() => { const f = document.querySelector(".form-foot").getBoundingClientRect(); const n = document.querySelector("#account-note").getBoundingClientRect(); return { x: f.x - 8, y: f.y + scrollY - 8, width: f.width + 16, height: n.bottom - f.top + 16 }; }) });
    await p.close();
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
