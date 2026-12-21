import type { Registry } from '@polymorph/registry'

import { DEFAULT_SYSTEM } from '../plan'
import { chartsReference } from './screen-charts'
import { chatReference } from './screen-chat'
import { appReference, codeReference } from './screen-code'
import { richTextReference } from './screen-rich-text'
import { studioLiveReference } from './screen-studio'
import { all, commands, either, Facts, frameworkTable, skill, type SkillFile } from './facts'

export function screenSkill(registry: Registry, run: string): SkillFile[] {
  const f = new Facts(registry)
  const spacing = all(f.shared(['Stack', 'Inline', 'Grid'], ['gap', 'p', 'px', 'py']))
  const pages = f
    .tier('archetypes')
    .filter((name) => name.endsWith('Page'))
    .slice(0, 3)
    .map((name) => f.m(name))
  const body = `
# Build a screen with polymorph

Polymorph is a closed vocabulary of interface components, called members, and a set of lint rules,
the red rules, that keep design decisions out of application code. The theme decides every colour,
size, font and motion. A screen composes members, sets their props and binds content to them.

You reach the tools from a shell. Every command in this skill starts with the same words:

${commands(run, 'card --framework <framework>')}

If the session also has an MCP server named \`polymorph\`, its tools do the same jobs:
\`get_system_card\` for \`card\`, \`search_components\` for \`search\`, \`get_component\` for
\`component\`, \`validate\`, \`fix\`, \`emit_screen\` for \`emit\` and \`render_screen\` for \`render\`.
Pass the app's framework as \`framework\` to every one that takes it. \`--json\` on a verb prints the
tool's answer as JSON and nothing else, for a script that reads it. A server started for no
project, as a plugin's is, cannot read the framework from the project, and reads code as React's.

## 1. Find the framework and how the app writes screens

Read \`package.json\` and \`polymorph.json\` at the project root. A package may be listed under its
published name, \`@metamorph-labs/polymorph-<name>\`.

${frameworkTable()}

That is \`<framework>\` in every command below. A project that vendors members has their source under
the \`dir\` that \`polymorph.json\` names, usually \`src/polymorph/\`, and imports them from there.
Those files are the vocabulary: do not edit them to make a screen work.

Then look for screen specs: JSON files with \`"spec": "polymorph-screen/1"\`, usually in
\`src/screens/\`, each beside the component emitted from it. If the app has them, write the new
screen as a spec (step 4). Otherwise write it in the framework's own code (step 5).

Last, find the system the app wears: the documents \`vite.config\` names, or \`data-system\` on
\`<html>\`. A shipped system, such as \`${DEFAULT_SYSTEM}\`, is an example, and every product that
wears one looks the same. Before the first screen of a product, write its own system and palette
from its brief, then compile them (the \`polymorph-theme\` skill):

${commands(run, 'theme propose "<brief>" --name <product> --save')}

## 2. Read the card

${commands(run, 'card --framework <framework>')}

The card lists every member with its props, the values of a short union beside its prop (such
as ${f.m('Badge')}'s ${f.card(`tone=${f.values('Badge', 'tone').join('|')}`)}), its compound parts
(such as ${f.part('Table', 'Row')}), the icon roles, the token families, the red rules and the
exception ladder. \`polymorph/system-card.md\` holds the card as it was when the project was set up.
The command answers for the release it names. Read it once when the work starts. For one member
after that, \`component\` is shorter and has more: each prop's type, the fields of the data types
it takes, and its states.

A member or a prop that is not in the card does not exist. Do not invent one, and do not bring in
components from another interface library.

## 3. Choose the members

${commands(run, 'search date picker --framework <framework>', 'component DatePicker --framework <framework>')}

\`search\` takes plain words and finds members by name, purpose, prop or variant. With no words it
lists every member. \`component\` prints one member: each prop with its type and default, the
lawful variant and tone pairs, its states, its parts and what it depends on. A wrong name is
answered with suggestions and exit code 1.

- Lay out with ${f.m('Stack')}, ${f.m('Inline')} and ${f.m('Grid')} and their spacing props
  (${spacing}), which take steps of the space scale, never lengths. A ${f.m('Button')} fills a
  ${f.m('Stack')}'s column under ${f.v('Stack', 'align', 'stretch')}, the default, and keeps its own
  width in an ${f.m('Inline')}: a full-width button takes no prop.
- Start a page from a page archetype, such as ${either(pages)}, or from ${f.m('PageHeader')}.
  A sign-in page beside artwork is ${f.m('AuthPage')} with ${f.v('AuthPage', 'layout', 'illustrated')}
  and the picture in its ${f.p('AuthPage', 'illustration')}; on a phone it draws the form without
  the artwork.
  A collection of cards goes in a ${f.m('ListPage')} with ${f.v('ListPage', 'body', 'bare')},
  because cards do not nest and the body's panel is a card's surface. The picture at the top of a
  card or of a detail page is its ${f.p('Card', 'media')} (${f.m('DetailPage')}'s
  ${f.p('DetailPage', 'media')}).
- Show an icon with ${f.m('Icon')}, its ${f.roleProp('Icon')} one of the card's icon roles.
- Put text in ${f.m('Text')}, whose ${f.p('Text', 'tone')} and ${f.p('Text', 'size')} take the
  place of a colour or a font size, and a heading in ${f.m('Heading')}, whose
  ${f.p('Heading', 'level')} sets its rank.

Some screens have a procedure of their own. Read its file before you write the screen:

| The screen | Read |
| --- | --- |
| Is written in code, or is the container of an emitted spec | [references/code.md](references/code.md) |
| Needs the app around it: the root's providers, the router, the mode, a form, a toast, a dialog, navigation | [references/app.md](references/app.md) |
| Holds a conversation with a model | [references/chat.md](references/chat.md) |
| Draws a chart | [references/charts.md](references/charts.md) |
| Takes or shows formatted text, mentions or comments on words | [references/rich-text.md](references/rich-text.md) |

Three jobs are another skill's: a screen a model writes while the product runs
(\`polymorph-runtime-screen\`), an agent on the page that reads and operates the members
(\`polymorph-agent-bridge\`), and a SwiftUI or Compose screen (\`polymorph-native\`).

## 4. Write a spec, then emit it

The format is in [references/screen-spec.md](references/screen-spec.md). Check the spec, then
compile it into a component:

${commands(run, 'validate src/screens/inbox.json --framework <framework>', 'emit src/screens/inbox.json <out> --framework <framework>')}

\`validate\` lists each fault at its path, such as \`$.root.children[1]\`, with the nearest lawful
name or value for a wrong one, and exits 0 when the spec is lawful. It also emits the spec and reads
the screen with the red rules, so a spec it accepts emits. \`emit\` validates again, compiles the
spec, checks the output against the red rules, and writes nothing when either fails. \`<out>\` is the component
to write, with the framework's extension: \`.tsx\` for React and Solid, \`.vue\`, \`.svelte\`, and
\`.ts\` for an Angular standalone component.

The emitted component holds no state and no logic. A container you write renders it, owns the
state, and passes the data and the callbacks the spec declares as \`inputs\`.
[references/code.md](references/code.md) shows one. Never edit an emitted
file: change the spec and emit it again.

## 5. Or write the screen in code

Import members from the framework's vocabulary package, or from the vendored directory in a project
that vendors. [references/code.md](references/code.md) has the import line for each framework and
a worked screen, and [references/app.md](references/app.md) what the app wires around it. Then
check the file:

${commands(run, 'validate src/pages/Settings.tsx --framework <framework>')}

\`validate\` runs the red rules and also checks each member the file writes against the registry:
a member the vocabulary lacks, a prop a member does not take, a literal value its type does not
hold and a required prop left out are \`registry/*\` violations, each naming the nearest lawful
answer. It reads React and Solid TSX, Vue and Svelte components and Angular templates. It takes
several files. For a whole directory, use \`check\`, which reads each file in its own framework
with the red rules:

${commands(run, 'check src')}

The red rules do not read an HTML page. In an \`elements\` project, check a page by reading it
against the card.

## 6. Fix every violation

Each violation is a line with the file, the position, the rule and its message. Under it are the
lawful answers:

- \`fix\`: a rewrite with exactly one lawful answer. The \`fix\` command below applies them.
- \`use\`: the members, props or tokens the message names. A colour, size or spacing becomes a prop
  of a member, as \`component\` lists them. A clickable \`<div>\` becomes a ${f.m('Button')}. A
  glyph from an icon set becomes ${f.m('Icon')} with a role as its ${f.roleProp('Icon')}. A
  brand's own colour or icon is not written in a screen: the colour is pinned in the palette and
  the icon declared in the app's icon declaration (the \`polymorph-theme\` skill), and the screen
  then names the role or the brand's own icon name.
- \`climb\`: the rungs of the exception ladder that answer the rule. When no member, variant or prop
  fits, follow the \`polymorph-rules\` skill.

Apply every rewrite that has one answer, then work through what is left:

${commands(run, 'fix src/pages/Settings.tsx --framework <framework>')}

With \`--dry-run\`, \`fix\` prints the fixed code and writes nothing. Never add an \`eslint-disable\`
comment for a polymorph rule. Run \`validate\` again until it exits 0.

## 7. Look at the screen

${commands(run, 'render src/screens/inbox.json', 'render src/screens/inbox.json --data src/screens/inbox.data.json', `render src/screens/inbox.json --system ${DEFAULT_SYSTEM} --mode dark`)}

\`render\` draws a spec in a browser at a phone width (375 by 812) and a desktop width (1440 by
900), and lists the layout faults it measured in each. It writes the pictures into a directory
beside the spec, \`src/screens/inbox.render/\`, named for what it drew and the width:

| Drawn | Pictures |
| --- | --- |
| No data: each input sampled from its type, a list as empty | \`sampled-phone.png\`, \`sampled-desktop.png\` |
| \`--data <file>\`: the file's value for each input | \`populated-phone.png\`, \`populated-desktop.png\` |
| \`--empty <file>\`: its values laid over \`--data\`'s, a second drawing | \`empty-phone.png\`, \`empty-desktop.png\` |

The \`--data\` file is sample data for the pictures, which the app never reads: a JSON object keyed
by input name, kept beside the spec (\`src/screens/inbox.data.json\`). A callback input takes no
value there, because the page stubs it.

Without \`--system\`, \`render\` draws in the app's own pairing: the first system and its palette
that the \`polymorphTheme\` call in \`vite.config\` names, or else the pair \`polymorph.json\`
records. The reading's notes name the file it read. \`--system\` names a shipped system or the
path of a system document, \`--palette\` a shipped palette or the path of one (the system's when
left out) and \`--mode\` \`light\` or \`dark\` (the system's default when left out); \`axes\` lists
the shipped ones. An own document is drawn when the theme's laws admit it. A font family no
shipped system uses is drawn in its fallback stack, and the reading notes it.

Open the pictures and look at them, then read the faults:

| Fault | What to change |
| --- | --- |
| \`sideways-scroll\` | Something is wider than the window. Let an ${f.m('Inline')} wrap (${f.p('Inline', 'wrap')}), move actions into a menu, or use a member built to scroll. |
| \`clipped-text\` | Text does not fit its box. Shorten it, or give its container room. |
| \`small-target\` | Controls are too small or too close together. Use a larger size or more space between them. |
| \`cut-off\` | Content lies where nothing scrolls to it. Change the composition. |
| \`no-gap\` | Two members touch. Put them in a ${f.m('Stack')} or ${f.m('Inline')} with a ${f.p('Stack', 'gap')}. |
| \`page-edge\` | Content lies against the window or the page region with no inset. Set ${f.p('AppShell', 'contentLayout')} to \`page\` for a screen composed from controls, or build the screen on a page archetype, which insets itself. |
| \`stretched-control\` | A button spans a wide column. Set the column's ${f.p('Stack', 'align')} to \`start\`, or put the actions in an ${f.m('Inline')}. |
| \`blank-region\` | A picture, a frame or a member draws nothing. Give it its content, or show the member's empty state. |
| \`unseen-focus\` | A control's focus mark is hidden. Do not put the control in a box that clips it. |

Change the composition or a prop to fix a fault, never a style. The first \`render\` on a machine
may answer that its browser is missing, with the command that downloads it. Run that command once,
then render again.

For a screen written in code, start the app's dev server and draw the page it serves, at the
address and path the server prints:

${commands(run, 'render --url http://localhost:5173/settings')}

It draws the page at both widths, light and dark, measures it as it measures a spec and writes
the pictures to \`polymorph-render/localhost-5173-settings/\`. Only an address on this machine is
drawn. Read the pictures and the faults, and fix them as above.

## 8. Run the checks

${commands(run, 'check src')}

\`check\` runs the red rules over the directory whatever the project's lint config holds, and exits 1
on any violation. A screen test in a browser reads the faults \`render\` lists:
${f.x('measureLayout', '@polymorph/engine/testing')} from \`@polymorph/engine/testing\` measures the
page the test rendered, and ${f.x('focusAfter', '@polymorph/engine/testing')} returns where an
action left focus. The same entry waits for an overlay: await
${f.x('overlayOpenedBy', '@polymorph/engine/testing')} or
${f.x('overlayClosedBy', '@polymorph/engine/testing')} around the action that opens or closes one,
instead of a timer. Call ${f.x('resetToasts', '@polymorph/engine/testing')} after each test that
shows a toast, and with \`axe-core\` installed,
${f.x('accessibilityFaults', '@polymorph/engine/testing')} lists what axe finds. The
\`Find it in a test\` section of \`component\` gives the query that finds each part of a member,
such as \`getByRole('dialog', { name: title })\` for a ${f.m('Dialog')}'s panel. \`check\` reads the red rules and not a prop's type: a value no member takes,
such as a tone it does not have, passes it and fails the typecheck. \`validate\` refuses a literal
value, and a value computed when the page runs is the typecheck's. So run the project's own lint
and typecheck, as \`package.json\` names them. Its lint runs the red rules too
only when its ESLint config loads them: it imports \`@polymorph/rules\` or spreads the fragment
\`polymorph.eslint.mjs\` that \`init\` and \`add\` write.

## A design project

A design project is a folder of JSON files in the format Studio keeps a project in, often
\`design/\` in the repository:

| Path | Holds |
| --- | --- |
| \`project.json\` | The project's name, its main pairing, and its screens and blocks in order, by id |
| \`systems/\`, \`palettes/\` | The system and palette documents its pairings name |
| \`screens/<name>.json\` | One screen spec each, named for the screen in kebab case |
| \`blocks/<name>.json\` | A part that screens place, \`{ "$block": "blk_…" }\` |
| \`assets/\` | \`assets.json\`, and the files under \`fonts/\`, \`icons/\` and \`images/\` |
| \`canvas.json\`, \`comments.json\` | Where Studio draws each screen, and the comments on them |

Edit it as you edit code, with your own tools. Keep every \`id\` that is there and add none: a new
screen is a file in \`screens/\` with no ids, and the project gives them. A screen is a spec as in
step 4, and [references/screen-spec.md](references/screen-spec.md) lists what a design project adds
to one. Check the folder after each edit:

${commands(run, `project new design --system ${DEFAULT_SYSTEM}`, 'project check design')}

\`project new\` writes an empty project to start from: one system and its palette, the folder's own
or a house one. \`project check\` reads the folder as Studio reads it, prints each fault as
\`<file> <JSON path>: <sentence>\`, and exits 1 on one. \`--previous <folder>\`, a copy of the version
before, gives a screen whose ids were lost its ids back. \`new_project\` and \`check_project\` are
the MCP tools of the same jobs.

A designer sees and changes one screen in Studio, on the polymorph site. \`screen link\` prints a
link that opens it there with the blocks it places, in the pairing it wears in the project
(\`open_in_studio\` with \`screen\`):

${commands(run, 'screen link design/screens/checkout.json')}

The screen rides in the link's fragment, which no server reads. A link carries no images or icons,
so a screen that names one is refused: open the design project in Studio instead.

A designer can also let you work in the project they have open in Studio while they watch. Call
\`connect_studio\` and give them the code it answers, which they type into Studio. Then
\`get_studio_selection\` reads what they select, \`get_studio_project\` the project, and
\`apply_in_studio\` sends operations Studio checks and applies as steps they can undo. Studio is
the only writer then: change the project through it, not its folder.
[references/studio-live.md](references/studio-live.md) has the operations.

## What application code may not contain

- CSS files, \`<style>\` blocks, CSS-in-JS, or a stylesheet import other than a font package's.
- A \`style\`, \`className\` or \`css\` prop, on a member or a plain element, and a \`class\` on either
  in a framework that writes one. A declared zone lifts this for a plain element (the
  \`polymorph-rules\` skill).
- A colour (\`#7c3aed\`, \`rgb()\`, \`oklch()\`) or a length (\`12px\`, \`1.5rem\`) in a string.
- A raw \`<button>\`, \`<input>\`, \`<select>\`, \`<textarea>\` or \`<option>\`, or a click, key or pointer
  handler on a \`<div>\`, \`<span>\`, \`<li>\` or \`<a>\`.
- An import from an icon set, a motion library or a chart library, or an inline \`<svg>\`.
- A \`--pm-*\` custom property declared by the app.
- An \`eslint-disable\` comment for a polymorph rule.
`
  return [
    {
      path: 'polymorph-screen/SKILL.md',
      contents: skill(
        'polymorph-screen',
        'Build or change a screen, page, form, dialog or layout in an app that uses the polymorph ' +
          'UI library, in React, Vue, Svelte, Solid, Angular or an HTML page. Use for any UI ' +
          'work in a repository whose package.json depends on a @polymorph/* or ' +
          '@metamorph-labs/polymorph-* package, or that has a polymorph.json or ' +
          'polymorph/system-card.md. Covers reading the system card, choosing members, writing a ' +
          'screen spec or framework code, validating it against the red rules, fixing violations, ' +
          'emitting a spec, rendering it at phone and desktop width to read its layout faults, ' +
          'editing a Studio design project’s folder and checking it, and working live in the ' +
          'project a designer has open in Studio. ' +
          'Its references cover a screen written in code and its container, an AI chat or ' +
          'assistant screen, charts and dashboards, and rich text with mentions and comments.',
        body,
      ),
    },
    { path: 'polymorph-screen/references/screen-spec.md', contents: specReference(registry) },
    { path: 'polymorph-screen/references/code.md', contents: codeReference(registry, run) },
    { path: 'polymorph-screen/references/app.md', contents: appReference(registry, run) },
    { path: 'polymorph-screen/references/chat.md', contents: chatReference(registry) },
    { path: 'polymorph-screen/references/charts.md', contents: chartsReference(registry, run) },
    { path: 'polymorph-screen/references/rich-text.md', contents: richTextReference(registry) },
    { path: 'polymorph-screen/references/studio-live.md', contents: studioLiveReference() },
  ]
}

