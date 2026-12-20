import { chromium, webkit } from "playwright";
const U = "http://localhost:8771/invoices/";
for (const e of [chromium, webkit]) {
  const b = await e.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
  const errors = []; p.on("pageerror", (x) => errors.push(x.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  let pass = 0, fail = 0; const ok = (c, n, x = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", e.name(), n, x) };
  await p.goto(U); await p.waitForSelector("#rows tr[data-id]"); await p.waitForTimeout(300);
  const ids = await p.$$eval("#rows tr[data-id]", (t) => t.map((r) => r.dataset.id));
  const at = () => p.evaluate(() => document.activeElement.closest("#rows tr[data-id]")?.dataset.id ?? document.activeElement.id ?? document.activeElement.localName);
  const sel = () => p.evaluate(() => (document.getElementById("selection").value ?? []).slice().sort().join(","));
  const count = () => p.evaluate(() => (document.getElementById("selection").value ?? []).length);
  const isOpen = (id) => p.evaluate((id) => document.getElementById(id).open, id);
  const s = (...a) => a.slice().sort().join(",");

  ok(await p.isVisible(".search-kbd"), "the / hint shows in the empty search field");
  await p.keyboard.press("j"); ok(await at() === ids[0], "J from the page focuses the first invoice", await at());
  ok(await p.evaluate(() => document.activeElement.matches("[data-open-invoice]")), "on its name link");
  ok(await p.evaluate(() => getComputedStyle(document.activeElement.closest("tr").querySelector("td.col-due")).backgroundColor) !== await p.evaluate(() => getComputedStyle(document.querySelectorAll("#rows tr[data-id]")[3].querySelector("td.col-due")).backgroundColor), "the focused row is tinted");
  await p.keyboard.press("j"); await p.keyboard.press("ArrowDown"); ok(await at() === ids[2], "J and Down move down", await at());
  await p.keyboard.press("k"); ok(await at() === ids[1], "K moves up", await at());
  const y0 = await p.evaluate(() => scrollY);
  await p.keyboard.press("Space"); ok(await sel() === ids[1] && await p.evaluate(() => scrollY) === y0, "Space on a row selects it, the page doesn't scroll", await sel());
  await p.keyboard.press("Shift+ArrowDown"); await p.keyboard.press("Shift+ArrowDown");
  ok(await sel() === s(ids[1], ids[2], ids[3]) && await at() === ids[3], "Shift+Down extends the range from the anchor", await sel());
  await p.keyboard.press("Shift+ArrowUp"); ok(await sel() === s(ids[1], ids[2]), "Shift+Up shrinks it", await sel());
  ok((await p.textContent("#bulk-count")).trim() === "2 selected", "the bulk bar counts", await p.textContent("#bulk-count"));
  await p.keyboard.press("j"); await p.keyboard.press("j"); await p.keyboard.press("x");
  ok(await sel() === s(ids[1], ids[2], ids[4]), "X adds one more", await sel());
  await p.keyboard.press("Escape"); ok(await count() === 0, "Escape clears the selection");
  await p.keyboard.press("Meta+a"); ok(await count() === ids.length, "Cmd-A in the table selects every invoice shown", await count());
  await p.keyboard.press("Meta+a"); ok(await count() === 0, "and again clears them");
  await p.focus(`#rows tr[data-id="${ids[0]}"] ui-checkbox`); await p.keyboard.press("Space");
  ok(await sel() === ids[0], "Space on a box toggles it once", await sel());
  await p.keyboard.press("j"); ok(await p.evaluate(() => document.activeElement.localName) === "ui-checkbox" && await at() === ids[1], "moving keeps the column", await at());
  await p.keyboard.press("Shift+j"); ok(await sel() === s(ids[0], ids[1], ids[2]), "Shift+J extends from the box", await sel());
  await p.keyboard.press("Escape");
  await p.focus(`#rows tr[data-id="${ids[0]}"] .col-menu .btn`); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.querySelector("#rows ui-menu-content:not([hidden])")), "Down on a menu button still opens its menu");
  await p.keyboard.press("j"); ok(await p.evaluate(() => !!document.querySelector("#rows ui-menu-content:not([hidden])")), "keys stay with the open menu");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.keyboard.press("Slash"); ok(await at() === "search" && await p.inputValue("#search") === "", "/ goes to the search field, typing nothing", await at());
  ok(!(await p.isVisible(".search-kbd")), "the hint leaves once the field has focus");
  await p.keyboard.type("jx"); ok(await p.inputValue("#search") === "jx" && await count() === 0, "letters in the field are text", await p.inputValue("#search"));
  await p.keyboard.press("Escape"); ok(await p.inputValue("#search") === "", "Escape in the field clears it");
  await p.click("h1"); await p.keyboard.press("Shift+Slash"); await p.waitForTimeout(400);
  ok(await isOpen("shortcuts"), "? shows the shortcuts");
  const list = (await p.textContent("#shortcut-list")).replace(/[\u2066-\u2069]/g, "");
  ok(/Rows.*Selection.*Page/s.test(list) && list.includes("⌘-click") && list.includes("Esc"), "the list has its groups and platform keys", list.slice(0, 120));
  await p.screenshot({ path: `tests/shots/shortcuts-${e.name()}.png` });
  await p.keyboard.press("j"); ok(await isOpen("shortcuts") && !(await at()).match(/^\d+$/), "keys don't reach the page behind it");
  await p.keyboard.press("Escape"); await p.waitForTimeout(450); ok(!(await isOpen("shortcuts")), "Escape closes it");
  await p.click("#shortcuts-open"); await p.waitForTimeout(400); ok(await isOpen("shortcuts"), "the footer button opens it too");
  await p.keyboard.press("Escape"); await p.waitForTimeout(450);
  ok(await p.evaluate(() => document.activeElement.id) === "shortcuts-open", "focus returns to the button", await p.evaluate(() => document.activeElement.id));

  await p.evaluate(() => scrollTo(0, 0)); await p.keyboard.press("j"); await p.keyboard.press("x"); await p.keyboard.press("j"); await p.waitForTimeout(150);
  await p.screenshot({ path: `tests/shots/keys-${e.name()}.png`, clip: { x: 0, y: 260, width: 1280, height: 330 } });
  await p.keyboard.press("Escape"); await p.click("h1");
  // Pointer
  await p.click(`#rows tr[data-id="${ids[2]}"] .col-due`, { modifiers: ["Meta"] }); await p.waitForTimeout(150);
  ok(await sel() === ids[2] && !(await isOpen("detail")), "Cmd-click on a row selects it, no detail", await sel());
  await p.click(`#rows tr[data-id="${ids[5]}"] .col-issued`, { modifiers: ["Shift"] }); await p.waitForTimeout(150);
  ok(await sel() === s(...ids.slice(2, 6)) && await p.evaluate(() => getSelection().isCollapsed), "Shift-click selects the range, no text selected", await sel());
  await p.click(`#rows tr[data-id="${ids[7]}"] .col-status`, { modifiers: ["Meta"] }); await p.waitForTimeout(150);
  ok(await count() === 5, "Cmd-click adds a row that isn't next to them", await count());
  await p.click(`#rows tr[data-id="${ids[0]}"] ui-checkbox`); await p.click(`#rows tr[data-id="${ids[1]}"] ui-checkbox`, { modifiers: ["Shift"] }); await p.waitForTimeout(150);
  ok(await count() === 7, "Shift-click on a box ranges from the last box", await count());
  const [tab] = await Promise.all([ctx.waitForEvent("page", { timeout: 3000 }).catch(() => null), p.click(`#rows tr[data-id="${ids[9]}"] [data-open-invoice]`, { modifiers: ["Meta"] })]);
  ok(tab && tab.url().includes(`invoice=${ids[9]}`) && await count() === 7, "Cmd-click on the name opens it in a new tab", tab?.url());
  if (tab) await tab.close();
  await p.click(`#rows tr[data-id="${ids[9]}"] .col-due`); await p.waitForTimeout(450);
  ok(await isOpen("detail"), "a plain click on the row opens the invoice");
  await p.keyboard.press("Escape"); await p.waitForTimeout(450);
  ok(errors.length === 0, "no errors", errors.join(" | "));

  // A phone shows no key hints
  const phone = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: e.name() === "chromium" });
  const q = await phone.newPage(); await q.goto(U); await q.waitForSelector("#rows tr[data-id]");
  ok(!(await q.isVisible(".search-kbd")) && !(await q.isVisible("#shortcuts-open")), "a touch screen shows no key hints");
  const rowOnPhone = await q.evaluate(() => { const r = document.querySelector("#rows tr[data-id]"), c = r.querySelector(".client"), t = document.querySelector(".table-wrap").getBoundingClientRect(); return { boxes: [...document.querySelectorAll("#table .col-check")].filter((x) => x.checkVisibility()).length, inset: c.getBoundingClientRect().left - t.left + parseFloat(getComputedStyle(c).paddingLeft), paid: r.querySelector(".col-menu") !== null } });
  ok(rowOnPhone.boxes === 0 && rowOnPhone.inset === 16 && rowOnPhone.paid, "a phone shows no select boxes; the client takes their 16px inset, the row menu stays", JSON.stringify(rowOnPhone));
  await phone.close();
  const narrow = await b.newContext({ viewport: { width: 390, height: 844 } }); // a narrow window with a mouse keeps them
  const n = await narrow.newPage(); await n.goto(U); await n.waitForSelector("#rows tr[data-id]");
  ok(await n.isVisible("#rows tr[data-id] ui-checkbox"), "a narrow window with a mouse keeps the select boxes");
  await narrow.close();
  console.log(e.name(), `${pass}/${pass + fail}`); await b.close();
}
