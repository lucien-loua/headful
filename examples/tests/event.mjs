import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";
const BASE = "http://localhost:8771/event/";
const only = process.argv[2];

for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  if (only && only !== name) continue;
  const b = await type.launch();
  let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m) };

  // Each scenario gets its own context: a clean localStorage
  async function open(demo = "", opts = {}) {
    const ctx = await b.newContext({ viewport: { width: opts.width ?? 1280, height: 900 }, colorScheme: opts.scheme ?? "light", acceptDownloads: true });
    const p = await ctx.newPage();
    p.errors = [];
    p.on("pageerror", (e) => { p.errors.push(e.message); if (process.env.STACK) console.log("STACK", e.stack.split("\n").slice(0, 5).join(" | ")) });
    p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
    await p.goto(BASE + (demo ? `?demo=${demo}` : ""));
    await p.waitForFunction(() => !document.querySelector("#order").hidden || !document.querySelector("#sold-out").hidden || !document.querySelector("#ticket").hidden);
    return p;
  }
  const text = (p, sel) => p.$eval(sel, (e) => e.textContent.trim());
  const visible = (p, sel) => p.locator(sel).first().isVisible();
  const value = (p) => p.$eval("#quantity-input", (e) => e.value);
  const plus = (p) => p.locator("ui-number-input-increment button");
  const minus = (p) => p.locator("ui-number-input-decrement button");
  const bodyHas = (p, s, timeout = 4000) => p.waitForFunction((s) => document.body.innerText.includes(s), s, { timeout }).then(() => true, () => false);
  const dialogOpen = (p, id) => p.$eval(id, (d) => !!d.open);
  async function fillReserve(p, nameValue = "Ana Ruiz", email = "ana@example.com") {
    await p.fill('#reserve-form input[name="name"]', nameValue);
    await p.fill('#reserve-form input[name="email"]', email);
  }
  async function openReserve(p) {
    await p.click("#reserve-open");
    await p.waitForFunction(() => document.querySelector("#reserve").open);
    await p.waitForTimeout(300);
  }

  // ---------- On sale: what can be chosen ----------
  {
    const p = await open();
    ok(await p.locator("#order").isVisible() && !(await p.locator("#ticket").isVisible()) && !(await p.locator("#sold-out").isVisible()), "on sale: the order shows, not the ticket or the sold-out card");
    ok(await p.$eval("#ticket-type", (g) => g.value) === "day", "Day pass is chosen at first");
    const prices = await p.$$eval("#ticket-type .price", (els) => els.map((e) => e.textContent));
    ok(JSON.stringify(prices) === JSON.stringify(["€48", "€85", "Sold out"]), `prices ${prices}`);
    ok(await p.$eval('label[data-ticket="student"] ui-radio', (r) => r.disabled || r.hasAttribute("data-disabled") || r.getAttribute("aria-disabled") === "true"), "a sold-out kind can't be chosen");
    ok((await text(p, 'label[data-ticket="dinner"] .note')).endsWith("Only 3 left"), "a kind running low says how many are left");
    ok(await text(p, "#total-label") === "1 × Day pass" && await text(p, "#total") === "€48" && await text(p, "#reserve-open") === "Reserve 1 ticket", "one Day pass: €48, Reserve 1 ticket");
    ok(await text(p, "#limit-note") === "Four tickets at most per reservation, so more people get one.", "the limit is explained");
    ok(await minus(p).isDisabled(), "the minus button is off at 1");

    // Quantity: up to four, and the words follow
    for (let i = 0; i < 3; i++) await plus(p).click();
    await p.waitForTimeout(50);
    ok(await value(p) === "4" && await plus(p).isDisabled(), `four at most: value ${await value(p)}, plus off`);
    ok(await text(p, "#total") === "€192" && await text(p, "#reserve-open") === "Reserve 4 tickets" && await text(p, "#total-label") === "4 × Day pass", "four Day passes: €192, Reserve 4 tickets");

    // A kind with fewer left clamps the quantity
    await p.click('label[data-ticket="dinner"]');
    await p.waitForTimeout(50);
    ok(await p.$eval("#ticket-type", (g) => g.value) === "dinner", "clicking the row chooses it");
    ok(await value(p) === "3" && await plus(p).isDisabled(), `dinner clamps to the 3 left: ${await value(p)}`);
    ok(await text(p, "#total") === "€255" && await text(p, "#limit-note") === "Only 3 tickets left of this kind.", "3 × dinner: €255, and why it stops at 3");

    // The sold-out row does nothing
    await p.click('label[data-ticket="student"]', { force: true });
    await p.waitForTimeout(50);
    ok(await p.$eval("#ticket-type", (g) => g.value) === "dinner", "clicking a sold-out row keeps the choice");

    // Keyboard on the number: arrows step
    await p.focus("#quantity-input"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(50);
    ok(await value(p) === "2" && await text(p, "#total") === "€170", "ArrowDown takes one off, the total follows");
    // Keyboard on the radios: arrows move to the next kind that is left
    await p.click('label[data-ticket="dinner"]');
    await p.keyboard.press("ArrowUp"); await p.waitForTimeout(50);
    ok(await p.$eval("#ticket-type", (g) => g.value) === "day", "ArrowUp in the radios picks Day pass");
    ok(p.errors.length === 0, `scenario 1: no errors: ${p.errors}`);
    await p.context().close();
  }

  // ---------- Reserving, the ticket, reload, calendar, cancelling ----------
  {
    const p = await open();
    await p.click('label[data-ticket="dinner"]');
    await plus(p).click(); await p.waitForTimeout(50);
    await openReserve(p);
    ok(await text(p, "#reserve-title") === "Reserve 2 × Day and dinner" && await text(p, "#reserve-send-label") === "Reserve 2 tickets", "the dialog names what is being reserved");

    // Empty: both errors, focus on the first field, nothing sent
    await p.click("#reserve-send button");
    await p.waitForTimeout(200);
    ok(await visible(p, 'ui-field[name="name"] ui-field-error[match="valueMissing"]') && await visible(p, '#reserve-form ui-field[name="email"] ui-field-error[match="valueMissing"]'), "empty: each field says what it needs");
    ok(await p.evaluate(() => document.activeElement?.name) === "name", "empty: focus goes to the first field");
    ok(await dialogOpen(p, "#reserve"), "empty: the dialog stays open");

    // A wrong email
    await fillReserve(p, "Ana Ruiz", "ana@");
    await p.click("#reserve-send button");
    await p.waitForTimeout(200);
    ok(await visible(p, '#reserve-form ui-field[name="email"] ui-field-error[match="typeMismatch"]'), "a wrong email says what an email looks like");
    ok(!(await visible(p, 'ui-field[name="name"] ui-field-error[match="valueMissing"]')), "the name's error goes once it is filled");

    // Valid: the button waits, then the ticket
    await fillReserve(p);
    await p.click("#reserve-send button");
    await p.waitForTimeout(100);
    ok(await p.$eval("#reserve-send button", (b) => b.getAttribute("aria-busy") === "true" || b.hasAttribute("data-pending") || b.closest("ui-button").hasAttribute("data-pending")), "the button waits on the request");
    await p.waitForFunction(() => !document.querySelector("#ticket").hidden, null, { timeout: 5000 });
    await p.waitForTimeout(500);
    ok(!(await dialogOpen(p, "#reserve")), "the dialog closes");
    ok(!(await p.locator("#order").isVisible()), "the order gives way to the ticket");
    ok(await text(p, "#ticket-name") === "Ana Ruiz" && await text(p, "#ticket-type-out") === "2 × Day and dinner" && await text(p, "#ticket-due") === "€170", "the ticket shows the name, the kind and what to pay");
    const code = await text(p, "#ticket-code");
    ok(/^TWD-[A-HJ-NP-Z2-9]{4}$/.test(code), `a code with no 0, O, 1 or I: ${code}`);
    ok(await p.$eval("#barcode", (s) => s.querySelectorAll("rect").length > 20 && s.getAttribute("aria-hidden") === "true"), "a decorative barcode, hidden from screen readers");
    ok(await p.evaluate(() => document.activeElement?.id) === "ticket-title", "focus moves to the ticket");
    ok(await bodyHas(p, "Reserved. Your tickets are on the way to ana@example.com"), "a toast says where the tickets went");
    ok(await p.$eval("#reserve-form", (f) => f.querySelector('input[name="name"]').value === ""), "the form is empty for next time");

    // Reload: the ticket stays
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#ticket").hidden || !document.querySelector("#order").hidden);
    ok(await p.locator("#ticket").isVisible() && await text(p, "#ticket-code") === code, "after a reload, the same ticket");

    // Calendar file
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }), p.click("#ticket-calendar")]);
    const ics = readFileSync(await dl.path(), "utf8");
    ok(dl.suggestedFilename() === "tidewater-day.ics", `calendar file name ${dl.suggestedFilename()}`);
    ok(ics.startsWith("BEGIN:VCALENDAR") && ics.includes("DTSTART:20270313T093000Z") && ics.includes("DTEND:20270313T180000Z") && ics.includes("\r\n"), "a calendar file every calendar opens, at Lisbon time");

    // Cancel: Keep tickets changes nothing
    await p.click("#cancel-open");
    await p.waitForFunction(() => document.querySelector("#cancel").open); await p.waitForTimeout(300);
    ok(await text(p, "#cancel-text") === "2 tickets go back on sale for someone else. You can reserve again while some are left.", "the dialog says what cancelling does");
    await p.getByRole("button", { name: "Keep tickets" }).click();
    await p.waitForTimeout(400);
    ok(!(await dialogOpen(p, "#cancel")) && await p.locator("#ticket").isVisible(), "Keep tickets closes and keeps them");
    ok(await p.evaluate(() => document.activeElement?.id) === "cancel-open", "focus returns to the cancel button");

    // Cancel for real
    await p.click("#cancel-open");
    await p.waitForFunction(() => document.querySelector("#cancel").open); await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Cancel tickets" }).click();
    const back = await p.waitForFunction(() => !document.querySelector("#order").hidden, null, { timeout: 5000 }).then(() => true, () => false);
    if (!back) console.log("DEBUG", name, await p.evaluate(() => JSON.stringify({ open: document.querySelector("#cancel").open, err: document.querySelector("#cancel-error").textContent, ticketHidden: document.querySelector("#ticket").hidden, orderHidden: document.querySelector("#order").hidden, stored: localStorage.getItem("examples:event-reservation"), vt: !!document.activeViewTransition })), p.errors);
    ok(back, "cancelling brings the order back");
    await p.waitForTimeout(500);
    ok(!(await p.locator("#ticket").isVisible()) && !(await p.locator("#ticket-actions").isVisible()), "the ticket goes");
    ok(await p.$eval("#ticket-type", (g) => g.value) === "dinner", "the cancelled kind is chosen again");
    ok((await text(p, 'label[data-ticket="dinner"] .note')).endsWith("Only 3 left"), "the tickets are back in stock");
    ok(await p.evaluate(() => document.activeElement?.id) === "reserve-open", "focus goes to the reserve button");
    ok(await bodyHas(p, "2 tickets cancelled"), "a toast confirms");
    ok(await p.evaluate(() => localStorage.getItem("examples:event-reservation")) === null, "nothing left in storage");
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#order").hidden);
    ok(!(await p.locator("#ticket").isVisible()), "after a reload, still no ticket");
    ok(p.errors.length === 0, `scenario 2: no errors: ${p.errors}`);
    await p.context().close();
  }

  // ---------- Keyboard: open with Enter, Escape returns focus ----------
  {
    const p = await open();
    await p.focus("#reserve-open"); await p.keyboard.press("Enter");
    await p.waitForFunction(() => document.querySelector("#reserve").open); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.activeElement?.closest("ui-dialog-content")), "Enter opens the dialog and focus goes inside");
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    ok(!(await dialogOpen(p, "#reserve")) && await p.evaluate(() => document.activeElement?.id) === "reserve-open", "Escape closes and focus returns to the button");
    // Enter in the email field submits the dialog's form
    await openReserve(p);
    await p.fill('#reserve-form input[name="name"]', "Ana Ruiz");
    await p.fill('#reserve-form input[name="email"]', "ana@example.com");
    await p.press('#reserve-form input[name="email"]', "Enter");
    const reserved = await p.waitForFunction(() => !document.querySelector("#ticket").hidden, null, { timeout: 5000 }).then(() => true, () => false);
    ok(reserved, "Enter in the last field reserves");
    await p.context().close();
  }

  // ---------- Almost gone ----------
  {
    const p = await open("almost");
    const prices = await p.$$eval("#ticket-type .price", (els) => els.map((e) => e.textContent));
    ok(JSON.stringify(prices) === JSON.stringify(["€48", "Sold out", "Sold out"]), `almost: ${prices}`);
    ok((await text(p, 'label[data-ticket="day"] .note')).endsWith("Only 1 left"), "almost: Only 1 left");
    ok(await value(p) === "1" && await plus(p).isDisabled() && await minus(p).isDisabled(), "almost: one ticket, both buttons off");
    ok(await text(p, "#limit-note") === "Only 1 ticket left of this kind.", "almost: the note says why");
    await p.context().close();
  }

  // ---------- Sold out, and the waiting list ----------
  {
    const p = await open("soldout");
    ok(!(await p.locator("#order").isVisible()) && await p.locator("#sold-out").isVisible(), "sold out: the waiting list replaces the order");
    for (const width of [1280, 375]) {
      await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(100);
      const g = await p.evaluate(() => { const i = document.querySelector('#waitlist input').getBoundingClientRect(), btn = document.querySelector("#waitlist-send button").getBoundingClientRect(); return { iTop: i.top, iBottom: i.bottom, bTop: btn.top, bBottom: btn.bottom, below: btn.top >= i.bottom } });
      ok(width < 520 ? g.below : Math.abs(g.bTop - g.iTop) < 1 && Math.abs(g.bBottom - g.iBottom) < 1, `${width}: Tell me sits level with the input, or under it on a phone ${JSON.stringify(g)}`);
    }
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.click("#waitlist-send button"); await p.waitForTimeout(200);
    ok(await visible(p, '#waitlist ui-field-error[match="valueMissing"]'), "waitlist empty: asks for an email");
    await p.fill('#waitlist input[name="email"]', "ana@"); await p.click("#waitlist-send button"); await p.waitForTimeout(200);
    ok(await visible(p, '#waitlist ui-field-error[match="typeMismatch"]'), "waitlist wrong email: says what one looks like");
    await p.fill('#waitlist input[name="email"]', "ana@example.com"); await p.click("#waitlist-send button");
    ok(await bodyHas(p, "Done. We’ll write to ana@example.com if a ticket comes back on sale."), "waitlist: a confirmation with the email");
    ok(!(await p.locator("#waitlist").isVisible()), "waitlist: the form goes");
    ok(await p.$eval("#waitlist-done", (e) => e.getAttribute("role")) === "status", "the confirmation is announced");
    ok(p.errors.length === 0, `scenario 3: no errors: ${p.errors}`);
    await p.context().close();
  }

  // ---------- Fails once: nothing is lost, the retry works ----------
  {
    const p = await open("fail");
    await openReserve(p);
    await fillReserve(p);
    await p.click("#reserve-send button");
    const failed = await p.waitForFunction(() => document.querySelector("#reserve-error").textContent.length > 0, null, { timeout: 4000 }).then(() => true, () => false);
    ok(failed && (await text(p, "#reserve-error")).startsWith("Couldn’t reserve"), "fail: the dialog says it couldn't reserve");
    ok(await dialogOpen(p, "#reserve") && await p.inputValue('#reserve-form input[name="email"]') === "ana@example.com", "fail: the dialog stays, with what was typed");
    ok(await p.$eval("#reserve-error", (e) => e.getAttribute("role")) === "alert", "the error is announced");
    await p.click("#reserve-send button");
    await p.waitForFunction(() => !document.querySelector("#ticket").hidden, null, { timeout: 5000 });
    ok(true, "fail: the retry reserves");
    await p.waitForTimeout(500);
    await p.click("#cancel-open");
    await p.waitForFunction(() => document.querySelector("#cancel").open); await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Cancel tickets" }).click();
    const cancelFailed = await p.waitForFunction(() => document.querySelector("#cancel-error").textContent.length > 0, null, { timeout: 4000 }).then(() => true, () => false);
    ok(cancelFailed && await dialogOpen(p, "#cancel") && await p.locator("#ticket").isVisible(), "fail: cancelling fails once, the dialog stays and the ticket too");
    await p.getByRole("button", { name: "Cancel tickets" }).click();
    const cancelledOk = await p.waitForFunction(() => !document.querySelector("#order").hidden, null, { timeout: 5000 }).then(() => true, () => false);
    ok(cancelledOk, "fail: the retry cancels");
    ok(p.errors.length === 0, `scenario 4: no errors: ${p.errors}`);
    await p.context().close();
  }

  // ---------- Slow: the spinner waits 300ms, the dialog waits for the answer ----------
  {
    const p = await open("slow");
    await openReserve(p);
    await fillReserve(p);
    await p.click("#reserve-send button");
    await p.waitForTimeout(100);
    const early = await p.$eval('#reserve-send [data-show="pending"]', (e) => getComputedStyle(e).visibility === "hidden" || getComputedStyle(e).opacity === "0");
    await p.waitForTimeout(500);
    const later = await p.$eval('#reserve-send [data-show="pending"]', (e) => getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).opacity !== "0");
    ok(early && later, `slow: no spinner at 100ms, a spinner at 600ms (${early}, ${later})`);
    ok(await dialogOpen(p, "#reserve") && !(await p.locator("#ticket").isVisible()), "slow: still waiting at 600ms");
    const done = await p.waitForFunction(() => !document.querySelector("#ticket").hidden, null, { timeout: 6000 }).then(() => true, () => false);
    ok(done, "slow: the ticket arrives");
    await p.context().close();
  }

  // ---------- Widths and themes ----------
  for (const [width, scheme] of [[375, "dark"], [375, "light"], [768, "light"], [1280, "dark"]]) {
    const p = await open("", { width, scheme });
    const tag = `${width} ${scheme}`;
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no sideways scroll`);
    ok(await p.evaluate(() => document.documentElement.classList.contains("dark")) === (scheme === "dark"), `${tag}: theme`);
    const foot = await p.evaluate(() => { const f = document.querySelector(".order-foot").getBoundingClientRect(), btn = document.querySelector("#reserve-open").getBoundingClientRect(); return { inside: btn.right <= f.right + 0.5 && btn.left >= f.left - 0.5, h: btn.height } });
    ok(foot.inside && foot.h >= 40, `${tag}: the reserve button fits its card and is 40px tall ${JSON.stringify(foot)}`);
    const two = await p.evaluate(() => { const s = document.querySelector("#tickets"); const head = s.querySelector("h2").getBoundingClientRect(), group = document.querySelector("#ticket-type").getBoundingClientRect(); return group.left > head.right });
    ok(two === (width >= 900), `${tag}: the section head sits beside its content only from 900px`);
    // Reserve, then look at the ticket
    await openReserve(p);
    const dlg = await p.evaluate(() => { const c = document.querySelector("#reserve ui-dialog-content").getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.bottom <= innerHeight });
    ok(dlg, `${tag}: the dialog fits the window`);
    await fillReserve(p); await p.click("#reserve-send button");
    await p.waitForFunction(() => !document.querySelector("#ticket").hidden, null, { timeout: 5000 }); await p.waitForTimeout(600);
    const t = await p.evaluate(() => { const card = document.querySelector(".ticket-card").getBoundingClientRect(), main = document.querySelector(".ticket-main").getBoundingClientRect(), stub = document.querySelector(".ticket-stub").getBoundingClientRect(); return { stacked: stub.top >= main.bottom - 1, fits: card.right <= innerWidth && card.left >= 0 } });
    ok(t.fits && t.stacked === (width < 520), `${tag}: the ticket fits, the stub goes under the details on a phone ${JSON.stringify(t)}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no sideways scroll with the ticket`);
    await p.screenshot({ path: `tests/shots/event-${width}-${scheme}-${name}.png`, fullPage: true });
    ok(p.errors.length === 0, `${tag}: no errors ${p.errors}`);
    await p.context().close();
  }

  // ---------- Links ----------
  {
    const p = await open();
    const dir = await p.$eval('a[href*="openstreetmap"]', (a) => ({ href: a.href, rel: a.rel, target: a.target }));
    ok(dir.href.startsWith("https://www.openstreetmap.org/") && (!dir.target || dir.rel.includes("noopener")), `directions link ${JSON.stringify(dir)}`);
    await p.click('a[href="#tickets"]'); await p.waitForTimeout(600);
    const land = await p.evaluate(() => { const r = document.querySelector("#tickets").getBoundingClientRect(), bar = document.querySelector(".topbar").getBoundingClientRect().bottom; return { top: r.top, bar, atEnd: Math.abs(scrollY - (document.documentElement.scrollHeight - innerHeight)) < 2 } });
    ok(land.top >= land.bar - 1 && (land.top < 200 || land.atEnd), `Get a ticket scrolls to the tickets, below the bar ${JSON.stringify(land)}`);
    await p.context().close();
  }

  console.log(name, `${pass}/${pass + fail}`);
  await b.close();
}
