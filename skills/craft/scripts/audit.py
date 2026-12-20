#!/usr/bin/env python3
"""Scan front-end code for common UI polish mistakes. Read-only, no dependencies.

Usage:
    python3 audit.py [path ...]            # default: current directory
    python3 audit.py src --json
    python3 audit.py src --strict          # exit 1 if any FIX is found (for CI)

FIX    = almost always wrong.
REVIEW = often wrong, needs a human or Claude to look at the context.

The table-* rules look for data tables that behave like a default <table>: div tables with no
roles, sortable headers with no aria-sort, numbers that don't line up, row actions only on hover,
rows that swallow their own clicks, select-all with no mixed state, sticky headers that rows show
through, expand animations to a guessed height, columns sized by their data, refetches that blank
the rows. Each project fact (aria-sort, table-layout: fixed, tabular-nums, shiftKey) counts across
every scanned file, so a page whose script sets aria-sort is not reported for its markup.
"""
import argparse
import json
import os
import re
import sys

EXTS = {".css", ".scss", ".less", ".tsx", ".jsx", ".ts", ".js", ".mjs", ".vue", ".svelte", ".astro", ".html"}
MARKUP = {".tsx", ".jsx", ".vue", ".svelte", ".astro", ".html"}
SKIP = {"node_modules", "dist", "build", "out", "coverage", "vendor", "public"}
MAX_BYTES = 1_000_000

# Tailwind class boundary: allows variants such as hover: or md:
TW = r"(?<![\w-])"
END = r"(?![\w-])"

# (id, level, regex, message)
RULES = [
    ("transition-all", "FIX", rf"transition(?:-property)?\s*:\s*all\b|{TW}transition-all{END}",
     "Name the exact properties to transition"),
    ("will-change-all", "FIX", r"will-change\s*:\s*all\b", "Limit will-change to transform, opacity or filter"),
    ("zoom-disabled", "FIX", r"user-scalable\s*[=:]\s*[\"']?(?:no|0|false)\b|maximum-?scale\s*[=:]\s*[\"']?1(?:\.0)?(?![\d.])",
     "Never disable zoom; use 16px inputs to avoid iOS auto-zoom"),
    ("positive-tabindex", "FIX", r"tabindex\s*=\s*[{\"']+\s*[1-9]", "Positive tabindex breaks tab order; use 0 or -1"),
    ("scale-zero", "REVIEW", rf"\bscale\(\s*0\s*\)|\bscale\s*:\s*0(?![\d.])|{TW}scale-0{END}",
     "Start from about 0.95 plus opacity 0, not from 0"),
    ("ease-in", "REVIEW", rf"{TW}ease-in(?!-out)(?![\w-])|[\"']easeIn[\"']", "ease-in feels sluggish in UI; use ease-out"),
    ("outline-removed", "REVIEW", rf"\boutline\s*:\s*(?:none|0)\b|{TW}outline-none{END}",
     "Check that a visible :focus-visible style replaces it"),
    ("viewport-height", "REVIEW", rf"(?<![\w.])100vh\b(?![^}}]*100dvh)|{TW}(?:min-)?h-screen{END}", "Overflows on mobile browsers; use 100dvh"),
    ("z-index-war", "REVIEW", rf"z-index\s*:\s*\d{{3,}}|\bzIndex\s*:\s*\d{{3,}}|{TW}z-\[?\d{{3,}}\]?{END}",
     "Use a small z-index scale, isolation: isolate or a portal"),
    ("animation-library", "REVIEW", r"(?:from\s+|import\s+|require\(\s*)[\"'](?:framer-motion|motion|gsap|@react-spring|react-spring|animejs|@formkit/auto-animate)(?:/[^\"']*)?[\"']",
     "Native CSS or WAAPI can replace this; mention it, don't migrate unasked"),
    ("scroll-into-view-start", "REVIEW", r"scrollIntoView\(\s*(?:true\s*)?\)|scrollIntoView\([^)]*block\s*:\s*[\"']start[\"']",
     "Keyboard highlight in a list: use scrollIntoView({ block: 'nearest' }) so the list only scrolls at the edge"),
    ("slow-duration", "REVIEW", rf"{TW}duration-(?:\[)?(?:[4-9]\d\d|\d{{4,}})(?:ms\])?{END}",
     "UI motion should usually stay under 300ms"),
]
RULES = [(i, lv, re.compile(rx, re.I if i in ("positive-tabindex", "zoom-disabled") else 0), m) for i, lv, rx, m in RULES]

