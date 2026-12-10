import type { Registry } from '@polymorph/registry'

import { MOVED_FIELD, MOVED_FILE } from '@polymorph/rules/moved'

import { commands, Facts } from './facts'

/**
 * The setup skill's reference for an app that moves to polymorph a screen at a time: the moved
 * list the lint fragments and `check` read (`@polymorph/rules/moved`), what stays as it is, how
 * the old styles and polymorph's base stylesheet share the page, the old shell around a moved
 * page, one light and dark choice for both, and what to remove when the app has wholly moved.
 */
export function movedReference(registry: Registry, run: string): string {
  const f = new Facts(registry)
  const field = `\`${MOVED_FIELD}\``
  const file = `\`${MOVED_FILE}\``
  return `
# Moving an app to polymorph a screen at a time

An app that is too large to move at once moves one screen at a time. Polymorph is set up by the
route \`SKILL.md\` picks (packages or vendoring; a Next.js app follows the Next.js steps of the
packages route), and the app lists the files that have
moved. The red rules hold only those files. Every other screen keeps its own styles and controls
until it moves.

## 1. The moved list

${field} in ${file}, at the project's root, lists the moved files as paths or globs from
the root. On the packages route there is no ${file}: create one that holds only the list.
\`add\` and \`update\` keep the list as it is.

\`\`\`json
{ "${MOVED_FIELD}": [] }
\`\`\`

- Write it with an empty list before the first screen moves, then run \`agents\`. The \`AGENTS.md\`
  block it writes then says that the app is moving and which files the red rules hold. An empty
  list holds no file; no list holds every file.
- When a screen moves, add its files: the screen, the components only it uses, and its
  stylesheets. An entry that names a directory, or ends in \`/\` or \`/**\`, holds every file below it.

  \`\`\`json
  { "${MOVED_FIELD}": ["src/views/Settings.vue", "src/settings/", "app/invoices/new/**"] }
  \`\`\`

- Files every screen shares (the router, the entry, the old shell, the old global stylesheet)
  stay out of the list until they move.
- \`polymorph.eslint.mjs\` and \`polymorph.stylelint.mjs\` read the list each time the lint runs, so a
  change to it needs no command. \`check\` reads it too, and says how many files it left out.

${commands(run, 'check src', 'check src/views/Settings.vue src/settings')}

## 2. The old screens stay as they are

A screen that is not moving is not held by the red rules, and it does not change. Do not restyle
it, fix it for the rules, or move a control in it. After each move, compare every old screen with
a build from before the move, in light and dark, at a phone width and a desktop width: the same
boxes, colours and type.

## 3. Base styles side by side

Polymorph's base stylesheet binds the page's body type and colours to the theme, sets
\`box-sizing\`, and removes the user agent's margins. It puts its rules in a cascade layer of its
own, \`polymorph-base\`. A rule in no layer wins over a layered rule whatever their specificity, and
a rule in a layer declared later wins over one in a layer declared earlier. So:

- The old app's global CSS, which is in no layer, wins over the base stylesheet, and the old
  screens look as they did. A member's own styles are in no layer either, so they win over the
  base stylesheet too.
- Load the base stylesheet as the route says (the theme import, or \`installThemes\` on Next.js).
  Do not leave it out, and do not write rules such as \`html body\` to outrank it.
- An app whose own CSS is in layers (Tailwind CSS 4 puts its reset in \`base\` and its utilities in
  \`utilities\`) declares polymorph's layer first, so its own layers come after it and win. The
  order of layers is the order their names first appear, so make this the first line of the app's
  global stylesheet, before its \`@import\` lines:

  \`\`\`css
  @layer polymorph-base;
  \`\`\`

- Where an old screen sets nothing itself, the base stylesheet still decides: border-box sizing,
  no margin on headings, paragraphs and lists, and the body's type and colours. An old screen
  that relied on the browser's defaults, or that takes its type from \`html\` as Tailwind's reset
  gives it, keeps them with a rule in the old global stylesheet, such as
  \`body { font: inherit; letter-spacing: inherit; }\`.

## 4. Old rules that reach members

A member draws real elements: \`<h1>\`, \`<button>\`, \`<a>\`, \`<table>\`, \`<input>\`. An old rule on a
bare element (\`h1 {…}\`, \`a {…}\`, \`button {…}\`) applies to the member's element for every
property the member does not set itself, and an old rule more specific than the member's class
(\`.content h1\`, \`#app a\`) wins over it. Find these rules in the old global stylesheets, and
keep each off the moved pages without changing its specificity, so the old screens do not change:

\`\`\`css
/* was: h1 { margin-bottom: 1rem; text-transform: uppercase; } */
h1:not(:where([data-moved] *)) {
  margin-bottom: 1rem;
  text-transform: uppercase;
}
\`\`\`

\`:where()\` adds no specificity, and \`data-moved\` is on the element that holds a moved page
(section 5). An old rule that sets the root's \`font-size\` (\`html { font-size: 62.5%; }\`) cannot be
kept off the moved pages: it rescales every \`rem\` size in the theme, so every member is drawn at
the wrong size. Tell the person, because the choice is theirs: convert the old CSS's \`rem\` values
and remove the rule, or move the whole app at once.

## 5. The old shell around a moved page

The shell (the navigation, the header, the sidebar) frames every screen, so it moves last, as
${f.m('AppShell')}, once no old screen needs it. Until then a moved page renders inside the old
shell.

A page member (${f.m('ListPage')}, ${f.m('FormPage')}, ${f.m('SettingsPage')}, ${f.m('DetailPage')})
pads itself and caps its own width from the theme. Where the old shell pads and caps its content
region, the two paddings add up. For a moved route, the old shell drops its own padding and width
cap around the page and puts \`data-moved\` on that region. The router says which routes have
moved: a route's \`meta: { moved: true }\` in Vue Router, or, on Next.js, a list of moved paths
that the shell's client component compares with \`usePathname()\`.

## 6. One light and dark choice

The theme's mode is \`data-mode\` on \`<html>\`.
${f.x('setMode', '@polymorph/engine/runtime')} from \`@polymorph/engine/runtime\` sets it to
\`'light'\`, \`'dark'\` or \`'system'\` and stores the reader's choice. Where the old app has a light
and dark switch of its own (a \`dark\` class on \`<html>\`, a component library's theme provider),
call \`setMode\` everywhere the old app sets its own mode, including where it first reads its
stored choice, so the old screens and the members follow one choice.

When a moved screen takes the switch, as a ${f.m('ModeSwitch')}, the old app follows polymorph's
mode instead: ${f.x('watchMode', '@polymorph/engine/runtime')} calls a listener on each change, and ${f.x('getMode', '@polymorph/engine/runtime')} reads
the mode applied (\`'light'\` or \`'dark'\`). In React, ${f.x('useMode', '@polymorph/react')} from
\`@polymorph/react\` reads both the preference and the mode. A React component that shows the mode
reads it with \`useMode\`.

\`\`\`ts
import { getMode, watchMode } from '@polymorph/engine/runtime'

watchMode(() => document.documentElement.classList.toggle('dark', getMode() === 'dark'))
\`\`\`

The pre-paint script sets \`data-mode\` before the first paint and does not set the old app's
class. Where the old screens read a class, add a script after it in \`<head>\` that sets the class
from \`data-mode\`, or an old screen flashes in the other mode on load. Where the old app stored
its own choice, the same script copies it into \`pm-mode\` once, before the pre-paint script reads
it, so a reader keeps the mode they chose.

## 7. On the Next.js route

\`add\` writes ${file}, which takes the list. The ESLint fragment loads \`stylelint\` as
well as \`eslint\`, so install both as dev dependencies even where the app lints only with
ESLint, or the lint cannot load the fragment.

## 8. Wholly moved

When the last screen and the shell have moved:

1. Remove ${field} from ${file}, so the red rules hold every file. On the packages route,
   delete the file if the list was all it held.
2. Run \`agents\`, so the \`AGENTS.md\` block no longer names a list.
3. Delete the old global stylesheets, the old controls and the old theme, the code that kept the
   old mode in step with polymorph's, the \`data-moved\` marks, and the \`@layer polymorph-base;\`
   line if the app's own layers went with the old CSS.
4. Run the lint and \`check\` over the whole app, and fix what they report.

${commands(run, 'agents', 'check src')}
`.trimStart()
}
