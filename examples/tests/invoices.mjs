import { chromium, webkit } from "playwright";
const engine = process.argv[2] ?? "chromium";
const b = await (engine === "webkit" ? webkit : chromium).launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: engine === "chromium" ? ["clipboard-read", "clipboard-write"] : [] });
const p = await ctx.newPage();
const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
let pass = 0, fail = 0;
const ok = (c, name, extra = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, extra); };
const U = "http://localhost:8771/invoices/";
const rows = () => p.$$eval("#rows tr[data-id]", (t) => t.map((r) => r.dataset.id));

// The first skeleton is in the HTML: hidden for 300ms after its first style, then shown 500ms at least
await p.addInitScript(() => {
  window.__sk = {};
  const tick = () => {
    const rows = document.getElementById("rows")
    if (rows) {
      const a = rows.getAnimations().find((x) => x.animationName === "still-hidden")
      if (a && a.startTime != null && window.__sk.start == null) window.__sk.start = a.startTime
      if (window.__sk.visible == null && !rows.querySelector("tr[data-id]") && getComputedStyle(rows).visibility === "visible" && rows.querySelector(".skeleton")) window.__sk.visible = performance.now()
      if (window.__sk.data == null && rows.querySelector("tr[data-id]")) window.__sk.data = performance.now()
    }
    if (window.__sk.data == null) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
});
await p.goto(U + "?demo=slow");
await p.waitForTimeout(3600);
const sk = await p.evaluate(() => window.__sk);
ok(sk.visible - sk.start >= 295 && sk.visible - sk.start < 400, "skeleton waits 300ms", JSON.stringify(sk));
ok(sk.data - sk.visible >= 495, "skeleton stays 500ms at least", JSON.stringify(sk));
await p.goto(U);
await p.waitForTimeout(1400);
const sk2 = await p.evaluate(() => window.__sk);
ok(sk2.visible != null && sk2.data - sk2.visible >= 395, "a 700ms load shows the skeleton", JSON.stringify(sk2));
ok((await p.$$eval("#rows tr[data-id]", (t) => t.length)) === 14, "loaded");
ok((await rows()).length === 14, "14 rows", (await rows()).length);
ok((await rows())[0] === "1061", "sorted by issued desc", (await rows())[0]);

// Search, accents and spaces forgiven, URL
await p.fill("#search", "  KESTREL ");
ok((await rows()).join() === "1060,1049", "search kestrel", (await rows()).join());
ok(new URL(p.url()).searchParams.get("q") === "KESTREL", "q in url", p.url());
await p.fill("#search", "atélier");
ok((await rows()).length === 2, "accents forgiven");
await p.fill("#search", "zzz");
ok(await p.textContent("#rows"), "empty filtered");
ok((await p.textContent("#rows")).includes("No invoice matches “zzz”"), "filtered empty text");
await p.click("text=Clear search");
ok((await rows()).length === 14 && await p.evaluate(() => document.activeElement.id) === "search", "clear search focuses field");
ok(!new URL(p.url()).searchParams.has("q"), "q removed");
await p.focus("#search"); await p.keyboard.type("pine"); await p.keyboard.press("Escape");
ok((await rows()).length === 14, "escape clears search");

// Status filter
await p.click(".status-filter .select-trigger");
await p.waitForTimeout(300);
await p.click('[data-slot="select-item"][data-value="overdue"], ui-select-item[value="overdue"]');
await p.waitForTimeout(150);
ok((await rows()).length === 3, "overdue filter", (await rows()).length);
ok(new URL(p.url()).searchParams.get("status") === "overdue", "status in url");
ok(await p.$eval('[data-count="overdue"]', (e) => e.textContent) === "3", "option count");
await p.keyboard.press("Escape");
await p.waitForTimeout(200);
ok(await p.$$eval(".chip", (c) => c.length) === 1, "one chip");
ok((await p.textContent(".select-trigger")).includes("Overdue"), "trigger shows value", await p.textContent(".select-trigger"));
await p.click('[data-remove="overdue"]');
ok((await rows()).length === 14, "chip removes filter");
ok(!new URL(p.url()).searchParams.has("status"), "status removed from url");
ok(await p.evaluate(() => document.activeElement.matches(".select-trigger")), "focus back to select", await p.evaluate(() => document.activeElement.outerHTML.slice(0, 80)));

// Reload with URL state
await p.goto(U + "?status=paid,overdue&sort=amount&dir=asc&q=");
await p.waitForTimeout(1400);
const r1 = await rows();
ok(r1.length === 10, "reload keeps status", r1.length);
ok(r1[0] === "1052", "amount asc first is smallest", r1[0]);
ok(await p.$eval('th[data-sort="amount"]', (t) => t.getAttribute("aria-sort")) === "ascending", "aria-sort");
ok(await p.$$eval(".chip", (c) => c.length) === 2 && await p.$$eval('[data-clear="status"]', (c) => c.length) === 1, "two chips and clear all");
await p.click('th[data-sort="client"] button');
ok((await rows())[0] === "1048", "client sorts A to Z first", (await rows())[0]);
await p.click('[data-clear="status"]');
ok((await rows()).length === 14, "clear all");

// Selection and bulk
await p.click('th[data-sort="issued"] button');
const boxes = await p.$$("#rows [data-slot=checkbox]");
await boxes[0].click();
await boxes[3].click({ modifiers: ["Shift"] });
await p.waitForTimeout(100);
ok(await p.$eval("#bulk-count", (e) => e.textContent) === "4 selected", "shift range", await p.$eval("#bulk-count", (e) => e.textContent));
ok(await p.$eval("#bulk", (e) => !e.hidden) && await p.$eval("#tools", (e) => e.inert), "bulk replaces tools");
const hTools = await p.$eval(".bar", (e) => e.getBoundingClientRect().height);
ok(await p.$eval("[parent]", (e) => e.hasAttribute("data-indeterminate")), "header mixed");
await p.click("#bulk-paid");
await p.waitForTimeout(300);
const t1 = await p.textContent('[data-slot="toast-title"]');
ok(/marked as paid/.test(t1), "bulk toast", t1);
ok(await p.$eval("#bulk", (e) => e.hidden), "bulk hidden after");
ok(hTools === await p.$eval(".bar", (e) => e.getBoundingClientRect().height), "bar height steady");
await p.click('[data-slot="toast"][data-front] [data-slot="toast-action"]');
await p.waitForTimeout(500);

// Row menu: mark as paid + undo
const before = await p.$eval('tr[data-id="1060"] .col-status', (e) => e.textContent.trim());
await p.click('tr[data-id="1060"] [data-slot=menu-trigger]');
await p.waitForTimeout(250);
ok(await p.$eval('tr[data-id="1060"] [data-slot=menu-trigger]', (e) => e.hasAttribute("data-open")), "trigger looks open");
await p.click('tr[data-id="1060"] ui-menu-item[value="paid"]');
await p.waitForTimeout(300);
ok(await p.$eval('tr[data-id="1060"] .col-status', (e) => e.textContent.trim()) === "Paid", "marked paid", before);
await p.click('[data-slot="toast"][data-front] [data-slot="toast-action"]');
await p.waitForTimeout(200);
ok(await p.$eval('tr[data-id="1060"] .col-status', (e) => e.textContent.trim()) === "Open", "undo");

// Delete, keyboard: cancel then confirm
await p.focus('tr[data-id="1057"] [data-slot=menu-trigger]');
await p.keyboard.press("Enter"); await p.waitForTimeout(200);
await p.keyboard.press("End"); await p.keyboard.press("Enter");
await p.waitForTimeout(400);
ok((await p.textContent('ui-alert-dialog-title')) === "Delete invoice INV-1057?", "dialog title", await p.textContent('ui-alert-dialog-title'));
await p.keyboard.press("Escape"); await p.waitForTimeout(300);
ok((await rows()).includes("1057"), "escape keeps");
ok(await p.evaluate(() => document.activeElement.closest("tr")?.dataset.id) === "1057", "focus back to trigger", await p.evaluate(() => document.activeElement.outerHTML.slice(0,80)));
await p.keyboard.press("Enter"); await p.waitForTimeout(200);
await p.keyboard.press("End"); await p.keyboard.press("Enter"); await p.waitForTimeout(400);
await p.click('ui-alert-dialog-close[value="confirm"] button'); await p.waitForTimeout(400);
ok(!(await rows()).includes("1057"), "deleted");
ok(await p.evaluate(() => document.activeElement.closest("tr")?.dataset.id) === "1055", "focus to neighbour", await p.evaluate(() => document.activeElement.closest("tr")?.dataset.id));

// Send reminder
await p.click('tr[data-id="1055"] [data-slot=menu-trigger]'); await p.waitForTimeout(200);
await p.click('tr[data-id="1055"] ui-menu-item[value="remind"]'); await p.waitForTimeout(200);
ok((await p.textContent('[data-slot="toast"][data-front]')).includes("Sending a reminder"), "loading toast");
await p.waitForTimeout(1400);
ok((await p.textContent('[data-slot="toast"][data-front]')).includes("Reminder sent to Pine & Pixel"), "success toast");

// States
await p.goto(U + "?demo=empty"); await p.waitForTimeout(1500);
ok((await p.textContent("#rows")).includes("No invoices yet"), "empty state");
await p.goto(U + "?demo=error"); await p.waitForTimeout(1500);
ok((await p.textContent("#rows")).includes("Couldn't load invoices"), "error state");
await p.click("#retry"); await p.waitForTimeout(1500);
ok((await rows()).length === 14, "retry loads");
ok(await p.evaluate(() => document.activeElement.id) === "table", "focus after retry");

ok(errors.length === 0, "no errors", errors.join(" | "));
console.log(engine, `${pass}/${pass + fail}`);
await b.close();