MOTION = re.compile(r"@keyframes|\btransition(?:-property|-duration)?\s*:|(?<![\w-])(?:transition|animate)-[a-z\[]|<motion\.")
REDUCED = re.compile(r"prefers-reduced-motion|useReducedMotion|motion-(?:reduce|safe):|reducedMotion\s*=")
TAG = re.compile(r"<(div|span|li|tr|td|img|input|button)(?=[\s/>])")
CLICK = re.compile(r"\s(?:onClick|onclick|@click|v-on:click|x-on:click|on:click|\(click\))(?=[\s=.|])")
# A file that draws its own focus style may remove the default outline (UI SDK lists highlight items, focus stays in the field)
FOCUS_STYLE = re.compile(r":focus-visible|focus-visible:|\[data-highlighted\]|data-modality")
NAMED = re.compile(r"(?:aria-label|aria-labelledby|title|ariaLabel)\b|sr-only|visually-hidden")


def strip_comments(text, ext):
    """Blank out comments while keeping every line number intact."""
    blank = lambda m: re.sub(r"[^\n]", " ", m.group())
    text = re.sub(r"/\*.*?\*/", blank, text, flags=re.S)
    text = re.sub(r"<!--.*?-->", blank, text, flags=re.S)
    if ext != ".css":
        text = re.sub(r"(?m)^\s*//.*$", blank, text)
    return text


def read_tag(text, start):
    """Return a full opening tag, ignoring '>' inside quotes or JSX braces."""
    depth, quote = 0, None
    for i in range(start, min(len(text), start + 5000)):
        c = text[i]
        if quote:
            if c == quote and text[i - 1] != "\\":
                quote = None
        elif c in "\"'`":
            quote = c
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        elif c == ">" and depth <= 0:
            return text[start:i + 1]
    return ""


def visible_text(inner):
    """What is left of a button's content once every tag is removed."""
    out, i = "", 0
    while i < len(inner):
        if inner[i] == "<":
            tag = read_tag(inner, i)
            if not tag:
                return "?"  # can't parse it, so don't report it
            i += len(tag)
        else:
            out += inner[i]
            i += 1
    return out.strip()


def check_tags(text):
    for m in TAG.finditer(text):
        tag = read_tag(text, m.start())
        if not tag or "{..." in tag:  # spread props may supply the attribute
            continue
        if m.group(1) == "img":
            if not re.search(r"(?:\s|:|\[)alt(?=[\s=/>\]])", tag):
                yield m.start(), "img-no-alt", "FIX", 'Add alt text, or alt="" if decorative'
        elif m.group(1) == "input":
            if re.search(r"placeholder", tag) and not NAMED.search(tag) and not re.search(r"\W(?:id|type=[\"']hidden)\b", tag):
                yield m.start(), "placeholder-label", "REVIEW", "A placeholder is not a label: add a visible one"
        elif m.group(1) == "button":
            end = text.find("</button", m.start())
            if end > 0 and not tag.endswith("/>") and not NAMED.search(text[m.start():end]) and not visible_text(text[m.start() + len(tag):end]):
                yield m.start(), "icon-button-name", "REVIEW", "Icon-only button: add an aria-label that names the action"
        elif CLICK.search(tag) and not re.search(r"\srole\s*=", tag):
            yield m.start(), "clickable-div", "FIX", "Use a <button> or <a>: this has no keyboard access"


# ---------- Tables ----------

TABLEISH = re.compile(r"<(?:table|thead|tbody|tr|th|td)\b|<(?:Table|TableRow|TableCell|TableHead|TableHeader|Tr|Td|Th|DataTable|DataGrid)\b"
                      r"|role\s*=\s*\{?[\"'](?:grid|table|treegrid|row|gridcell|columnheader|rowgroup)[\"']|useReactTable|getCoreRowModel|flexRender")
