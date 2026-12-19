# headful

Headless components handle behaviour and leave the look to you. headful is the look, and the feel.

It is one skill, `/craft`, that teaches coding agents design engineering: build an interface on [UI SDK](https://ui-sdk.dev) in the framework you ask for, then get the states, words, layout, colour and motion right.

## Why

Coding agents already build interfaces that work. What they skip are the details that make one feel finished: a loading state and an error state, a form that keeps what was typed when saving fails, a menu that works from the keyboard, motion that never makes you wait, a theme switch that doesn't flicker. craft gives the agent those rules, with tested code, so you don't have to ask for each one.

## Install

With [skills.sh](https://skills.sh), for Claude Code, Cursor, Codex and others:

```bash
npx skills add lucien-loua/headful
```

Recommended beside it, for the component APIs:

```bash
npx skills add vercel-labs/ui --skill ui-sdk
```

As a Claude Code plugin:

```
/plugin marketplace add lucien-loua/headful
/plugin install headful@lucien-loua
```

The plugin names the skill `/headful:craft`. Install with skills.sh if you want the short `/craft`.

## Use

```
/craft build a row actions menu for the invoices table, in Vue
/craft polish PricingCard.svelte
/craft review src/settings
```

It also loads by itself when you create or change a page, screen or component, style or animate something, ask for a front-end review or a UI audit, or say that a screen feels off, slow, cheap or unfinished, even without mentioning design. With no target, it takes the UI files changed most recently. It has nothing to offer for back-end code, scripts or databases.

## What it does

**It picks a mode from your request.**

| You ask for | It |
| --- | --- |
| Something new | Builds it, in the order below |
| Something existing improved | Finds the causes first, then fixes that component only |
| An opinion, review or audit | Writes a report and leaves the files alone |

**It builds in a fixed order**, because each layer hides flaws in the next: animating a screen with no error state is decoration.

1. Read the project: framework, component library, styling, tokens, conventions.
2. States and real content: loading, empty, error, long text.
3. Semantics, focus and keyboard.
4. Spacing, hierarchy and type.
5. Surfaces and colour, in both themes.
6. Motion, last.
7. Look at the result in a browser at 375px and 1280px, in both themes, with the keyboard only. Without a browser tool, it says what it could not check.

**It reviews like a colleague.** It runs the audit script below, then reads the components anyway, since a pattern scanner can't see a swallowed error or a missing state. The report answers your question first, in two or three sentences, then gives Before/After tables with `file:line`, ordered by what blocks people before what merely looks off, and ends with the three changes to make first.

**An example.** Ask for an order search in Vue. Without the skill, agents tend to write an `<input>` over hand-made rows. With it, you get UI SDK's `Command` with `useAsyncOptions`, so stale requests are cancelled; different messages for "no results" and "couldn't load, try again"; keyboard navigation; the result count announced to screen readers; and rows that dim only when loading takes longer than 300ms.

## What it covers

| | |
| --- | --- |
| **What it does** | States and real content, choosing the right control, forms and keyboard, overlays, tables and search, navigation and URLs, app layouts, accessibility, interface writing |
| **How it looks** | Layout and mobile, text that runs out of room, typography, colour and dark mode, surfaces and icons, scroll bars |
| **How it moves and runs** | When to animate, easing, springs, gestures, scroll-driven scenes, a holographic card, continuity between screens, layout shift, performance, modern CSS |

Each topic is its own file, read only when the task needs it.

## Opinions

- Your project's conventions win over the skill's values.
- UI SDK for behaviour, unless the project already has a component library or can't take a dependency.
- Any framework: React, Vue, Svelte, Solid, Angular, custom elements or plain HTML.
- Motion is native CSS or the Web Animations API, without an animation library.

## Audit script

The skill bundles a read-only scanner that needs only Python 3. It also runs on its own, for example in CI:

```bash
python3 skills/craft/scripts/audit.py src --strict
```

`--strict` exits with 1 when it finds something that is almost always wrong. `--json` prints the findings as JSON.

## License

MIT

headful is an independent project, not affiliated with Vercel or UI SDK.
