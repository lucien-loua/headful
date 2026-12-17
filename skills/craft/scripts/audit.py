#!/usr/bin/env python3
"""Scan front-end code for common UI polish mistakes. Read-only, no dependencies.

Usage:
    python3 audit.py [path ...]            # default: current directory
    python3 audit.py src --json
    python3 audit.py src --strict          # exit 1 if any FIX is found (for CI)

FIX    = almost always wrong.
REVIEW = often wrong, needs a human or Claude to look at the context.
"""
import argparse
import json
import os
import re
import sys

EXTS = {".css", ".scss", ".less", ".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".astro", ".html"}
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

    found, count, has_motion, has_reduced = [], 0, False, False
    for path in files_in(args.paths):
        try:
            if os.path.getsize(path) > MAX_BYTES:
                continue
            with open(path, encoding="utf-8", errors="replace") as f:
                raw = f.read()
        except OSError:
            continue
        count += 1
        ext = os.path.splitext(path)[1]
        text = strip_comments(raw, ext)
        has_motion = has_motion or bool(MOTION.search(text))
        has_reduced = has_reduced or bool(REDUCED.search(text))

        hits = [(m.start(), i, lv, msg) for i, lv, rx, msg in RULES for m in rx.finditer(text)]
        if FOCUS_STYLE.search(text):
            hits = [h for h in hits if h[1] != "outline-removed"]
        if ext in MARKUP:
            hits += check_tags(text)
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
