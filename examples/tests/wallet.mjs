import { chromium, webkit } from "playwright";
const URL0 = "http://localhost:8771/wallet/";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]].filter(([n]) => !process.argv[2] || n === process.argv[2])) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m); };
  const errors = [];
  const open = async (query = "", options = { viewport: { width: 1280, height: 800 } }) => {
    const ctx = await b.newContext(options), p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) });
    await p.goto(URL0 + query); await p.waitForFunction(() => customElements.get("ui-switch"));
    await p.waitForTimeout(700);
    return p;
  };
  const card = (id) => `.pay-card[data-card="${id}"]`;
  const top = (p, id) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().top - document.querySelector("#stack").getBoundingClientRect().top, card(id));

  let p = await open();
  ok(await p.locator(".pay-card").count() === 4 && await p.locator("#detail").isHidden(), "four cards, none out");
  ok(Math.abs(await top(p, "kiln") - 144) < 1, "each card shows 72px of the one above");
  await p.click(card("kiln"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);
  ok(new URL(p.url()).searchParams.get("card") === "kiln" && await p.locator("#detail").isVisible(), "the card is in the address, its detail shows");
  ok(Math.abs(await top(p, "kiln")) < 1, `it rises to the top (${await top(p, "kiln")})`);
  ok(await p.evaluate(() => document.activeElement.id === "detail-title" && document.title === "Kiln Coffee · Wallet"), "focus and title follow");
  ok(await p.locator(".stamps li[data-full]").count() === 7, "seven stamps");
  // one container: the content ends on the page's right edge, the bar's own
  const short = await p.evaluate(() => { const page = document.querySelector(".page"), r = page.getBoundingClientRect(); return r.right - parseFloat(getComputedStyle(page).paddingRight) - document.querySelector("#detail").getBoundingClientRect().right });
  ok(Math.abs(short) < 1, `the content fills the page's column (${short}px short)`);
  ok(await p.evaluate(() => [...document.querySelectorAll(".pay-card")].every((a) => a.tabIndex === 0 && !a.hasAttribute("aria-hidden"))), "the cards at the bottom can be reached and are named");
  // the others go to the bottom of the window, whole, under nothing the detail needs
  const others = await p.evaluate(() => [...document.querySelectorAll(".stack > li:not([data-chosen])")].map((li) => { const r = li.getBoundingClientRect(); return [innerHeight - r.top, r.height / r.width] }));
  ok(others.length === 3 && others.every(([showing, shape]) => showing >= 30 && showing <= 62 && Math.abs(shape - 1 / 1.586) < 0.01), `three cards peek at the bottom, not squashed ${JSON.stringify(others)}`);
  ok(Math.abs(others[0][0] - 60) < 1 && Math.abs(others[2][0] - 32) < 1, "in their order, one over the other");
  await p.keyboard.press("Escape"); await p.waitForTimeout(900);
  ok(!new URL(p.url()).searchParams.has("card") && await p.locator("#detail").isHidden(), "Escape puts it back");
  ok(await p.evaluate(() => document.activeElement.dataset.card === "kiln"), "focus back on the card");

  // keyboard, Done, Back
  await p.focus(card("meridian")); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  ok((await p.textContent("#balance")) === "€2,408.60" && await p.locator("#history li").count() === 6, "balance and history");
  await p.click("#done"); await p.waitForTimeout(900);
  ok(await p.locator("#detail").isHidden(), "Done puts it back");
  await p.goForward(); await p.waitForTimeout(900);
  ok(await p.locator("#detail").isVisible(), "Forward takes it out again");

  // pressed again mid-flight, a card turns round from where it is
  await p.click("#done"); await p.waitForTimeout(900);
  const tops = () => p.evaluate(() => [...document.querySelectorAll(".stack > li")].map((li) => li.getBoundingClientRect().top));
  await p.click(card("meridian"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(120);
  const jump = await p.evaluate(() => new Promise((resolve) => {
    const read = () => [...document.querySelectorAll(".stack > li")].map((li) => li.getBoundingClientRect().top);
    const before = read();
    document.querySelector("#done").click();
    addEventListener("popstate", () => resolve(Math.max(...read().map((y, i) => Math.abs(y - before[i])))), { once: true });
  }));
  ok(jump < 40, `no jump when it turns round (${jump}px)`);
  await p.waitForTimeout(900);
  const closed = await tops();
  ok(closed.every((y, i) => Math.abs(y - closed[0] - 72 * i) < 1), `the stack is whole again ${closed}`);
  ok(await p.evaluate(() => [...document.querySelectorAll(".stack > li")].every((li) => li.getAnimations().length === 0 || li.getAnimations().every((a) => a.playState === "finished"))), "and at rest");
  await p.click(card("meridian"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);

  // a card at the bottom comes out in place of the one on top
  const strip = async (id) => { const r = await p.locator(card(id)).boundingBox(); return p.mouse.click(r.x + r.width / 2, r.y + 8) };
  await strip("harbour"); await p.waitForTimeout(900);
  ok(new URL(p.url()).searchParams.get("card") === "harbour" && (await p.textContent("#detail-title")) === "Harbour Line" && (await p.textContent("#balance")).startsWith("€"), "its detail shows");
  ok(Math.abs(await top(p, "harbour")) < 1 && (await p.evaluate(() => document.querySelectorAll(".stack > li[data-chosen]").length)) === 1, "it is on top, the other is back at the bottom");
  await p.focus(card("kiln")); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  ok((await p.textContent("#detail-title")) === "Kiln Coffee", "from the keyboard too");
  await p.goBack(); await p.waitForTimeout(900);
  ok(!new URL(p.url()).searchParams.has("card") && await p.locator("#detail").isHidden(), "one Back returns to the stack");
  await p.click(card("meridian"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);
  await p.click(card("meridian"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);
  ok(await p.locator("#detail").isHidden(), "the card on top goes back when pressed");
  await p.click(card("meridian"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);

  // freeze
  await p.click("#freeze"); await p.waitForTimeout(900);
  ok(await p.getAttribute(card("meridian"), "data-frozen") !== null, "frozen");
  await p.reload(); await p.waitForTimeout(1200);
  ok(await p.getAttribute(card("meridian"), "data-frozen") !== null && await p.evaluate(() => document.querySelector("#freeze").hasAttribute("data-checked")), "still frozen after a reload, at its own address");

  // top up
  await p.goto(URL0 + "?card=harbour"); await p.waitForTimeout(900);
  await p.click("#top-up"); await p.click("#top-up", { force: true }); await p.waitForTimeout(1000);
  ok((await p.textContent("#balance")) === "€24.20" && (await p.textContent(`${card("harbour")} .pay-figure`)) === "€24.20", "€10 added once, on both");
  await p.click("#done"); await p.waitForTimeout(600);
  ok(new URL(p.url()).searchParams.get("card") === null, "Done works when the address was opened directly");
  await p.goto(URL0 + "?card=nothing"); await p.waitForTimeout(500);
  ok(await p.locator("#detail").isHidden(), "an unknown card shows the stack");
  await p.context().close();

  p = await open("", { viewport: { width: 375, height: 700 }, hasTouch: true });
  await p.tap(card("tidewater")); await p.waitForTimeout(900);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "no sideways scroll at 375");
  ok(await p.locator("#code").isVisible(), "the ticket shows its code");
  await p.context().close();

  p = await open("", { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await p.click(card("kiln"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(50);
  ok(await p.evaluate(() => [...document.querySelectorAll(".stack > li")].every((li) => li.getAnimations().length === 0)) && Math.abs(await top(p, "kiln")) < 1, "reduced motion: the cards are in their places at once");
  await p.context().close();

  // at every width the content runs from one edge of the page's column to the other
  for (const width of [390, 500, 700, 1280]) {
    p = await open("", { viewport: { width, height: 750 } });
    const short = () => p.evaluate(() => {
      const page = document.querySelector(".page"), r = page.getBoundingClientRect(), cs = getComputedStyle(page);
      const left = r.left + parseFloat(cs.paddingLeft), right = r.right - parseFloat(cs.paddingRight);
      const card = document.querySelector(".stack > li[data-chosen], .stack:not([data-open]) > li").getBoundingClientRect(), detail = document.querySelector("#detail").getBoundingClientRect();
      return [card.left - left, detail.width ? right - detail.right : right - (innerWidth < 600 ? card.right : right)];
    });
    ok((await short()).every((v) => Math.abs(v) < 1), `${width} closed fills the column ${await short()}`);
    await p.click(card("harbour"), { position: { x: 40, y: 30 } }); await p.waitForTimeout(900);
    ok((await short()).every((v) => Math.abs(v) < 1), `${width} open fills the column ${await short()}`);
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${width} no sideways scroll`);
    await p.screenshot({ path: `tests/shots/wallet-${width}.png` });
    await p.context().close();
  }

  p = await open("?demo=slow&card=meridian");
  ok(await p.locator(".history-loading").isVisible(), "grey lines while loading");
  await p.waitForTimeout(2400);
  ok(await p.locator("#history li").count() === 6, "then the history");
  await p.context().close();
  p = await open("?demo=error&card=meridian");
  ok(await p.getByRole("alert").filter({ hasText: "Couldn’t load" }).count() === 1, "the history fails in place");
  await p.getByRole("button", { name: "Try again" }).click(); await p.waitForTimeout(900);
  ok(await p.locator("#history li").count() === 6, "Try again loads it");
  await p.click("#freeze"); await p.waitForTimeout(1000);
  ok(await p.getAttribute(card("meridian"), "data-frozen") === null && !(await p.evaluate(() => document.querySelector("#freeze").hasAttribute("data-checked"))), "a failed freeze rolls back");
  ok(await p.getByText("It is still active.").count() > 0, "and says so");
  await p.context().close();
  p = await open("?demo=empty&card=meridian");
  ok(await p.getByText("Nothing paid with this card yet.").isVisible(), "a new card");
  await p.context().close();

  ok(errors.length === 0, `errors ${errors}`);
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
