// The states panel: marks the state on show (?demo=<value>, none for the normal one) and names it on the pill.
const current = new URLSearchParams(location.search).get("demo") ?? ""
for (const link of document.querySelectorAll(".states-list a")) {
  if ((new URL(link.href).searchParams.get("demo") ?? "") !== current) continue
  link.setAttribute("aria-current", "page")
  document.querySelector(".states-pill b").textContent = link.querySelector("span").textContent
}
