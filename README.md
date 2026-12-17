# headful

Headless components handle behaviour and leave the look to you. headful is the look, and the feel.

It is one skill, `/craft`, that teaches coding agents design engineering: build an interface on [UI SDK](https://ui-sdk.dev) in the framework you ask for, then get the states, words, layout, colour and motion right.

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

It also loads by itself when you work on UI or say that something feels off.

## What it covers

| | |
| --- | --- |
| **What it does** | States and real content, forms and keyboard, overlays, tables and search, navigation and URLs, app layouts, accessibility, interface writing |
| **How it looks** | Layout and mobile, typography, colour and dark mode, surfaces and icons |
| **How it moves and runs** | When to animate, easing, springs, gestures, performance, modern CSS |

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
