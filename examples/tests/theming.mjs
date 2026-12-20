import { chromium, webkit } from "playwright";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL", name, m)); };
  const ctx = await b.newContext({ colorScheme: "light" }); const p = await ctx.newPage();
  await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("tbody tr[data-id]");
  ok(await p.evaluate(() => document.documentElement.dataset.colorScheme) === "system", "starts on system");
  // pick Dark from the theme menu
  await p.click(".topbar button[aria-label='Theme']"); await p.click("ui-menu-radio-item[value='dark']");
  await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({ attr: document.documentElement.dataset.colorScheme, dark: document.documentElement.classList.contains("dark"), saved: localStorage.getItem("examples:color-scheme"), bg: getComputedStyle(document.body).backgroundColor }));
  ok(after.attr === "dark" && after.dark, `menu sets dark ${JSON.stringify(after)}`);
  ok(after.saved === "dark", `saved as the raw value the head script reads: ${after.saved}`);
  // reload with UI SDK blocked: only the head script can have applied it
  await p.route(/\/assets\/.*\.js/, (r) => r.abort());
  await p.reload(); await p.waitForLoadState("domcontentloaded");
  const blocked = await p.evaluate(() => ({ attr: document.documentElement.dataset.colorScheme, dark: document.documentElement.classList.contains("dark"), bg: getComputedStyle(document.body).backgroundColor, defined: !!customElements.get("ui-preferences") }));
  ok(blocked.attr === "dark" && blocked.dark && !blocked.defined && blocked.bg === after.bg, `dark before UI SDK loads ${JSON.stringify(blocked)}`);
  await p.unroute(/\/assets\/.*\.js/);
  await p.reload(); await p.waitForSelector("tbody tr[data-id]");
  ok(await p.evaluate(() => document.querySelector("ui-menu-radio-group[data-theme-control]").value) === "dark", "the menu shows the saved choice");
  // back to system: follows the OS both ways
  await p.click(".topbar button[aria-label='Theme']"); await p.click("ui-menu-radio-item[value='system']"); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.documentElement.classList.contains("dark") && document.documentElement.dataset.colorScheme === "system"), "system on a light OS: no .dark");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.documentElement.classList.contains("dark")), "the OS turns dark: .dark follows");
  await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.documentElement.classList.contains("dark")), "the OS turns light again");
  // another tab changes it
  const p2 = await ctx.newPage(); await p2.goto("http://localhost:8771/invoices/"); await p2.waitForSelector("tbody tr[data-id]");
  await p2.click(".topbar button[aria-label='Theme']"); await p2.click("ui-menu-radio-item[value='dark']"); await p2.keyboard.press("Escape");
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.documentElement.dataset.colorScheme === "dark" && document.documentElement.classList.contains("dark")), "a choice in another tab arrives");
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