/** The spec format's outline, which does not change with the vocabulary. */
function specReference(registry: Registry): string {
  const f = new Facts(registry)
  const rungs = registry.exceptions.ladder
    .filter((rung) => rung.declaredAs !== null && rung.declaredAs !== 'patch')
    .map((rung) => rung.rung)
  return `# The screen spec: \`polymorph-screen/1\`

A screen spec is a JSON document that describes one screen: which members it composes, the value of
each prop, and the inputs its content is bound to. It has no field for a style and no expression
language. \`validate\` checks it against the vocabulary, and \`emit\` compiles it for the app's
framework.

\`\`\`json
{
  "spec": "polymorph-screen/1",
  "name": "KeysView",
  "purpose": "The API keys an integration uses, with a way to make another.",
  "inputs": [
    { "name": "count", "type": "string", "doc": "How many keys exist, already formatted." },
    { "name": "onCreate", "type": "() => void" }
  ],
  "root": {
    "component": "Stack",
    "props": { "gap": 5, "align": "start" },
    "children": [
      { "component": "Heading", "children": ["API keys"] },
      { "component": "Text", "props": { "tone": "secondary" }, "children": [{ "$": "count" }] },
      {
        "component": "Button",
        "props": { "variant": "solid", "tone": "accent", "label": "Create key", "onClick": { "$": "onCreate" } }
      }
    ]
  }
}
\`\`\`

## Fields

| Field | Meaning |
| --- | --- |
| \`spec\` | Always \`polymorph-screen/1\`. |
| \`name\` | PascalCase: the name of the component \`emit\` writes. |
| \`purpose\` | One sentence. It becomes the emitted file's doc comment. |
| \`inputs\` | What the screen is handed: \`{ "name", "type", "doc"? }\`. \`type\` is one TypeScript type, such as \`string\`, \`Ticket[]\` or \`(id: string) => void\`. Every binding names one of these, a callback included. |
| \`types\` | Optional. A module mapped to the type names the inputs use, emitted as \`import type\` lines. |
| \`root\` | One element: the screen's tree. Write it last. |

## Elements and values

An element is \`{ "component", "props"?, "children"?, "exception"? }\`. \`component\` is a member or
one of its parts (such as ${f.part('Table', 'Row')}), as the card lists them for the
app's framework.

A value, as a prop or a child, is a string, a number, a boolean, \`null\`, an element, a list, a
binding \`{ "$": "inputName" }\`, or a structured object \`{ "$object": { … } }\` for data a prop
takes.

A prop whose type is a node, such as ${f.m('Dashboard')}'s ${f.p('Dashboard', 'actions')} and
${f.p('Dashboard', 'primary')}, takes an element as its value, or a list of elements, which \`emit\`
writes as a fragment. This \`root\` is a dashboard whose action goes to another page and whose main
column is one ${f.part('Dashboard', 'Panel')} holding a chart. Its spec declares the inputs
\`byDay\`, \`loading\` and \`onNavigate\`:

\`\`\`json
{
  "component": "Dashboard",
  "props": {
    "title": "Support",
    "actions": {
      "component": "Link",
      "props": { "href": "/tickets/new", "variant": "button", "buttonVariant": "solid", "onNavigate": { "$": "onNavigate" } },
      "children": ["New ticket"]
    },
    "primary": {
      "component": "Dashboard.Panel",
      "props": { "title": "Opened and resolved" },
      "children": [
        {
          "component": "LineChart",
          "props": {
            "label": "Tickets opened and resolved by day",
            "data": { "$": "byDay" },
            "loading": { "$": "loading" },
            "series": [
              { "$object": { "key": "opened", "label": "Opened" } },
              { "$object": { "key": "resolved", "label": "Resolved" } }
            ],
            "x": { "$object": { "key": "day", "scale": "time", "label": "Day" } }
          }
        }
      ]
    }
  }
}
\`\`\`

A binding names a declared input, or a dotted path into one (\`draft.subject\`). It is never an
expression: no call, operator or index. A value the screen needs computed, such as a count or a
filtered list, is computed by the container and passed in as an input of its own.

Two values draw from an input, and neither computes. \`{ "$each": "replies", "as": "reply",
"key": "id", "element": { … } }\` draws the element once for each item of a list input, and
bindings inside it read the item (\`reply.body\`). \`{ "$when": "status", "cases": { "open": …,
"solved": … } }\` draws the case its value names: \`"true"\` and \`"false"\` for a boolean, the
literals for an input whose type is a union of string literals. Both stand only where elements
are drawn, among children or in a prop that takes a node. An action called with an item is
\`{ "$": "onOpen", "with": ["reply.id"] }\`. A screen drawn at run time takes neither form.

Content that is sometimes absent is otherwise a prop bound to an input that is empty while there
is nothing to show, on a member that draws nothing when it is given nothing.

## What a design project adds

A screen saved in a design project may hold more: a lasting \`id\` on the screen, each element and
each state; the pairing it wears, \`"theme": { "system": "plain", "palette": "zinc" }\`; the states
it is designed in, \`"states": [{ "id", "name", "data" }]\`, with an element's \`"states"\` naming
the ones it shows in; a block placed where an element goes, \`{ "$block": "blk_…" }\`; and an asset
where a prop takes text, \`{ "$asset": "ast_…" }\`. Keep each one a spec you change already has,
and add none: the design project gives ids. \`emit\` gives a screen with states a \`screenState\`
input, which says the state it shows, and exports each state's data beside the component, in a
constant named for the screen. A spec that places a block or an asset is emitted
where its design project is, which holds them.

## Exceptions

An element may declare a rung of the exception ladder (rungs ${rungs.join(' and ')} on a
primitive, and rung 3 as a \`patch\` prop) with the reason:

\`\`\`json
{
  "component": "DensityScope",
  "props": { "value": "compact" },
  "exception": { "rung": 2, "because": "A queue is scanned, so more rows per screen is worth more here." },
  "children": []
}
\`\`\`

## The loop

1. Write the spec from the card and the members \`component\` describes.
2. \`validate\` it. Each fault names its path and, for a wrong name, the nearest real ones.
3. Correct and validate again until it is lawful.
4. \`render\` it and read the pictures and the layout faults. Correct the composition and render
   again.
5. \`emit\` it into the app, and write or update the container that renders it.
`
}