ROLES = re.compile(r"role\s*[=:]\s*\{?[\"'](?:grid|table|treegrid|row|rowgroup|columnheader|gridcell|cell|rowheader)[\"']|setAttribute\(\s*[\"']role[\"']\s*,\s*[\"'](?:grid|table|row)")
SORTS = re.compile(r"getToggleSortingHandler|toggleSorting|onSort|handleSort|setSort|sortBy|requestSort|changeSort|toggleSort|setOrder|\bsort\(")
NUMVAL = re.compile(r"toFixed\(|toLocaleString\(|Intl\.NumberFormat|\bformat(?:Currency|Number|Price|Amount|Percent(?:age)?|Bytes|Money|Decimal)\b|currencyFormatter|money\.format\(")
RIGHT = re.compile(r"text-(?:right|end)\b|justify-end\b|align\s*=\s*\{?[\"'](?:right|end)[\"']|textAlign\s*:\s*[\"'](?:right|end)|text-align\s*:\s*(?:right|end)"
                   r"|\b[\w-]*(?:num|numeric|number|amount|money|price|currency|right)[\w-]*\b|isNumeric")
INTERACTIVE = re.compile(r"<(?:button|a|input|select|textarea|label|Button|IconButton|Link|Checkbox|Switch|Select|DropdownMenu\w*|Popover\w*|ui-checkbox|ui-menu|ui-select|\w*Menu)\b")
ROW_GUARD = re.compile(r"closest\(|\.tagName|target\s*!==?\s*\w*\.?currentTarget|currentTarget\s*!==?\s*\w*\.?target|composedPath|stopPropagation|\.contains\(\s*e(?:vent)?\.target")
SELECT_ALL = re.compile(r"toggleAll(?:Page)?RowsSelected|getToggleAll(?:Page)?RowsSelectedHandler|onSelectAll|handleSelectAll|selectAll\w*|isAllSelected|aria-label\s*=\s*\{?[\"'`]Select all")
SOME = re.compile(r"indeterminate|getIsSome(?:Page)?RowsSelected|[\"']mixed[\"']|someSelected|partial(?:ly)?Selected|<ui-checkbox[^>]*\sparent\b|<Checkbox[^>]*\sparent\b", re.I)
BG = re.compile(r"background(?:-color)?\s*:\s*(?!none|transparent|inherit|initial|unset)")
Z = re.compile(r"z-index\s*:\s*(?!auto|0\b|initial|unset)")


def css_rules(text, ext):
    """(selector, body, media, position) for each rule: a stylesheet, or the <style> blocks of a page.
    Nested rules (SCSS, CSS nesting) get their parent's selector; at-rules other than @media only nest."""
    chunks = [(text, 0)] if ext in (".css", ".scss", ".less") else [(m.group(1), m.start(1)) for m in re.finditer(r"<style[^>]*>(.*?)</style>", text, re.S | re.I)]
    out = []
    for css, base in chunks:
        stack, start, prelude_at = [], 0, 0
        for i, c in enumerate(css):
            if c == "{":
                prelude = css[start:i].strip().split(";")[-1].strip()
                parent = next((p for p in reversed(stack) if p["sel"] is not None), None)
                if prelude.startswith("@"):
                    stack.append({"sel": None, "media": prelude if prelude.startswith(("@media", "@container")) else "", "body": [], "at": base + i})
                else:
                    sel = prelude
                    if parent:
                        sel = ", ".join(c2.replace("&", p2) if "&" in c2 else f"{p2} {c2}" for p2 in parent["sel"].split(",") for c2 in prelude.split(","))
                    stack.append({"sel": sel, "media": "", "body": [], "at": base + start + len(css[start:i]) - len(css[start:i].lstrip())})
                start = i + 1
            elif c == "}":
                if stack:
                    stack[-1]["body"].append(css[start:i])
                    block = stack.pop()
                    if block["sel"] is not None:
                        media = " ".join(b["media"] for b in stack if b["media"])
                        out.append((block["sel"], " ".join(block["body"]), media, block["at"]))
                start = i + 1
            elif c == ";" and stack:
                stack[-1]["body"].append(css[start:i + 1])
                start = i + 1
    return out


def project_facts(files):
    """What the scanned files do anywhere: a script that sets aria-sort covers the markup it sorts."""
    every = "\n".join(text for _, _, text in files)
    return {
        "aria_sort": bool(re.search(r"aria-sort|ariaSort", every)),
        "fixed": bool(re.search(r"table-layout\s*:\s*fixed|\btable-fixed\b|tableLayout\s*:\s*[\"']fixed", every)),
        "tabular": bool(re.search(r"tabular-nums|[\"']tnum[\"']", every)),
        "shift": "shiftKey" in every,
        # helpers that guard a row click, wherever they are defined: onRowClick(() => open()) is guarded
        "guards": {m.group(1) for _, _, text in files for m in re.finditer(r"(?:function\s+|(?:const|let|var)\s+)(\w+)", text) if ROW_GUARD.search(text[m.end():m.end() + 800])},
        "selection_guards": {m.group(1) for _, _, text in files for m in re.finditer(r"(?:function\s+|(?:const|let|var)\s+)(\w+)", text) if "getSelection" in text[m.end():m.end() + 800]},
        "td_bg": any(BG.search(body) and re.search(r"(?:^|[\s,>])t[dh]\b", sel) for _, ext, text in files for sel, body, _, _ in css_rules(text, ext)),
    }


