import type { Registry } from '@polymorph/registry'

import { DEFAULT_SYSTEM, ELEMENTS_DIR, ELEMENTS_THEME_SHEET } from '../plan'
import { all, commands, Facts, skill, SkillFactError, type SkillFile } from './facts'
import { documentsReference } from './theme-documents'

export function themeSkill(registry: Registry, run: string): SkillFile[] {
  const f = new Facts(registry)
  const pairings = registry.theme.systems
    .slice(0, 3)
    .map((system) => `\`${system.name}/${system.defaultPalette}\``)
    .join(', ')
  const plain = registry.theme.systems.find((system) => system.name === DEFAULT_SYSTEM)
  const basis = `${DEFAULT_SYSTEM}/${plain?.defaultPalette ?? ''}`.replace(/\/$/, '')
  // The default system's geometry sits one step under the roundest, which `rounder` sets: the
  // example of a base whose own value may already answer "slightly rounded". The exact form's
  // example names a geometry that the default system does not have, so it moves something.
  const geometry = registry.theme.axes.find((axis) => axis.name === 'geometry')?.values ?? []
  const held = plain?.axes['geometry'] ?? ''
  const roundest = geometry.at(-1) ?? ''
  if (geometry.indexOf(held) !== geometry.length - 2) {
    throw new SkillFactError(`${DEFAULT_SYSTEM}'s geometry is no longer one step under ${roundest}`)
  }
  const exact = geometry[1] ?? ''
  if (exact === held || exact === roundest) {
    throw new SkillFactError(`geometry has no value apart from ${held} and ${roundest} to name`)
  }
  // The catalogue systems that open a first visit in a mode of their own rather than the device's.
  const fixedModes = registry.theme.systems
    .filter((system) => system.defaultMode !== 'system')
    .map((system) => `${system.name} opens ${system.defaultMode}`)
  const fixed =
    fixedModes.length === 0
      ? 'Every catalogue system says `system`.'
      : `In the catalogue, ${all(fixedModes)}, and every other system says \`system\`.`
  // The Vite plugin's function, recorded once and named in code font and in a call.
  const plugin = f.x('polymorphTheme', '@polymorph/engine/vite')
  const call = `\`${plugin.slice(1, -1)}({ systems, palettes })\``
  const body = `
# Change the theme

In polymorph, how an app looks is two JSON documents. A **system** decides how the product is
built: its design axes (${all(f.axes().map((axis) => `\`${axis}\``))}), its fonts and its
defaults. A **palette** decides its colours, in a light and a dark mode. One system worn with one
palette is a **pairing**, chosen by \`data-system\` and \`data-palette\` on \`<html>\`. The members
read every value from the theme as \`--pm-*\` tokens, so the look changes when the documents change
and in no other way. Application code never writes a colour, a length, a font or a duration.

**The product's own system and palette come first, before the first screen.** The systems and
palettes polymorph ships are examples to start from or compare with, and every product that wears
one looks the same. Write the product's own from its brief (step 3): propose it, edit the JSON
where the proposal guessed wrong, \`theme validate\` it, then compile it (step 1).

A brand that exists already is kept as it is, on the web and in the iOS, Android and Flutter
token sources. Its exact colours are the palette's \`pins\`: the page,
the surfaces, the text, the borders and the accent, each in light and in dark (step 3). Its shape,
such as pill buttons, and its fonts are the system's (step 4). Its own icons are an icon
declaration (step 3). Pin what the brand states; do not approximate it with a hue.

Every command in this skill starts with the same words, the polymorph tools run from a shell. An
MCP server named \`polymorph\` gives the same answers through \`get_theme_axes\`, \`propose_theme\`,
\`save_theme\` and \`open_in_studio\`.

## 1. Find the app's theme

- An app \`init\` wrote: \`src/theme/<product>.system.json\` and \`src/theme/<product>.palette.json\`
  when it was given a brief, or \`src/theme/<system>.json\` and \`src/theme/<palette>.json\` for a
  house pairing, named in \`vite.config\` by ${call}, which compiles them when the app
  builds and again on each edit in development.
- A vendoring project: \`src/polymorph/themes/systems/\` and \`src/polymorph/themes/palettes/\`,
  compiled by \`add\` into the sheets beside them. After a hand edit, run \`update\`: it keeps the
  edited file and compiles the sheet from it. \`update --force\` puts the shipped document back and
  compiles from that. A system and palette under the app's own names go in the same two
  directories, each file named by its document's \`name\` (\`--save --dir src/polymorph/themes\`
  in step 3 writes them there): \`update\` compiles them, opens the app in its own system, and
  never writes or removes them. \`update\` puts back every shipped system and palette that
  \`systems\` and \`palettes\` in \`polymorph.json\` list, and no command removes one. To make the
  app's own theme the only one, delete the shipped names from those two lists by hand and run
  \`update\`: it deletes each shipped document as installed, keeps and reports one the app has
  edited (\`update --force\` deletes that too), and compiles the sheet without them. Keep a
  shipped palette the app's own system names as its \`defaultPalette\`.
- A page with no build: \`${ELEMENTS_DIR}/${ELEMENTS_THEME_SHEET}\`, compiled from a house
  system. With no build to compile the product's own pair, the page links the sheet
  \`theme emit --out\` writes from it (step 5) after \`${ELEMENTS_THEME_SHEET}\`, names the pair in
  \`<html data-system data-palette>\`, and writes the sheet again after each edit. The page links
  the stylesheet of each font the system names, too: without it, text draws in a fallback font,
  and the console says which.

## 2. See what can move

${commands(run, 'axes', 'axes --values')}

\`axes\` lists the axes and their values, the shipped systems and palettes, the colour roles and the
scales. \`--values\` adds each system's token values with its own palette. It lists no system
\`overrides\`, the single settings such as a text size, a heading or label weight, pill controls or
a control height: the reference (step 4) and \`theme schema system\` list every one.

## 3. Propose a theme from words

A new product starts here, from its brief, before its first screen:

${commands(run, 'theme propose "<brief>" --name <product> --save')}

The brief is the product in plain words: its colours, as a colour word or a hex, its fonts by
name or by kind (rounded type, a serif), and its mood. \`--name\` names the system and the palette
after the product. Edit the two saved documents where the proposal guessed wrong (step 4), check
them (step 5) and point the app at them (step 1). Then adjust with more words:

${commands(run, 'theme propose "calmer, warmer paper, more editorial"', `theme propose "denser and cooler" --based-on ${basis}`, `theme propose "geometry=${exact} denser" --based-on ${basis}`, 'theme propose "denser and cooler" --save --dir design')}

The answer lists what each word moved, the words that moved nothing, and the verdict of the
theme's laws. Each move is a proposal: check it against the axis's values in \`axes\`.

- A word for a direction, such as denser, airier, calmer or bolder, moves its axes one step each,
  along the order \`axes\` prints. The same word again moves one more step, until the end.
- A word for a place, such as rounder, sharper, flat or stark, sets the axis to that value, often
  its end: rounder is \`${roundest}\`, the roundest geometry.
- \`<axis>=<value>\` sets an axis to one of the values \`axes\` lists for it: \`geometry=${exact}\`.
  Use it for an exact value, and wherever a word would overshoot. An axis or a value \`axes\` does
  not list moves nothing, and the answer names the lawful ones.
- A word of degree (slightly, somewhat, a bit, a little, very, much, less) moves nothing, and the
  answer lists it under "not read" with why: "slightly rounded" moves geometry to
  \`${roundest}\` and reports "slightly". Name the value meant instead. "More" is read as the word
  after it: "more editorial" is "editorial".
- Some words set one of the system's \`overrides\` instead of an axis. Pill or capsule points every
  control's corner at the pill step (\`assign.radius.control\`), and pill badges or tags the
  badges' (\`assign.radius.detail\`). Bold, bolder, heavy or heavier straight before headings or
  titles draws the title steps one hundred heavier (\`type.titleWeight\`); bold or bolder alone is
  still the direction word above.
- Words apply in the order written, so of two that set one axis, the later one wins.
- The starting pairing's own value may already be the answer. \`${DEFAULT_SYSTEM}\` has \`${held}\`
  geometry, one step under \`${roundest}\`.

A typeface the brief does not name is a hand edit (step 4).

**Given a brand's existing colours, pin them. Never approximate a stated colour with a hue.** Write
the colours the brand states as a palette's \`pins\`, per mode, in a JSON file, and pass it:

${commands(run, `theme propose "calmer, more editorial" --based-on ${basis} --pins brand-pins.json --save --dir design`)}

\`\`\`json
{
  "light": { "bg.app": "#f7f1e3", "bg.surface": "#fffaf0", "text.primary": "#2b1b2e", "accent.bg": "#6b2d5c" },
  "dark": { "bg.app": "#1e0f1f", "bg.surface": "#2b1830", "text.primary": "#f6ecdf", "accent.bg": "#e3b5d6" }
}
\`\`\`

The palette carries each pin exactly, and the proposal reads the accent hue from the pinned fill and
the neutral hue and tint from the pinned page, so the greys the brand did not state sit beside the
ones it did. \`axes\` lists the roles a pin takes, and the reference has a brand's whole palette
and what a refusal of a pin says. A \`warning\` in the answer is not a refusal: it names a field
left unset and what that does.

\`--based-on\` starts from a shipped pairing, such as ${pairings}; either half may be left out. It
takes a shipped name, not the app's own document: a change to a document the app already has is a
hand edit. \`--save\` writes the two documents into
\`<dir>/systems/\` and \`<dir>/palettes/\` (the directory \`design\` when \`--dir\` is left out), and
\`--overwrite\` replaces files already saved under the same names. \`--save\` writes only in a
project: a directory with a \`package.json\` or a \`polymorph.json\`. Then point the app at them: in an
app \`init\` wrote, name the two files in ${plugin} in \`vite.config\`.

A designer sees and changes a theme in Studio, on the polymorph site. \`theme link\` prints a link
that opens the pair there, from the two documents, a shipped pair by name, or \`--proposal <file>\`
(what \`theme propose --json\` printed):

${commands(run, 'theme link design/systems/<product>.json design/palettes/<product>.json')}

The theme rides in the link's fragment, which no server reads. Studio exports the designer's
changes as the two documents.

A brand's own icons are declared, never imported in a screen. An icon declaration beside the
theme names a drawing for a role the brand redraws and for each icon of its own:

\`\`\`json
{ "roles": { "delete": "icons/trash.svg" }, "icons": { "damson": "icons/damson.svg" } }
\`\`\`

Name it in ${plugin} as \`icons: 'src/theme/icons.json'\`, or write the module an app without the
plugin imports before it renders, by a relative path:

${commands(run, 'icons src/theme/icons.json --out src/brand-icons.ts')}

Each path is an SVG file, relative to the declaration, on the 24 grid, painted with
\`currentColor\` so it takes its text's colour and the theme's stroke and size. An outline icon
states \`fill="none"\` and \`stroke="currentColor"\`, and a filled one \`fill="currentColor"\`; the command names
a drawing it refuses and the fix. A role the declaration leaves out keeps Polymorph's drawing, so
a brand redraws one icon or all of them. A page with no build loads the module that
\`icons <declaration> --out <file>.js\` writes. A member's \`icon\` then takes the role as before, or the brand's
own name. On iOS and Android the pinned colours and the shape arrive in the generated tokens,
and the app installs its own images for icon roles at its root (the modifier pmBrandIcons in
SwiftUI, ProvidePMBrandIcons in Compose). Icon names of the brand's own are drawn on the web
only.

## 4. Edit a document by hand

[references/documents.md](references/documents.md) has every field a hand edit touches, with the
values each takes.

| To change | Edit |
| --- | --- |
| Corners, shadows, density, contrast, type voice, tinted surfaces, motion, ornament, across the system | the system's \`axes\` |
| Typefaces | the system's \`fonts\`: \`body\` draws text, \`heading\` the headings and titles from \`text.lg\` up (in \`body\` when the system has no \`heading\`), and \`display\` only ${f.m('Hero')}'s title |
| Text sizes, how heavy (bold) headings and control labels are, capitals in badges and table headers, a filled chip, card and dialog padding, how far shadows reach and the shadow cards rest on, one radius, space or control height step (48px buttons) | the system's \`overrides\` |
| The accent hue, a gradient, the tint of the greys, how loud colour is | the palette's \`accentHue\`, \`gradientHue\`, \`neutralHue\`, \`neutralTint\`, \`chromaBudget\` |
| A brand's exact colours: the page, the surfaces, the text, the borders, the main button, its label, the links, the focus ring | the palette's \`pins\`, per mode |
| The hue of the greys, when the brand has greys of its own or the accent must not tint them | the palette's \`neutralHue\`: set it on purpose, never leave it to the accent by accident |
| Colours for a reader who asks for more contrast | a second palette, named by \`moreContrast\` |
| Chart colours | the palette's \`accentHue\`: chart colours have no field |
| Pill buttons and fields | the system's \`overrides\`: \`{ "assign": { "radius": { "control": "pill" } } }\` |
| Pill buttons alone, with fields left on the corner step | the system's \`overrides\`: \`{ "exceptions": [{ "component": "button", "family": "radius", "class": "control", "step": "pill", "because": "the brand's buttons are capsules" }] }\` |
| Dark mode | a brand's own dark colours are \`pins.dark\`; with none stated, nothing: every palette derives both modes (step 7) |

A brand colour gives the palette its \`accentHue\`. \`theme hue\` reads the colour in OKLCH, the
space the engine derives every colour in, and prints the hue in whole degrees as \`accentHue\`
takes it:

${commands(run, 'theme hue "#1F4FD8"')}

Quote the colour, because a shell reads \`#\` as the start of a comment. A grey has no hue, so the
answer names no \`accentHue\` for it, and a palette whose \`chromaBudget\` is \`none\` draws its
accent from the greys. The hue alone does not put the brand's colour on the main button, because
the engine derives the fill's lightness and chroma: pin it (the reference has the whole palette).
The same holds for a brand's page, text and borders: a hue and a tint give greys near them, and a
pin gives the colour itself.

A palette that leaves \`neutralHue\` unset draws its greys at the accent's hue, so a plum accent
gives lilac greys. Given a brand, set \`neutralHue\` deliberately: the hue of the brand's page or
greys (\`theme hue\` prints it), or the accent's hue when the tint is meant. \`theme validate\`
prints a \`warning\` while it is unset and a reader would see the tint.

A system or palette the app writes for itself, not from the catalogue, is a guest. It answers to
the laws every shipped pairing answers to, and the reference lists them.

## 5. Check it, and answer a refusal

${commands(run, 'theme validate src/theme/<system>.json src/theme/<palette>.json', 'theme emit src/theme/<system>.json src/theme/<palette>.json --out theme.css', 'theme schema system --out src/theme/system.schema.json')}

\`theme validate\` admits a system and a palette under the laws every shipped pairing passes, in
both modes. A lawful pair prints \`lawful\`, the chart cap, the font packages to install, each
\`warning\` and the catalogue laws a guest is exempt from. A warning does not refuse the pair; it
names a field left unset and what that does, such as greys that take the accent's hue. Install each font package it names with the app's package
manager: the build imports them. A third path is the more-contrast partner the palette names;
without it, the partner is read from \`<name>.json\` beside the palette. \`theme emit\` prints the
stylesheet the pair compiles to, or writes it with \`--out\`, to read or hand to someone. It is not
how the app wears a theme: the build compiles the documents (step 1), and a copied sheet stops
following them. \`theme schema\` writes the JSON Schema of a system or a palette, for an editor,
which checks a document whose \`$schema\` key names it. \`theme validate\` and the Vite plugin
accept that key in either document and ignore it.

A refusal exits 1 and lists each fault with its law:

\`\`\`text
unlawful — 2 fault(s):
  [contrast] acme/acme-blue (light): accent.contrast on accent.bgHover reached Lc 35.8, floor is 60. accent.contrast is chosen against accent.bg, which the palette pins in light mode.
  [contrast] acme/acme-blue (light): accent.contrast on accent.bgActive reached Lc 31.3, floor is 60. accent.contrast is chosen against accent.bg, which the palette pins in light mode.
\`\`\`

This palette pins a pale \`accent.bg\` and leaves its hover and pressed fills derived. Pinning
\`accent.bgHover\` and \`accent.bgActive\` near the pinned fill makes it lawful.

| Law | What failed | Change |
| --- | --- | --- |
| \`schema\` | A value off its range, a key the document does not take, a missing partner | The field the message names, as it says |
| \`contrast\`, \`gradient\`, \`glass\` | A text or focus colour under its floor in one mode | The seed or pin the message names |
| \`coherence\`, \`resolution\` | The derived values contradict an axis, or no colour reaches the floor | The axis or seed the message names |

The Vite plugin fails the build, and \`add\` fails, with the same messages. Answer a refusal in the
documents. A stylesheet or a \`--pm-*\` property written by the app is checked by no theme law, and
the red rules refuse it.

## 6. Wear a shipped theme

The shipped systems and palettes are examples. Wear one to compare, or while the product's own is
written (step 3), not as the product's theme.

${commands(run, 'add theme:pastel --framework <framework>', 'add palette:orchid --framework <framework>')}

\`<framework>\` is the app's framework, as the \`polymorph-setup\` skill tells it. In a vendoring
project, \`add theme:<system>\` installs a shipped system with its own palette and its fonts, and
\`add palette:<name>\` a palette alone, which any installed system can wear. In a page with no
build, \`add theme:<system>\` compiles it into the theme sheet.

An app that compiles its theme with the Vite plugin wears the documents \`vite.config\` names. To
wear a shipped pairing there, save it as two documents of the app's own: words the table does not
know move nothing, so the proposal holds the shipped pairing's axes, fonts and colour seeds. Both
documents are saved under a name of their own, \`<system>-variant.json\`. Then name the two saved
files in ${plugin}.

${commands(run, 'theme propose "as shipped" --based-on journal/umber --save --dir src/theme')}

## 7. Light and dark

Every pairing has a light and a dark mode, both from the one palette, so there is no second
palette to write. A brand's own dark colours are that palette's \`pins.dark\`, and a mode with no
pins is derived. The mode is \`data-mode\` on \`<html>\`, which the pre-paint script sets
before the first paint: to the reader's stored choice, or on a first visit to the system's
\`defaultMode\`. \`light\` and \`dark\` open a first visit in that mode whatever the operating
system's mode, and \`system\` follows the operating system's mode as it changes. Hydration applies
the same default and does not store it, so the reader wears it until they choose a mode. To open
an app dark, set \`defaultMode\` to \`dark\` in the system document; the Vite plugin and \`add\`
build the pre-paint script from it. ${fixed}

- A light and dark toggle is ${f.m('ModeSwitch')}: \`<ModeSwitch label="Appearance" />\` offers
  light, dark and system, and applies and stores the choice itself. It sits in a toolbar, a menu's
  header or a settings row: in an ${f.m('AppShell')}, the \`trailing\` slot of its ${f.p('AppShell', 'topbar')},
  not ${f.m('PageHeader')}'s ${f.p('PageHeader', 'actions')}, which hold the page's own actions. In a
  page with no build it is \`<poly-mode-switch label="Appearance">\`.
- From code, ${f.x('setMode', '@polymorph/engine/runtime')} from \`@polymorph/engine/runtime\`
  applies \`'light'\`, \`'dark'\` or \`'system'\`, which follows the operating system again.
  ${f.x('useMode', '@polymorph/react')}, from the framework's foundation package, reads the current
  choice.
- One region in the opposite mode is ${f.m('ToneScope')} with ${f.v('ToneScope', 'value', 'inverse')}.

## What not to do

- No colour, length, font or duration in application code, and no \`--pm-*\` property declared by
  the app. A value the theme does not derive belongs in the system or palette document.
- No stylesheet that overrides a member, and no sheet from \`theme emit\` installed as the theme
  of an app that compiles its documents. A member's look is the documents'.
- No house pairing worn as the product's theme. It makes the product look like every other one
  that wears it.
- No branching on which theme or mode is active. A subtree that needs another density or the
  inverse tone uses ${f.m('DensityScope')} or ${f.m('ToneScope')} (the \`polymorph-rules\` skill).
`
  return [
    {
      path: 'polymorph-theme/SKILL.md',
      contents: skill(
        'polymorph-theme',
        'Write the system and palette of a product built with polymorph from its brief, before ' +
          'the first screen, or change how the app looks, its colours, type, density, shape, motion ' +
          'or overall feel, or how it offers light and dark mode. Use when starting a product, when ' +
          'an app wears a shipped (house) system, when asked to restyle or ' +
          'rebrand a polymorph app, to make it calmer, denser, warmer, darker or more editorial, ' +
          'to pick or adjust a theme, system or palette, to set an exact brand colour or turn a ' +
          "brand's hex colour into a palette's accentHue, to set a font or " +
          'a type size, to add a dark mode toggle or a more-contrast palette, to edit a system or ' +
          'palette JSON document, when polymorph theme validate or the build reports a theme ' +
          'law, or when tempted to write a colour, font or length in application code. Proposes ' +
          'a theme from plain words, checks it against the theme laws and saves it.',
        body,
      ),
    },
    {
      path: 'polymorph-theme/references/documents.md',
      contents: documentsReference(registry, run),
    },
  ]
}
