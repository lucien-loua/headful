import { chromium, webkit } from "playwright";
const URL0 = "http://localhost:8771/reminders/";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]].filter(([n]) => !process.argv[2] || n === process.argv[2])) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m); };
  const errors = [];
  const open = async (query = "", options = { viewport: { width: 1280, height: 800 } }) => {
    const ctx = await b.newContext(options), p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) });
    await p.goto(URL0 + query);
    if (!query.includes("slow")) await p.waitForSelector("#rows:not([aria-busy])", { state: "attached" });
    await p.waitForTimeout(200);
    return p;
  };
  const titles = (p, ul = "#rows") => p.$$eval(`${ul} .row-title`, (els) => els.map((e) => e.textContent));
  const count = (p, list) => p.textContent(`.tile[data-list="${list}"] .tile-count`);

  let p = await open();
  ok((await titles(p)).length === 4 && await count(p, "today") === "4", "four reminders for today");
  // one container: the content ends on the page's right edge, the bar's own
  const short = await p.evaluate(() => { const page = document.querySelector(".page"), r = page.getBoundingClientRect(); return r.right - parseFloat(getComputedStyle(page).paddingRight) - document.querySelector(".sheet-list").getBoundingClientRect().right });
  ok(Math.abs(short) < 1, `the content fills the page's column (${short}px short)`);

  // ticking waits, can be undone, then the row moves to Completed
  await p.getByRole("checkbox", { name: "Water the fig tree" }).click();
  await p.waitForTimeout(400);
  await p.getByRole("checkbox", { name: "Water the fig tree" }).click();
  await p.waitForTimeout(1600);
  ok((await titles(p)).includes("Water the fig tree"), "unticked in time, the row stays");
  await p.getByRole("checkbox", { name: "Water the fig tree" }).click();
  await p.waitForTimeout(1900);
  ok(!(await titles(p)).includes("Water the fig tree") && await count(p, "today") === "3", "ticked, it leaves and the count drops");
  ok((await p.textContent("#completed-count")) === "Completed (1)", "Completed (1)");
  await p.click(".completed-toggle"); await p.waitForTimeout(400);
  ok((await titles(p, "#done-rows")).includes("Water the fig tree") && await p.locator("#done-rows .row").first().isVisible(), "it is under Completed");

  // adding, and what was typed is kept after a reload, as text
  await p.fill("#add-title", "<img src=x onerror=alert(1)>"); await p.press("#add-title", "Enter"); await p.waitForTimeout(700);
  ok((await titles(p)).at(-1) === "<img src=x onerror=alert(1)>" && await p.locator("#rows img").count() === 0, "added, as text");
  ok(await p.evaluate(() => document.activeElement.id === "add-title" && document.activeElement.value === ""), "the field is ready for the next");
  await p.reload(); await p.waitForSelector("#rows:not([aria-busy])"); await p.waitForTimeout(200);
  ok((await titles(p)).length === 4 && await count(p, "today") === "4", "kept after a reload");

  // lists are addresses
  await p.click('.tile[data-list="groceries"]'); await p.waitForTimeout(200);
  ok(new URL(p.url()).searchParams.get("list") === "groceries" && (await titles(p)).includes("Oat milk") && (await p.textContent("#list-title")) === "Groceries", "groceries");
  ok(await p.getAttribute('.tile[data-list="groceries"]', "aria-current") === "page", "the tile says it is current");
  await p.goBack(); await p.waitForTimeout(200);
  ok((await p.textContent("#list-title")) === "Today", "Back returns to Today");

  // the row menu, from the keyboard: flag, delete, undo
  const before = await titles(p);
  await p.locator("#rows .row-more").first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  await p.getByRole("menuitem", { name: "Delete" }).click(); await p.waitForTimeout(700);
  ok((await titles(p)).length === before.length - 1, "deleted from the menu");
  ok(await p.evaluate(() => document.activeElement.matches(".check, #add-title")), "focus goes to the neighbour");
  await p.getByRole("button", { name: "Undo" }).click(); await p.waitForTimeout(300);
  ok(JSON.stringify(await titles(p)) === JSON.stringify(before), "Undo puts it back in its place");

  // arrows open Delete
  await p.getByRole("checkbox", { name: before[0] }).focus(); await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.activeElement.classList.contains("row-delete")), "ArrowLeft opens Delete and focuses it");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.querySelector("#rows .row").hasAttribute("data-swipe")), "Escape closes it");
  await p.context().close();

  // swipe, with a touch pointer
  p = await open("", { viewport: { width: 390, height: 844 }, hasTouch: true });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "no sideways scroll at 390");
  const swipe = (dx, steps = 8) => p.evaluate(async ([dx, steps]) => {
    const front = document.querySelector("#rows .row-front"), r = front.getBoundingClientRect();
    const at = (type, x) => front.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, clientX: x, clientY: r.top + 20 }));
    const x0 = r.right - 60;
    at("pointerdown", x0);
    for (let i = 1; i <= steps; i++) { await new Promise((f) => setTimeout(f, 30)); at("pointermove", x0 + (dx * i) / steps); }
    await new Promise((f) => setTimeout(f, 120));
    at("pointerup", x0 + dx);
  }, [dx, steps]);
  await swipe(-70); await p.waitForTimeout(600);
  const x = await p.evaluate(() => document.querySelector("#rows .row-front").getBoundingClientRect().left - document.querySelector("#rows .row").getBoundingClientRect().left);
  ok(Math.abs(x + 88) < 1.5, `a short swipe rests on Delete (${x})`);
  await swipe(60); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.querySelector("#rows .row").hasAttribute("data-swipe")), "swiped back, it closes");
  const n = (await titles(p)).length;
  await swipe(-300); await p.waitForTimeout(900);
  ok((await titles(p)).length === n - 1, "a long swipe deletes");
  await p.context().close();

  // states
  p = await open("?demo=slow");
  ok(await p.locator(".row-skeleton").count() === 3, "grey rows while loading");
  await p.waitForTimeout(2800);
  ok((await titles(p)).length === 4, "then the reminders");
  await p.context().close();
  p = await open("?demo=error");
  await p.fill("#add-title", "Ring the framer"); await p.press("#add-title", "Enter"); await p.waitForTimeout(900);
  ok((await titles(p)).includes("Ring the framer") && await p.getByRole("alert").filter({ hasText: "Not saved." }).count() === 1, "a failed save keeps the words, with Retry");
  await p.getByRole("button", { name: "Retry" }).click(); await p.waitForTimeout(900);
  ok((await titles(p)).includes("Ring the framer") && await p.locator(".row-failed").count() === 0, "Retry saves it");
  await p.context().close();
  p = await open("?demo=empty");
  ok(await p.locator("#all-done").isVisible() && await count(p, "today") === "0", "all done");
  await p.context().close();

  ok(errors.length === 0, `errors ${errors}`);
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