TESTS = re.compile(r"(?:^|/)(?:__tests__|__mocks__|fixtures|tests?)/|\.(?:test|spec|stories)\.\w+$")


def check_tables(text, ext, facts, path=""):
    """The table-* rules for one file: (position, rule, level, message)."""
    if TESTS.search(os.path.normpath(path).replace(os.sep, "/")):
        return
    markup = ext in MARKUP or (ext in (".js", ".ts", ".mjs") and re.search(r"return\s*\(?\s*<|`\s*<tr\b", text))
    tables = bool(TABLEISH.search(text))

    if markup and not re.search(r"<(?:table|Table\w*|Tr|Td|Th)\b", text):
        box = re.search(r"<(?:div|section)\b[^>]*\b(?:class|className)\s*=\s*\{?[\"'`][^\"'`]*\b[\w-]*(?:table|Table|datagrid|data-grid|DataGrid)[\w-]*\b", text)
        if box and re.search(r"(?:class|className)\s*=\s*\{?[\"'`][^\"'`]*\b[\w-]*(?:row|Row)\b", text) and re.search(r"(?:class|className)\s*=\s*\{?[\"'`][^\"'`]*\b[\w-]*(?:cell|Cell)\b", text) and not ROLES.search(text):
            yield box.start(), "table-div-roles", "FIX", "A table built from divs: screen readers hear a run of text, no columns or row count. Use <table>, or role=table/grid with row, columnheader and cell"
    grid = re.search(r"role\s*=\s*\{?[\"']grid[\"']", text)
    if grid and not re.search(r"keydown|onKeyDown|createGridFocus|roving|useGridNavigation", text, re.I):
        yield grid.start(), "table-grid-keys", "REVIEW", "role=grid promises arrow keys between cells and one tab stop: add them (createGridFocus), or use a plain <table>"

    yield from check_table_css(text, ext, facts)
    if not tables:
        return
    if markup:
        # aria-sort: a header that sorts, with no aria-sort in this file or anywhere in the scan
        if not facts["aria_sort"]:
            for m in re.finditer(r"<(th|TableHead|Th|button|Button)\b", text):
                tag = read_tag(text, m.start())
                header = m.group(1) in ("th", "TableHead", "Th")
                if SORTS.search(tag) or (not header and re.search(r"\bclass(?:Name)?\s*=\s*[\"'{][^\"']*\bsort", tag) and re.search(r"<th\b[^>]*>[^<]*$", text[max(0, m.start() - 200):m.start()])):
                    yield m.start(), "table-aria-sort", "FIX", "A sortable header with no aria-sort: set ascending or descending on the sorted <th> only (an arrow alone isn't announced)"
                    break
        # numbers: right-aligned, in tabular figures
        for m in re.finditer(r"<(td|TableCell|Td)\b", text):
            tag = read_tag(text, m.start())
            end = text.find("</", m.start() + len(tag))
            inner = text[m.start() + len(tag):end if end > 0 else m.start() + 400][:400]
            if NUMVAL.search(inner) and not re.search(r"colspan|colSpan", tag) and not RIGHT.search(tag):
                yield m.start(), "table-numeric", "REVIEW", "A number cell that isn't end-aligned: align numbers to the end" + ("" if facts["tabular"] else ", with font-variant-numeric: tabular-nums") + ", and their header too"
        # actions shown on the row's hover only (Tailwind)
        for m in re.finditer(r"(?<![\w:-])(?:opacity-0|invisible)(?![\w-])[^\"'`]{0,300}?\bgroup-hover(?:/[\w-]+)?:(?:opacity-100|visible)\b", text):
            around = text[max(0, m.start() - 200):m.end() + 200]
            if not re.search(r"\[@media\(hover:hover\)\]:(?:opacity-0|invisible)|pointer-fine:|hover-hover:|\[@media\(hover:none\)\]:|pointer-coarse:", around):
                yield m.start(), "table-hover-actions", "FIX", "Row actions hidden until hover: touch never shows them. Hide them only inside @media (hover: hover), and show them on focus-within"
        # rows that open on click
        for m in re.finditer(r"<(tr|TableRow|Tr)\b", text):
            tag = read_tag(text, m.start())
            if not CLICK.search(tag):
                continue
            end = text.find("</" + m.group(1), m.start())
            inner = text[m.start():end if end > 0 else m.start() + 4000]
            handler = tag
            for name in re.findall(r"\b([A-Za-z_]\w*)\s*(?:\(|\}|$)", tag[CLICK.search(tag).end():]):
                body = re.search(rf"(?:function\s+{name}\s*\(|(?:const|let|var)\s+{name}\s*=)", text)
                if body:
                    handler += text[body.end():body.end() + 800]
            called = set(re.findall(r"\b([A-Za-z_]\w*)\s*\(", handler))
            if INTERACTIVE.search(inner[len(tag):]) and not ROW_GUARD.search(handler) and not called & facts["guards"]:
                yield m.start(), "table-row-click", "FIX", "The row opens on click and holds controls: their clicks bubble and open it too. Return early when event.target.closest(\"a, button, input, label\")"
            if "getSelection" not in handler and not called & facts["selection_guards"]:
                yield m.start(), "table-row-select", "REVIEW", "A click that ends a text selection opens the row: return early when getSelection().toString() isn't empty"
            if re.search(r"select-none|user-select\s*:\s*none|userSelect\s*:\s*[\"']none", tag):
                yield m.start(), "table-row-select", "FIX", "The row blocks text selection, so nobody can copy a value from it"
        # select-all
        for m in re.finditer(r"<(?:input\b[^>]*type\s*=\s*[\"']checkbox|Checkbox(?![\w-])|ui-checkbox(?![\w-]))", text):
            tag = read_tag(text, m.start())
            before = text[max(0, m.start() - 300):m.start()]
            in_header = re.search(r"<(?:th|TableHead|Th)\b(?![\s\S]*</(?:th|TableHead|Th)>)", before)
            if re.search(r"\sdisabled\b", tag) and not re.search(r"\bchecked\b", tag):
                continue  # a placeholder while the rows load
            if (SELECT_ALL.search(tag) or in_header) and not SOME.search(tag + text[m.start() + len(tag):m.start() + len(tag) + 300]):
                yield m.start(), "table-select-all", "FIX", "Select-all with no mixed state: with 3 of 40 rows selected it looks empty. Set input.indeterminate (a property), checked=\"indeterminate\", or aria-checked=mixed"
        if re.search(r"rowSelection|toggleSelected|onRowSelect|selectedRows|aria-label\s*=\s*[\"'{`]Select (?!all)", text) and not facts["shift"]:
            pos = re.search(r"rowSelection|toggleSelected|onRowSelect|selectedRows|aria-label\s*=\s*[\"'{`]Select (?!all)", text).start()
            yield pos, "table-shift-range", "REVIEW", "Rows select one by one, and nothing handles Shift-click: select the range from the last row clicked"
        # widths that follow the data
        t = re.search(r"<(table|Table|DataTable)\b(?![^>]*role\s*=\s*[\"']presentation)", text)
        hint = re.search(r"table-fixed|table-layout|tableLayout|<colgroup|<col\b|getSize\(|columnSizing|columnResizeMode|\bsize\s*:\s*\d|minSize|gridTemplateColumns"
                         r"|\bw-\[\d|\bw-\d+\b|\bmin-w-\[?\d|\bwidth\s*=\s*\{?[\"']?\d|style\s*=\s*\{\{[^}]*\b(?:min)?[wW]idth", text)
        forwards = t and (re.search(r"\{\s*\.\.\.", read_tag(text, t.start())) or re.match(r"\s*\{\s*children\s*\}\s*</", text[t.end():t.end() + 400].split(">", 1)[-1]))
        if t and not facts["fixed"] and not hint and not forwards:
            loads = re.search(r"useQuery|useSWR|fetch\(|axios|isLoading|isFetching|createResource|trpc\.", text)
            yield t.start(), "table-widths", "FIX" if loads else "REVIEW", "Columns sized by their content jump as rows load, sort or page: give each a width (<colgroup>) and set table-layout: fixed"
        # expand to a guessed height (Tailwind)
        for m in re.finditer(r"\bmax-h-0\b", text):
            around = text[max(0, m.start() - 300):m.start() + 300]
            if re.search(r"transition|duration-", around) and re.search(r"max-h-(?:\[\d+|\d{2,}|screen)", around):
                yield m.start(), "table-expand-height", "FIX", "max-h-0 to a fixed max-h is a guess: taller content is cut, the close waits. Animate grid-template-rows 0fr to 1fr, or the measured height"
                break

    # refetch: the rows replaced by a spinner, or cleared, on every refresh
    for m in re.finditer(r"\b(isFetching|isRefetching|isValidating|refreshing|isRefreshing)\b\s*(?:\?|&&|\)\s*(?:\{\s*)?return)\s*\(?\s*(?:<\s*([\w.]+)|null)", text):
        if not m.group(2) or re.search(r"spin|load|skeleton|progress|placeholder|empty|fallback", m.group(2), re.I):
            yield m.start(), "table-refetch", "FIX", f"{m.group(1)} is true on every background refresh: keep the rows, mark them aria-busy with a thin line, and keep the skeleton for the first load"
    for m in re.finditer(r"\bset(?:Data|Rows|Items|Records|Invoices|Users)\(\s*\[\s*\]\s*\)", text):
        if re.search(r"await|fetch\(|\.then\(|axios", text[m.start():m.start() + 400]):
            yield m.start(), "table-refetch", "FIX", "The rows are cleared before the request: the table flashes empty on every refresh. Replace them when the response arrives"



