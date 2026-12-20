import { chromium, webkit } from "playwright";
const probe = (sel) => {
  const c = document.querySelector(sel + " ui-dialog-content"), r = c.getBoundingClientRect(), head = c.querySelector(".dialog-head"), close = c.querySelector("ui-dialog-close button"), acts = c.querySelector(".dialog-actions:not([hidden])");
  const hr = head.getBoundingClientRect(), cr = close.getBoundingClientRect(), ar = acts?.getBoundingClientRect();
  const body = c.querySelector(".dialog-body ui-scroll-area-viewport"), br = c.querySelector(".dialog-body").getBoundingClientRect(); const grp = c.querySelector(".group").getBoundingClientRect(), dlg = r;
  return { barBelowHead: br.top >= hr.bottom - 0.5, barAboveActions: ar ? br.bottom <= ar.top + 0.5 : true, bodyScrolls: body.scrollHeight > body.clientHeight + 1, bodyFull: Math.abs(br.width - r.width) < 1, padL: Math.round(grp.left - dlg.left), padR: Math.round(dlg.right - grp.right), attrs: [...c.querySelector(".dialog-body").attributes].map(a => a.name).filter(n => n.startsWith("data-")).join(" "), top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, scrolls: body.scrollHeight > body.clientHeight + 1, headAtTop: Math.abs(hr.top - r.top) < 1, headFull: Math.abs(hr.width - r.width) < 1, closeIn: cr.top >= r.top && cr.bottom <= r.bottom, actsAtBottom: ar ? Math.abs(ar.bottom - r.bottom) < 1 && Math.abs(ar.width - r.width) < 1 : null, headLine: getComputedStyle(head).boxShadow, actsLine: acts ? getComputedStyle(acts).boxShadow : null };
};
for (const e of [chromium, webkit]) {
  const b = await e.launch(e === chromium && process.env.CLASSIC ? { headless: false, args: ['--disable-features=OverlayScrollbar', '--window-position=-2400,0'] } : {}); let pass = 0, fail = 0; const ok = (c, n, x = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", e.name(), n, x) };
  for (const h of [900, 520, 360]) {
    const p = await b.newPage({ viewport: { width: 1280, height: h } }); await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("#rows tr[data-id]");
    await p.click("h1"); await p.keyboard.press("Shift+Slash"); await p.waitForTimeout(450);
    let s = await p.evaluate(probe, "#shortcuts");
    ok(s.top >= 15 && s.bottom <= h - 15, `${h}: shortcuts fit the window`, JSON.stringify(s));
    ok(h === 900 || s.scrolls, `${h}: the list scrolls inside`, JSON.stringify(s));
    ok(s.barBelowHead && s.barAboveActions && s.bodyFull, `${h}: only the body scrolls, between head and actions`, JSON.stringify(s));
    ok(s.padL === s.padR, `${h}: the same margin on both sides`, s.padL + " " + s.padR + " " + s.attrs);
    await p.evaluate(() => { const c = document.querySelector("#shortcuts .dialog-body ui-scroll-area-viewport"); c.scrollTop = c.scrollHeight });
    await p.waitForTimeout(100);
    s = await p.evaluate(probe, "#shortcuts");
    ok(s.headAtTop && s.headFull && s.closeIn, `${h}: title and close stay at the top, full width`, JSON.stringify(s));
    if (h === 360) await p.screenshot({ path: `tests/shots/dlgh-${e.name()}.png` });
    await p.keyboard.press("Escape"); await p.waitForTimeout(450);
    await p.evaluate(() => scrollTo(0, 0)); await p.click("#rows tr[data-id] .col-due"); await p.waitForTimeout(450);
    s = await p.evaluate(probe, "#detail");
    ok(s.top >= 15 && s.bottom <= h - 15 && s.closeIn && s.actsAtBottom, `${h}: the detail fits, close and actions in reach`, JSON.stringify(s));
    ok(s.barBelowHead && s.barAboveActions, `${h}: the detail body sits between head and actions`, JSON.stringify(s));
    if (h === 360) await p.screenshot({ path: `tests/shots/dlgh-detail-${e.name()}.png` });
    await p.close();
  }
  const phone = await b.newContext({ viewport: { width: 667, height: 340 }, hasTouch: true, isMobile: e.name() === "chromium" });
  const q = await phone.newPage(); await q.goto("http://localhost:8771/invoices/"); await q.waitForSelector("#rows tr[data-id]");
  await q.tap("#rows tr[data-id] [data-open-invoice]"); await q.waitForTimeout(700);
  const sh = await q.evaluate(probe, "#detail");
  ok(sh.top >= 0 && sh.bottom <= 340 + 1 && sh.closeIn && sh.actsAtBottom, "a phone on its side: the sheet fits, close and actions in reach", JSON.stringify(sh));
  await phone.close();
  console.log(e.name(), `${pass}/${pass + fail}`); await b.close();
}