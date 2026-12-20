import { chromium, webkit } from "playwright";
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const b = await engine.launch();
let pass = 0, fail = 0;
const ok = (c, n, x = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", n, x); };
const U = "http://localhost:8771/invoices/";
const errors = [];
{
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(U); await p.waitForTimeout(1500);
  ok(await p.$eval(".sort-select .select-trigger", (e) => getComputedStyle(e).display) === "none", "no sort control when headers sort");
  await p.click('[data-open-invoice="1057"]'); await p.waitForTimeout(400);
  ok(new URL(p.url()).searchParams.get("invoice") === "1057", "invoice in url");
  ok((await p.textContent("ui-dialog-title")) === "Invoice INV-1057", "detail title");
  ok((await p.textContent("#detail-list")).includes("Issued"), "issued kept in detail");
  ok(await p.title() === "Invoice INV-1057 · Invoices", "document title", await p.title());
  ok(await p.$eval('[data-slot="dialog-content"]', (e) => e.dataset.presentation) === "dialog", "dialog on desktop");
  await p.goBack(); await p.waitForTimeout(400);
  ok(!(await p.$eval("#detail", (e) => e.open)), "back closes");
  ok(await p.evaluate(() => document.activeElement.dataset.openInvoice) === "1057", "focus back on name", await p.evaluate(() => document.activeElement.outerHTML.slice(0, 60)));
  await p.goForward(); await p.waitForTimeout(400);
  ok(await p.$eval("#detail", (e) => e.open), "forward reopens");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok(!new URL(p.url()).searchParams.has("invoice"), "escape clears url", p.url());
  await p.click('[data-open-invoice="1057"]'); await p.waitForTimeout(400);
  await p.click('[data-act="paid"]'); await p.waitForTimeout(700);
  ok(await p.$eval('tr[data-id="1057"] .col-status', (e) => e.textContent.trim()) === "Paid", "paid from detail");
  ok(await p.evaluate(() => document.activeElement.dataset.openInvoice) === "1057", "focus on name after action", await p.evaluate(() => document.activeElement.outerHTML.slice(0, 60)));
  ok(!new URL(p.url()).searchParams.has("invoice"), "url clean after action");
  // deep link
  await p.goto(U + "?invoice=1055"); await p.waitForTimeout(1500);
  ok(await p.$eval("#detail", (e) => e.open) && (await p.textContent("ui-dialog-title")) === "Invoice INV-1055", "deep link opens");
  await p.click('ui-dialog-close button'); await p.waitForTimeout(500);
  ok(!new URL(p.url()).searchParams.has("invoice"), "closing deep link cleans url");
  // sort control at tablet width
  await p.setViewportSize({ width: 800, height: 900 }); await p.waitForTimeout(200);
  ok(await p.$eval(".sort-select .select-trigger", (e) => getComputedStyle(e).display) === "flex", "sort control shows");
  ok((await p.textContent(".sort-select .select-trigger")).includes("Issued, newest first"), "sort shows current");
  await p.click(".sort-select .select-trigger"); await p.waitForTimeout(300);
  await p.click('ui-select-item[value="due:asc"]'); await p.waitForTimeout(300);
  const ids = await p.$$eval("#rows tr[data-id]", (t) => t.map((r) => r.dataset.id));
  ok(ids[0] === "1048" && new URL(p.url()).searchParams.get("sort") === "due", "sorted by due asc", ids[0] + " " + p.url());
  await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(200);
  ok(await p.$eval('th[data-sort="due"]', (t) => t.getAttribute("aria-sort")) === "ascending", "header agrees");
  await p.click('th[data-sort="amount"] button'); await p.waitForTimeout(100);
  ok((await p.textContent(".sort-select .select-trigger")).includes("Amount, smallest first"), "select follows header, first press ascending", await p.textContent(".sort-select .select-trigger"));
  await p.close();
}
{
  const ctx = await b.newContext({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: engine === chromium, deviceScaleFactor: 2, colorScheme: "dark" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(U); await p.waitForTimeout(1500);
  const meta = await p.$eval('tr[data-id="1057"] .row-meta', (e) => e.innerText);
  ok(/11 days late/.test(meta) && /INV-1057/.test(meta), "phone line keeps the date", meta);
  ok((await p.$eval('tr[data-id="1061"] .row-meta', (e) => e.innerText)).includes("Due"), "due on phone");
  await p.tap('[data-open-invoice="1057"]'); await p.waitForTimeout(700);
  ok(await p.$eval('[data-slot="dialog-content"]', (e) => e.dataset.presentation) === "sheet", "sheet on touch phone", await p.$eval('[data-slot="dialog-content"]', (e) => e.dataset.presentation));
  const box = await p.$eval('[data-slot="dialog-content"]', (e) => { const r = e.getBoundingClientRect(); return [r.left, r.width, Math.round(r.bottom)]; });
  ok(box[0] === 0 && box[1] === 375 && box[2] === 760, "sheet at the bottom, full width", box.join());
  await p.screenshot({ path: "tests/shots/invoice-detail-sheet.png" });
  await p.goBack(); await p.waitForTimeout(700);
  ok(!(await p.$eval("#detail", (e) => e.open)), "back closes sheet");
  await ctx.close();
}
ok(!errors.length, "no errors", errors.join("|"));
console.log(engine.name(), `${pass}/${pass + fail}`);
await b.close();