def check_table_css(text, ext, facts):
    """Sticky cells without a surface or a layer, actions shown on hover only, an expand to a fixed height."""
    rules = css_rules(text, ext)
    hidden = {}
    for sel, body, media, at in rules:
        if re.search(r"(?:^|;)\s*(?:opacity\s*:\s*0(?:\.0+)?\s*(?:;|$|!)|visibility\s*:\s*hidden)", body) and ":hover" not in sel:
            for part in sel.split(","):
                hidden[part.strip().split()[-1] if part.strip() else ""] = media
    touch = any(re.search(r"hover\s*:\s*none|pointer\s*:\s*coarse", media) for _, _, media, _ in rules)
    for sel, body, media, at in rules:
        tableish_sel = re.search(r"\b(?:table|thead|tbody|tr|th|td)\b|row|cell|col-|grid", sel, re.I)
        if re.search(r"position\s*:\s*(?:-webkit-)?sticky", body) and tableish_sel and re.search(r"\b(?:thead|th|tr)\b|head|col|pin|sticky|first|client|name", sel, re.I):
            last = [part.strip().split()[-1] for part in sel.split(",") if part.strip()]
            styled = lambda test: any(test(b) and any(t in s.split(",")[0].split() or s.strip() == t for t in last) for s, b, _, _ in rules)
            bg = BG.search(body) or styled(BG.search) or facts["td_bg"]
            if not bg:
                yield at, "table-sticky", "FIX", "A sticky header or column with no background: the rows show through it. Give it the table's opaque surface"
            if not Z.search(body) and not styled(Z.search):
                yield at, "table-sticky", "FIX", "Sticky with no z-index: badges and pinned cells in the rows paint over it. Give the header its own layer, above the pinned cells"
        if re.search(r"(?:^|[\s>])(?:tr|\.[\w-]*(?:row|Row)[\w-]*)(?:\.[\w-]+|\[[^\]]+\])*:hover\s+\S", sel) and re.search(r"opacity\s*:\s*(?:1|0?\.[5-9])|visibility\s*:\s*visible", body):
            target = sel.split(",")[0].split()[-1]
            if target in hidden and not re.search(r"hover\s*:\s*hover|pointer\s*:\s*fine", hidden[target]) and not touch and not re.search(r"resiz|handle|grip", target):
                yield at, "table-hover-actions", "FIX", "Row actions that appear on hover only: a phone never shows them. Hide them only inside @media (hover: hover), and show them on :focus-within"
        transition = re.search(r"transition(?:-property)?\s*:([^;]*)", body)
        if transition and re.search(r"max-height|(?:^|[\s,])height\b", transition.group(1)) and re.search(r"row|detail|expand|collaps|reveal", sel, re.I):
            fixed = re.search(r"max-height\s*:\s*(?:\d{3,}|[5-9]\d)(?:px|rem|em|vh)", " ".join(b for s, b, _, _ in rules if sel.split(",")[0].split()[-1].split(":")[0] in s))  # the same element, opened
            if fixed:
                yield at, "table-expand-height", "FIX", f"The row opens to a guessed {fixed.group()}: taller content is cut, the close waits. Animate grid-template-rows 0fr to 1fr, or the measured height"
        if re.search(r"border-collapse\s*:\s*collapse", body) and re.search(r"position\s*:\s*sticky", text):
            yield at, "table-sticky", "REVIEW", "Collapsed borders stay behind when cells stick: use border-collapse: separate, border-spacing: 0, and draw the lines on the cells"


