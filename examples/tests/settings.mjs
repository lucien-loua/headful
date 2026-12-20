import { chromium, webkit } from "playwright";
const URL0 = "http://localhost:8771/settings/";
const mod = "Meta"; // macOS: Control-click is a right click, and mod is Meta
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL", name, m)); };
  const open = async (q = "", width = 1280) => {
    const ctx = await b.newContext({ viewport: { width, height: 900 } }); const p = await ctx.newPage();
    p.errors = []; p.on("pageerror", (e) => p.errors.push(String(e))); p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
    await p.goto(URL0 + q); await p.waitForFunction(() => !document.getElementById("main").hasAttribute("aria-busy"), null, { timeout: 15000 });
    return p;
  };
  const toastText = (p) => p.evaluate(() => [...document.querySelectorAll("ui-toast-title")].map((t) => t.textContent).join("|"));

  // A. Loaded
  let p = await open();
  ok(await p.evaluate(() => document.querySelector("input[name=name]").value === "Hollis Reed" && document.getElementById("discard").hidden && getComputedStyle(document.getElementById("discard")).display === "none"), "loaded: values in, Discard hidden");
  ok(await p.evaluate(() => document.getElementById("density").value === "comfortable"), "density shows comfortable");

  // B. Tabs and the URL
  await p.click("ui-tabs-tab[value='notifications'] button");
  ok(await p.evaluate(() => location.search === "?tab=notifications" && !document.querySelector("ui-tabs-panel[value='notifications']").hidden), "a tab goes in the URL");
  await p.focus("ui-tabs-tab[value='notifications'] button"); await p.keyboard.press("ArrowDown");
  ok(await p.evaluate(() => document.getElementById("tabs").value === "appearance"), "wide: Down arrow moves to the next tab");
  await p.route(/ui-sdk\.dev/, (r) => r.abort()); await p.reload(); await p.waitForLoadState("domcontentloaded");
  ok(await p.evaluate(() => ["profile", "notifications", "appearance"].map((v) => document.querySelector(`ui-tabs-panel[value='${v}']`).hidden).join() === "true,true,false"), "before UI SDK loads, only the URL's panel shows");
  await p.close();

  const phone = await open("", 375);
  await phone.focus("ui-tabs-tab[value='profile'] button"); await phone.keyboard.press("ArrowRight");
  ok(await phone.evaluate(() => document.getElementById("tabs").value === "notifications"), "phone: Right arrow moves to the next tab");
  ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "phone: nothing runs off the side");
  await phone.close();

  // C. Profile: validation, unsaved changes, discard, save
  p = await open();
  await p.fill("input[name=name]", ""); await p.click("#save button");
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.activeElement.name === "name" && [...document.querySelectorAll("ui-field[name=name] ui-field-error")].some((e) => e.offsetParent && /Enter your name/.test(e.textContent))), "an empty name: its error shows and it takes focus");
  await p.fill("input[name=name]", "Hollis R.");
  ok(await p.evaluate(() => !document.querySelector("ui-field[name=name]").hasAttribute("data-invalid")), "typing clears the error");
  ok(await p.evaluate(() => document.getElementById("form-status").textContent === "Unsaved changes" && !document.getElementById("discard").hidden), "a change says Unsaved changes and offers Discard");
  await p.click("#discard");
  ok(await p.evaluate(() => document.querySelector("input[name=name]").value === "Hollis Reed" && document.getElementById("discard").hidden), "Discard puts back what is saved");
  await p.fill("input[name=title]", "Founder");
  await p.keyboard.press(`${mod}+s`);
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelector("#save button").hasAttribute("data-pending") || document.querySelector("#save button").getAttribute("aria-busy") === "true"), "mod+S saves, and the button waits (UI SDK pending)");
  await p.waitForTimeout(900);
  ok((await toastText(p)).includes("Profile saved") && await p.evaluate(() => document.getElementById("discard").hidden && document.getElementById("form-status").textContent === ""), "saved: a toast, nothing unsaved");
  ok(p.errors.length === 0, "no console errors: " + p.errors.join(" / "));
  await p.close();

  // D. Saving fails once: the values stay, the error says so, the next try works
  p = await open("?demo=fail");
  await p.fill("input[name=title]", "Founder"); await p.click("#save button"); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => document.querySelector("input[name=title]").value === "Founder" && /Couldn't save/.test(document.getElementById("form-status").textContent)), "a failed save keeps the values and says so");
  await p.click("#save button"); await p.waitForTimeout(1300);
  ok((await toastText(p)).includes("Profile saved"), "the retry saves");

  // E. A switch that fails puts itself back, with Try again
  await p.click("ui-tabs-tab[value='notifications'] button");
  await p.click("text=A client opens an invoice");
  ok(await p.evaluate(() => document.querySelector("ui-switch[name=viewed]").checked === true), "the switch moves at once");
  await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.querySelector("ui-switch[name=viewed]").checked === false) && (await toastText(p)).includes("Couldn't turn “A client opens an invoice” on"), "failed: back off, and a toast says which");
  await p.click("ui-toast-action button:has-text('Try again')"); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.querySelector("ui-switch[name=viewed]").checked === true), "Try again turns it on for good");
  await p.close();

  // F. Density and theme are UI SDK preferences, shared with the invoices
  p = await open("?tab=appearance");
  await p.click("text=Compact");
  ok(await p.evaluate(() => document.documentElement.dataset.density === "compact" && localStorage.getItem("examples:density") === "compact"), "Compact goes on <html> and is saved");
  await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("tbody tr[data-id]");
  ok(await p.evaluate(() => Math.round(document.querySelector("tbody tr[data-id] td").getBoundingClientRect().height)) === 40, "the invoices table follows: 40px rows");
  await p.goto(URL0 + "?tab=appearance"); await p.waitForFunction(() => !document.getElementById("main").hasAttribute("aria-busy"));
  ok(await p.evaluate(() => document.getElementById("density").value === "compact"), "the radio shows the saved density");
  await p.click("ui-segmented-control-item[value='dark']");
  ok(await p.evaluate(() => document.documentElement.dataset.colorScheme === "dark" && document.documentElement.classList.contains("dark")), "the theme control sets dark");
  await p.evaluate(() => localStorage.clear());
  await p.close();

  // G. Deleting the account waits in the dialog, then can be taken back
  p = await open();
  await p.click("#delete-trigger"); await p.waitForSelector("ui-alert-dialog-content:not([hidden])");
  await p.click("ui-alert-dialog-close[action] button"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector("ui-alert-dialog-close[action] button").hasAttribute("data-pending") || document.querySelector("ui-alert-dialog-close[action] button").getAttribute("aria-busy") === "true"), "the dialog's button waits");
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.getElementById("deletion-banner").hidden && document.activeElement.id === "keep-account"), "scheduled: the banner shows and Keep my account has focus");
  await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.getElementById("deletion-banner").hidden && document.activeElement.id === "delete-trigger"), "kept: the banner goes, focus back on Delete account");
  ok(p.errors.length === 0, "no console errors: " + p.errors.join(" / "));
  await p.close();

  // H. Loading fails, Try again works
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage();
  await p.goto(URL0 + "?demo=error"); await p.waitForFunction(() => !document.getElementById("load-error").hidden, null, { timeout: 10000 });
  ok(await p.evaluate(() => document.getElementById("profile-form").hidden), "a failed load shows the error, not an empty form");
  await p.click("#retry-load"); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !document.getElementById("profile-form").hidden && document.activeElement.name === "name"), "Try again loads it and puts focus in the form");
  await ctx.close();

  console.log(name, `${pass}/${pass + fail}`); await b.close();
}
