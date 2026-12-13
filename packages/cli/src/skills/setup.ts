import { FRAMEWORKS, type Registry } from '@polymorph/registry'

import { DEFAULT_SYSTEM } from '../plan'
import { movedReference } from './setup-moved'
import { packagesReference } from './setup-packages'
import { commands, either, skill, type SkillFile } from './facts'

export function setupSkill(registry: Registry, run: string): SkillFile[] {
  const frameworks = either(FRAMEWORKS.map((framework) => `\`${framework}\``))
  const systems = registry.theme.systems.map((system) => `\`${system.name}\``).join(', ')
  const body = `
# Set up polymorph

Polymorph is a UI library: a closed vocabulary of interface components for React, Vue, Svelte,
Solid and Angular, and as custom elements for an HTML page with no build, with a theme engine and
lint rules (the red rules) that keep design decisions out of application code. Its tools are one
npm package, \`@metamorph-labs/polymorph\`, which every command here runs. Always run that scoped
name: the unscoped \`polymorph\` package on npm is someone else's.

## The product's own system comes first

The systems and palettes polymorph ships are examples, and every product that wears one looks the
same. Before the first screen, write the product's own system and palette from its brief: its
colours, its fonts and its mood.

${commands(run, 'theme propose "<brief>" --name <product> --save')}

Edit the two JSON documents where the proposal guessed wrong, check them with \`theme validate\`,
then compile them: \`init --brief\` writes a new app that wears them, the Vite plugin compiles them
in an app with a build, and a page with no build links the sheet \`theme emit\` writes. The
\`polymorph-theme\` skill has every field and every check.

## Which route the repository is on

| You find | The route |
| --- | --- |
| No app yet | A new app: \`init\`, with \`--platform ios\` or \`android\` for a native one |
| \`@polymorph/*\` packages in \`package.json\`, often as npm aliases of \`@metamorph-labs/polymorph-*\` | Packages: the app installs the vocabulary |
| \`polymorph.json\` with \`files\`, and member source under its \`dir\` (\`src/polymorph/\`) | Vendoring: the members are copied into the repository as source the team owns |
| \`polymorph.json\` with \`"framework": "elements"\` | A page with no build: the elements are copied into a static directory |
| \`polymorph.json\` with \`"moved"\` | An app moving a screen at a time, on one of the routes above: [references/moved.md](references/moved.md) |
| An app with none of these | An existing app without polymorph: packages or vendoring, by the table below |
| \`Package.swift\` or an Xcode project with PolymorphUI, a Gradle build with \`dev.polymorph\` or \`com.github.metamorph-labs.polymorph\`, or a \`pubspec.yaml\` that names polymorph_tokens | A native app: the \`polymorph-native\` skill |

An existing app takes one of two routes:

| The team wants | Route |
| --- | --- |
| No member source in the repository, with fixes taken by raising the packages' version | Packages: a few manual steps |
| The members as source it can read and edit, with upstream changes taken by \`update\` | Vendoring: one command |

## A new app

${commands(run, 'init my-app --brief "<brief>" --name <product>', 'init my-app --brief "<brief>" --template app', 'init my-app --brief "<brief>" --framework vue', `init my-app --system ${DEFAULT_SYSTEM} --no-install`, 'init my-site --framework elements', 'init my-app --platform ios --id com.example.myapp', 'init my-app --platform android --id com.example.myapp')}

\`init\` writes a new Vite app into an empty directory: the packages, the product's own system and
palette proposed from \`--brief\` and named by \`--name\` (the directory's name when it is left
out), the red rules wired into ESLint and Stylelint, a first screen written as a spec and emitted,
the agent files (\`AGENTS.md\`, the skills, the MCP entries) and the system card. Then it installs
the packages with the package manager that ran it. It prints the words of the brief it could not
place: edit \`src/theme/<product>.system.json\` and \`src/theme/<product>.palette.json\` for them.
On a terminal with no \`--brief\` it asks for one. With no brief, or with \`--system\`, the app wears
a house system (${systems}) and its palette, as an example.

\`--framework\` takes ${frameworks}. \`--framework elements\` writes a page with no build that loads
the elements from copied files, and installs nothing; it wears a house system, and the page
links the sheet \`theme emit\` writes for the product's own. \`--template app\` writes a starter in
place of the first screen, in any framework but \`elements\`: an AppShell with a ListPage and a
SettingsPage, the app's own router given once to \`PageTransitions\`, and a test that measures
each page with \`measureLayout\`. Start there when the app has more than one page.

A brand that exists already is stated exactly in the theme's two documents: its exact colours as
the palette's \`pins\`, its shape and fonts in the system, and its own icons in an icon
declaration (the \`polymorph-theme\` skill).

\`--platform ios\` or \`--platform android\` writes a native app instead, from the platform's
starter: an Xcode project and a Swift package, or a Gradle build with its wrapper, with AppShell,
a list page, a settings page and tests. \`--name\` names the app (by default the directory's name
as MyApp), \`--id\` is its bundle identifier or application id (by default
\`com.example.<name>\`, which no store accepts, so ask the person for theirs), and \`--package\` is
the Kotlin package on Android. Polymorph is named at this release, by URL in \`Package.swift\` or by
its JitPack coordinates. It installs nothing; the \`polymorph-native\` skill takes over from there.

## A site a server renders, and a page with no build

Choose the package by what renders the page. A host that renders on the server uses the members of
the framework it renders, which render there and hydrate, so the first paint is the final layout.
The elements render only in the browser, once \`polymorph.js\` has loaded, so on such a host a page
shows nothing where an element is and then moves. \`init\` refuses \`--framework elements\` inside
such a project (\`--force\` writes it all the same, with a warning).

| The host | The package | What shows before script runs |
| --- | --- | --- |
| Next.js | \`@polymorph/react-ui\` | every member, hydrated |
| Astro with \`@astrojs/react\`, \`@astrojs/vue\` or \`@astrojs/solid-js\` | that framework's vocabulary | every member; one with no \`client:*\` directive stays server HTML, an island with \`client:load\` hydrates |
| Nuxt | \`@polymorph/vue-ui\` | every member, hydrated |
| SolidStart | \`@polymorph/solid-ui\` | every member, hydrated |
| Angular SSR | \`@polymorph/angular-ui\` | every member, hydrated with \`provideClientHydration()\` |
| SvelteKit | \`@polymorph/svelte-ui\` | nothing: the Svelte members render on the server but do not hydrate, so a route that holds them sets \`export const ssr = false\` |
| A server that writes HTML itself (Rails, Django, Laravel), htmx, Turbo, a static page | the elements | each element's written content as plain HTML, or its rendering once prerendered |

On Astro, a member with no directive brings its stylesheet only if the server build bundles the
\`@polymorph\` packages without Node's \`node\` condition: \`astro.config.mjs\` sets
\`vite.environments\` for \`ssr\` and \`prerender\` to \`resolve: { noExternal: [/^@polymorph\\//],
conditions: ['module', 'development|production'] }\`. The layout imports the theme module
\`polymorph add\` writes and inlines its pre-paint script first in \`<head>\`
(\`docs/consuming.md\`, "An Astro site").

The elements are for a page with no build and for HTML another system writes. A page among them
that must read before its script runs is prerendered: each element's member is rendered into the
page, and the element renders in place when the script arrives, with no layout shift.

${commands(run, 'prerender public/index.html --write', 'prerender pages/*.html --out dist')}

It reports each element it leaves as written (a closed overlay at the page's top level,
\`<poly-screen>\`) and exits 1 on a tag no element defines or an attribute its prop cannot read.
A page whose \`<head>\` links \`polymorph-base.css\` gets a link after it for each stylesheet its
prerendered members need, so they paint styled before the script runs; a page that links
\`polymorph.css\` needs none. A server that writes each response calls \`prerender(html)\` from
\`@metamorph-labs/polymorph/prerender\` instead; for a fragment, its report's \`sheets\` entry
names the stylesheets the page that holds it links after \`polymorph-base.css\`. Run it again
after an edit to the page: a prerendered page prerenders to itself.

## An existing app: vendoring

${commands(run, 'plan button dialog theme:pastel --framework <framework>', 'add button dialog theme:pastel --framework <framework>', 'diff', 'update')}

\`<framework>\` is the app's framework: the one \`polymorph.json\` records, or, in an app with no
\`polymorph.json\` yet, the one its \`package.json\` depends on (\`vue\` for a Vue app). Name it on
every \`plan\` and \`add\`. The first \`add\` records the framework in \`polymorph.json\`, and with no
\`--framework\` it records \`react\` and copies React members, whatever the app is written in.

\`plan\` prints what \`add\` would copy and install, and writes nothing. \`add\` copies the members you
name, and every member they need, as source into \`src/polymorph/\` (\`--dir\` changes it), installs a
theme (\`theme:<system>\`, or \`palette:<name>\` for a palette alone), adds the packages the members
import to \`package.json\`, and links the red rules into the project's ESLint and Stylelint configs.
Install the new dependencies afterwards with the project's package manager. \`polymorph.json\`
records each file with a hash of what was written.

A house theme is an example. The product's own system and palette are saved beside it, and
\`update\` compiles them and opens the app in them:

${commands(run, 'theme propose "<brief>" --name <product> --save --dir src/polymorph/themes', 'update')}

\`diff\` lists the files you have edited and the files that changed upstream. \`update\` copies again
the files you have not edited and keeps the ones you have; \`--force\` takes upstream's copy.

## An existing app: packages

The packages route installs \`@polymorph/engine\`, the framework's foundation and vocabulary, and
\`@polymorph/rules\` as npm aliases of their published names, adds the theme plugin to
\`vite.config\`, and spreads the red rules into the lint configs.
[references/packages.md](references/packages.md) has each step with the exact lines. \`init\` writes
the same files for a new app, so an app it wrote is a working example.

## An existing app, a screen at a time

An app too large to move at once sets polymorph up by its route, then lists the files that have
moved in \`"moved"\` in \`polymorph.json\`. The red rules, the lint and \`check\` hold only those
files, and every other screen keeps its own styles until it moves.
[references/moved.md](references/moved.md) has the procedure: the list, the old screens, the base
styles side by side, the old shell around a moved page, one light and dark choice, and what to
remove when the app has wholly moved.

## The agent's files

${commands(run, 'agents', 'agents --harness claude,codex', 'agents --dry-run')}

\`agents\` writes what a coding agent reads in this repository: a marked block in \`AGENTS.md\` (and a
\`CLAUDE.md\` that includes it), these skills in \`.claude/skills/\` and \`.agents/skills/\`, the MCP
server's entry for each harness (\`.mcp.json\`, \`.cursor/mcp.json\`, \`.codex/config.toml\`), and the
system card in \`polymorph/system-card.md\`. \`--harness\` takes \`claude\`, \`codex\`, \`cursor\`,
\`generic\` or \`all\`. It records what it wrote in \`polymorph/agents.json\`.

Run it again at any time, in a project that has these files already. Each file, block or server
entry is written where it is absent and replaced where it is as \`agents\` recorded writing it. One
someone edited, or one \`agents\` did not write, is kept and named as \`kept yours\`, and
\`--force\` replaces it. \`unchanged\` counts the parts already as this release writes them. Text
outside its block in \`AGENTS.md\` and other servers in an MCP config are left as they are.
\`--remove <harness>\` stops writing for a harness and removes the files only it reads that nobody
edited. An older release refuses to write over a newer one's files.

With Codex among the harnesses, the report ends with a \`codex mcp add\` line. It is for the
person to run once in their own shell: Codex reads \`.codex/config.toml\` only in a project it
trusts, and the line gives the server to Codex in every project. The project's files are complete
without it.

Each MCP entry runs \`${run} mcp --project <path>\`, which starts the server over stdio for the
harness's client. Run it by hand only to see that it starts. With \`--read-only\` in place of the
project it offers no tool that writes a file.

## Moving to a newer release

Every command in this skill names the release it runs. To move to a newer one, run the same
commands with the newer version in place of this one's. In every project, \`agents\` rewrites the
agent files and the card for that release. In a vendoring project, \`update\` copies the new
members. In a packages project, raise the ranges of the \`@polymorph/*\` aliases and of
\`@metamorph-labs/polymorph\` in \`package.json\`, and install.

## Check the setup

${commands(run, 'check src', 'card --framework <framework>')}

\`check\` runs the red rules over directories and files with no lint config and exits 1 on any
violation; where \`polymorph.json\` has a moved list it reads only those files. The card should
list the members the app uses.
`
  return [
    {
      path: 'polymorph-setup/SKILL.md',
      contents: skill(
        'polymorph-setup',
        "Add the polymorph UI library to a project, with a system and palette of the product's " +
          'own written from its brief, or set up the files a coding agent reads ' +
          'to work with it. Use when asked to start a new app with polymorph, add polymorph to an ' +
          'existing React, Vue, Svelte, Solid or Angular app or to an HTML page, move an existing ' +
          'app to polymorph a screen at a time, vendor polymorph components into a repository, ' +
          'move to a newer polymorph release, or write the ' +
          'AGENTS.md block, skills and MCP configuration for Claude Code, Codex, Cursor or another ' +
          'agent. It tells a new app, the packages route and the vendoring route apart.',
        body,
      ),
    },
    { path: 'polymorph-setup/references/packages.md', contents: packagesReference(registry, run) },
    { path: 'polymorph-setup/references/moved.md', contents: movedReference(registry, run) },
  ]
}