def excerpt(line, col, width=100):
    """Cut a long line around the match, so that the problem stays visible."""
    code = line.strip()
    if len(code) <= width:
        return code
    start = max(0, col - (len(line) - len(line.lstrip())) - 30)
    return ("..." if start else "") + code[start:start + width] + ("..." if start + width < len(code) else "")


def files_in(paths):
    for path in paths:
        if os.path.isfile(path):
            yield path
            continue
        for root, dirs, names in os.walk(path):
            dirs[:] = sorted(d for d in dirs if d not in SKIP and not d.startswith("."))
            for n in sorted(names):
                if os.path.splitext(n)[1] in EXTS and ".min." not in n:
                    yield os.path.join(root, n)


def main():
    ap = argparse.ArgumentParser(description="Scan front-end code for common UI polish mistakes.")
    ap.add_argument("paths", nargs="*", default=["."])
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--strict", action="store_true", help="exit 1 if any FIX is found")
    args = ap.parse_args()

    missing = [p for p in args.paths if not os.path.exists(p)]
    if missing:
        sys.exit("Path not found: " + ", ".join(missing))

    scanned = []
    for path in files_in(args.paths):
        try:
            if os.path.getsize(path) > MAX_BYTES:
                continue
            with open(path, encoding="utf-8", errors="replace") as f:
                raw = f.read()
        except OSError:
            continue
        ext = os.path.splitext(path)[1]
        scanned.append((path, ext, raw))
    facts = project_facts([(p, e, strip_comments(r, e)) for p, e, r in scanned])

    found, count, has_motion, has_reduced = [], len(scanned), False, False
    for path, ext, raw in scanned:
        text = strip_comments(raw, ext)
        has_motion = has_motion or bool(MOTION.search(text))
        has_reduced = has_reduced or bool(REDUCED.search(text))

        hits = [(m.start(), i, lv, msg) for i, lv, rx, msg in RULES for m in rx.finditer(text)]
        if FOCUS_STYLE.search(text):
            hits = [h for h in hits if h[1] != "outline-removed"]
        if ext in MARKUP:
            hits += check_tags(text)
        hits += check_tables(text, ext, facts, path)
        lines, seen = raw.splitlines(), set()
        for pos, rule, level, msg in sorted(hits):
            line = text.count("\n", 0, pos) + 1
            col = pos - (text.rfind("\n", 0, pos) + 1)
            if (line, rule) in seen:
                continue
            seen.add((line, rule))
            found.append({"file": path, "line": line, "rule": rule, "level": level,
                          "message": msg, "code": excerpt(lines[line - 1], col)})

    if has_motion and not has_reduced:
        found.append({"file": "(project)", "line": 0, "rule": "no-reduced-motion", "level": "REVIEW",
                      "message": "Motion is used but prefers-reduced-motion is never handled in the scanned files (it may live in a global stylesheet that was not scanned; opacity and colour fades can stay)", "code": ""})

    fixes = sum(f["level"] == "FIX" for f in found)
    if args.json:
        print(json.dumps({"files": count, "findings": found}, indent=2, ensure_ascii=False))
    else:
        for level in ("FIX", "REVIEW"):
            for rule in dict.fromkeys(f["rule"] for f in found if f["level"] == level):
                group = [f for f in found if f["rule"] == rule]
                print(f"\n{level}  {rule} ({len(group)}): {group[0]['message']}")
                for f in group[:15]:
                    if f["line"]:
                        print(f"  {f['file']}:{f['line']}  {f['code']}")
                if len(group) > 15:
                    print(f"  ... and {len(group) - 15} more (use --json for all)")
        print(f"\n{count} files scanned, {fixes} to fix, {len(found) - fixes} to review.")
    sys.exit(1 if args.strict and fixes else 0)


if __name__ == "__main__":
    main()
