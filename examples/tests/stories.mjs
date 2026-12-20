import { chromium, webkit } from "playwright";
const URL0 = "http://localhost:8771/stories/";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0;
  const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m); };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) });
  await p.goto(URL0); await p.waitForFunction(() => customElements.get("ui-segmented-control"));
  const visible = () => p.evaluate(() => [...document.querySelectorAll(".cards > li")].filter((li) => !li.hidden).length);
  ok(await visible() === 6, "six stories");

  // topics
  await p.click("ui-segmented-control-item[value='craft']"); await p.waitForTimeout(400);
  ok(await visible() === 2, "craft shows two");
  ok(new URL(p.url()).searchParams.get("topic") === "craft", "topic in the URL");
  await p.reload(); await p.waitForFunction(() => customElements.get("ui-segmented-control"));
  ok(await visible() === 2 && await p.evaluate(() => document.querySelector("#topics").value) === "craft", "topic survives a reload");
  await p.click("ui-segmented-control-item[value='all']"); await p.waitForTimeout(400);
  ok(await visible() === 6 && !new URL(p.url()).searchParams.has("topic"), "all clears the URL");
  ok(await p.evaluate(() => [...document.querySelectorAll(".cards > li")].every((li) => !li.style.viewTransitionName)), "no card keeps a transition name");

  // open from the list, scrolled
  await p.setViewportSize({ width: 1280, height: 600 });
  await p.evaluate(() => scrollTo(0, 400)); await p.locator(".card-link[data-story='indigo']").scrollIntoViewIfNeeded(); await p.waitForTimeout(100);
  const scrolled = await p.evaluate(() => scrollY);
  await p.click(".card-link[data-story='indigo']");
  await p.waitForTimeout(120);
  ok(new URL(p.url()).searchParams.get("story") === "indigo", "story in the URL");
  ok(await p.evaluate(() => document.activeElement.id === "story-title" && document.querySelector("#story-title").textContent === "Indigo, by hand"), "focus on the story's heading");
  ok(await p.evaluate(() => document.title.startsWith("Indigo, by hand")), "document title follows");
  ok(await p.evaluate(() => document.querySelector("#story-text").getAttribute("aria-busy") === "true"), "text is loading");
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.querySelectorAll("#story-text p").length === 4 && !document.querySelector("#story-text").hasAttribute("aria-busy")), "text arrives");
  ok(await p.evaluate(() => [...document.querySelectorAll("*")].every((el) => !el.style?.viewTransitionName)), "no names left after opening");

  // back and forward
  await p.goBack(); await p.waitForTimeout(700);
  ok(await p.evaluate(() => !document.querySelector(".stories").hidden && document.querySelector("#story").hidden), "Back shows the list");
  ok(Math.abs(await p.evaluate(() => scrollY) - scrolled) < 2, `list scroll restored (${await p.evaluate(() => scrollY)} vs ${scrolled})`);
  ok(await p.evaluate(() => document.activeElement.dataset.story === "indigo"), "focus back on the card");
  await p.goForward(); await p.waitForTimeout(700);
  ok(await p.evaluate(() => !document.querySelector("#story").hidden && document.querySelector("#story-title").textContent === "Indigo, by hand"), "Forward opens it again");
  await p.click(".topbar .story-back"); await p.waitForTimeout(700);
  ok(await p.evaluate(() => !document.querySelector(".stories").hidden) && !new URL(p.url()).searchParams.has("story"), "the back link goes back");

  // fast: open and go back at once
  await p.click(".card-link[data-story='harbour']"); await p.goBack(); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.querySelector(".stories").hidden && document.querySelector("#story").hidden), "open then Back at once ends on the list");
  ok(await p.evaluate(() => [...document.querySelectorAll("*")].every((el) => !el.style?.viewTransitionName)), "no names left after a cut");

  // keyboard
  await p.evaluate(() => scrollTo(0, 0));
  await p.focus(".card-link[data-story='bread']"); await p.keyboard.press("Enter"); await p.waitForTimeout(600);
  ok(new URL(p.url()).searchParams.get("story") === "bread", "Enter on a card opens it");
  await p.goBack(); await p.waitForTimeout(600);

  // a new tab stays a new tab
  const [popup] = await Promise.all([ctx.waitForEvent("page", { timeout: 3000 }).catch(() => null), p.click(".card-link[data-story='ferry']", { modifiers: [process.platform === "darwin" ? "Meta" : "Control"] })]);
  ok(popup && await p.evaluate(() => !document.querySelector(".stories").hidden), "a modified click opens a new tab and leaves the list");
  if (popup) await popup.close();

  // straight to a story's address
  await p.goto(URL0 + "?story=ferry"); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.querySelector("#story").hidden && document.querySelector(".stories").hidden && document.querySelectorAll("#story-text p").length > 0), "a story's address opens the story");
  await p.click(".topbar .story-back"); await p.waitForLoadState(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector(".stories").hidden), "its back link is an ordinary link to the list");

  // states
  await p.goto(URL0 + "?demo=slow&story=kiln");
  await p.waitForTimeout(150);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector("#story-text .line")).visibility === "hidden"), "no grey lines before 300ms");
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector("#story-text .line")).visibility === "visible"), "grey lines after 300ms");
  await p.waitForTimeout(2400);
  ok(await p.evaluate(() => document.querySelectorAll("#story-text p").length === 4), "slow text arrives");

  await p.goto(URL0 + "?demo=error"); await p.waitForFunction(() => customElements.get("ui-segmented-control"));
  await p.click(".card-link[data-story='market']"); await p.waitForTimeout(900);
  ok(await p.evaluate(() => !!document.querySelector("#story-text [role=alert]") && document.querySelector("#story-title").textContent.includes("midnight")), "an error in place, the title stays");
  await p.click("#story-text .story-error button"); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.querySelectorAll("#story-text p").length === 3 && document.activeElement.id === "story-title"), "Try again loads it");

  await p.goto(URL0 + "?demo=empty"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector("#empty").hidden && document.querySelector("#cards").hidden && document.querySelector("#topics").hidden), "nothing published: the empty state");

  // reduced motion
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(URL0); await p.waitForFunction(() => customElements.get("ui-segmented-control"));
  await p.click(".card-link[data-story='harbour']"); await p.waitForTimeout(50);
  ok(await p.evaluate(() => !document.querySelector("#story").hidden && !document.documentElement.classList.contains("filtering")), "reduced motion: opens at once");
  await p.emulateMedia({ reducedMotion: "no-preference" });

  // widths
  for (const width of [320, 375, 768, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    for (const url of [URL0, URL0 + "?story=market"]) {
      await p.goto(url); await p.waitForTimeout(700);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(over <= 0, `${width} ${url.slice(-14)} overflow ${over}`);
    }
  }
  ok(errors.length === 0, "no errors: " + errors.slice(0, 3).join(" | "));
  console.log(name, `${pass}/${pass + fail}`);
  await b.close();
}
