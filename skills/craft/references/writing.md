# Interface Writing

Words are most of an interface. Good ones remove the need for a tooltip.

## Principles

- **Start with what matters.** People read the first two words and move on. "Export failed", not "We were unable to complete the export".
- **Use their word, not the code's.** "Team", not "Tenant". One thing has one name on every screen, in emails and in the docs.
- **Say it once.** A heading "Profile settings" with "Manage your profile settings here" below wastes a line.
- **Sentence case,** no full stop on labels, buttons and headings.
- **"You" for the person.** "Your projects" is enough: don't mix "my" and "your".
- If the product already has a voice, match it. Look at the neighbouring screens first.

## Buttons and Links

A verb and its object: "Create invoice", "Send invite". The label should make sense without reading the dialog around it.

| Weak | Better |
| --- | --- |
| OK / Yes | Delete project |
| Submit | Send request |
| Cancel / Cancel subscription (side by side) | Keep plan / End subscription |
| Click here | See the pricing guide |

Keep the verb through the whole flow: "Archive" opens "Archive this thread?" and ends with "Thread archived".

## Errors

What happened, and what to do next, in that order. No blame, no "Oops", no bare code. Offer a way out as a button when there is one. More examples in [states.md](states.md).

| Weak | Better |
| --- | --- |
| Invalid phone number | Add the country code, like +33 6 12 34 56 78 |
| Upload failed | That file is over 10 MB. Compress it or choose another. |
| Permission denied | Only admins can invite people. Ask Dana to add you. |

## Fields

- The label names the thing: "Work email". Help text says why or how, only if it isn't obvious, and stays visible while typing.
- A placeholder is an example of the format, never the label and never an instruction.
- Mark what is less common. If nearly all fields are required, write "optional" on the rest.
- State the limits before, not after: "Up to 5 files, 10 MB each".

## Empty, Loading, Done

- **Empty:** what will appear here and the first step. "No invoices yet. Create one to start getting paid."
- **Loading:** name the step if it takes more than a few seconds: "Importing 240 contacts".
- **Done:** say the result, not the effort: "Invoice sent to Dana". Nothing at all if the screen already shows it.

## Consequences and Consent

- Before something final, say exactly what is lost and whether it can come back: "Deletes 12 files for everyone. You can't undo this."
- Prices, renewal and data use go beside the button, not in the small print.
- No guilt in a refusal. "No thanks", not "No, I don't like saving money".
- Tick nothing in advance for the person.

## Writing That Can Be Translated

- Whole sentences with placeholders. Never glue pieces together: word order changes.
- Plurals through `Intl.PluralRules` or the i18n library: some languages have six forms. The rules follow the language of the words, not the browser's: `new Intl.PluralRules(document.documentElement.lang)`. Left to a French browser, an English page reads "0 invoice", because French puts zero in the singular. Numbers and dates still follow the person's locale.
- No idioms, no jokes that carry meaning, no text inside images.
