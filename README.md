<div align="center">

# Polymorph

**The UI library that gives your product its own design system, and keeps every screen true to it, on the web, iPhone and Android.**

Tell Polymorph how your product should look: your colours, your fonts, how rounded, how roomy,
how lively. It turns that into a complete, accessible set of components, and keeps every screen
true to it, whoever writes the screen: you, your team or an AI coding agent.

[![npm](https://img.shields.io/npm/v/@metamorph-labs/polymorph-react-ui?label=npm&color=444)](https://www.npmjs.com/package/@metamorph-labs/polymorph-react-ui)
[![License: MIT](https://img.shields.io/badge/license-MIT-444)](LICENSE)

![React](https://img.shields.io/badge/React-fff?logo=react&logoColor=61DAFB)
![Vue](https://img.shields.io/badge/Vue-fff?logo=vuedotjs&logoColor=4FC08D)
![Svelte](https://img.shields.io/badge/Svelte-fff?logo=svelte&logoColor=FF3E00)
![Solid](https://img.shields.io/badge/Solid-fff?logo=solid&logoColor=2C4F7C)
![Angular](https://img.shields.io/badge/Angular-fff?logo=angular&logoColor=DD0031)
![HTML](https://img.shields.io/badge/HTML-fff?logo=html5&logoColor=E34F26)
![SwiftUI](https://img.shields.io/badge/SwiftUI-fff?logo=swift&logoColor=F05138)
![Jetpack Compose](https://img.shields.io/badge/Jetpack_Compose-fff?logo=jetpackcompose&logoColor=4285F4)

[Website](https://polymorph.dev) · [Get started](https://polymorph.dev/start) ·
[Docs](docs/concepts.md) · [Releases](https://github.com/metamorph-labs/polymorph/releases)

</div>

<p align="center">
  <img src=".github/readme/themes.png" alt="The same orders screen in four themes: playful pink with gradient buttons, warm editorial brown, soft rounded teal, and a dark violet one" />
</p>
<p align="center"><sub>One screen in four themes. Nothing in the screen's code changes.</sub></p>

## Why Polymorph

- **It looks like you, not like us.** There's no house style to fight. You choose the colours,
  type, shape, density and motion, down to an exact brand hex, and every component follows.
- **One design, every platform.** React, Vue, Svelte, Solid, Angular, plain HTML, SwiftUI and
  Jetpack Compose all draw the same components from the same theme. A change to your brand
  reaches every platform at once.
- **A redesign is an edit, not a project.** Your look lives in a couple of small JSON files.
  Change the accent, round the corners or loosen the spacing, and every screen updates. No
  sweeping through stylesheets.
- **Screens stay on-brand, even when an AI writes them.** Lint rules catch a stray colour or a
  hand-rolled button the moment it's written, and say what to use instead. Coding agents get the
  same guidance through a plugin and an MCP server, so their screens look like yours.
- **Accessible by default.** Focus, keyboard and screen-reader behaviour are built in and tested
  on every component, in Chromium, Firefox and WebKit, and on iOS and Android.

## Get started

Create an app with a look of its own in one command. Give it a name and a few words about the
feel you want:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app \
  --name Acme --brief "calm, warm, deep green, rounded type"
cd my-app && npm run dev
```

Then build screens from ready-made pieces. This is a complete inbox page:

```tsx
import { Button, DataTable, ListPage } from '@polymorph/react-ui'

type Ticket = { id: string; subject: string; status: string }

export function Inbox({ tickets, onNewTicket }: { tickets: Ticket[]; onNewTicket: () => void }) {
  return (
    <ListPage
      title="Inbox"
      actions={<Button icon="add" label="New ticket" onClick={onNewTicket} />}
      empty={tickets.length === 0}
      emptyState={{ title: 'No tickets yet' }}
    >
      <DataTable
        label="Tickets"
        data={tickets}
        getRowId={(ticket) => ticket.id}
        columns={[
          { key: 'subject', header: 'Subject' },
          { key: 'status', header: 'Status' },
        ]}
        emptyState={null}
      />
    </ListPage>
  )
}
```

<p align="center">
  <img src=".github/readme/inbox.png" alt="The inbox page: a title, a green New ticket button and a table of five tickets with their status" />
</p>

No CSS, no class names, no colour values. The page takes its colours, type, spacing and motion
from your theme (here a soft, deep-green one), and looks right on a phone and on a desktop.

Prefer Vue, Svelte, Solid or Angular? Add `--framework vue` (or `svelte`, `solid`, `angular`).
Building a page with no build step? Use `--framework elements`. See [every platform](#every-platform)
below.

## Make it yours

Your look is a **system** (how it's built: type, shape, density, depth, motion) paired with a
**palette** (its colours). Pick a built-in one, ask for one in plain words, or write your own.

```sh
npx @metamorph-labs/polymorph theme propose \
  "playful, sunny yellow and hot pink, rounded friendly type, bouncy" \
  --name classmates --save --dir design
```

Already have brand colours? Pin them, and Polymorph works out the rest, including a dark mode
that still feels like you and text that always meets contrast:

```json
{
  "name": "acme",
  "accentHue": 338,
  "neutralHue": 40,
  "neutralTint": 0.012,
  "chromaBudget": "medium",
  "pins": {
    "light": { "bg.app": "#f7f1e3", "text.primary": "#2b1b2e", "accent.bg": "#6b2d5c" },
    "dark": { "bg.app": "#1e0f1f", "text.primary": "#f6ecdf" }
  }
}
```

<p align="center">
  <img src=".github/readme/brand.png" alt="The orders screen three times: the built-in black and white look, the same screen with cream and plum brand colours pinned, and its dark mode in deep plum" />
</p>

What you can set includes:

- **Colour.** Accent, neutrals and exact brand pins, in light and dark, with a high-contrast
  palette too.
- **Type.** Your own fonts for body, headings and code, and how heavy headings feel.
- **Shape and depth.** Sharp, soft or round corners; flat, outlined or raised surfaces.
- **Density.** Compact for data-heavy tools, roomy for consumer apps, or both in one product.
- **Motion.** How lively things feel, always reduced for people who ask their device for less.
- **Icons.** Your own drawings for any icon, and new icons of your own.

[The theming guide](docs/theming.md) has every option.

Here are four products built with Polymorph: the same components, four different brands. Each
picture opens the live app.

<p align="center">
  <a href="https://polymorph.dev/demos/studio/"><img src="apps/docs/public/demos/studio.jpg" width="49%" alt="Fernlight, a media library in soft pink with magenta accents" /></a>
  <a href="https://polymorph.dev/demos/ops/"><img src="apps/docs/public/demos/ops.jpg" width="49%" alt="Nightjar, an operations console in dark mode with teal accents" /></a>
  <a href="https://polymorph.dev/demos/sales/"><img src="apps/docs/public/demos/sales.jpg" width="49%" alt="Plumbline, a sales dashboard in warm coral and cream" /></a>
  <a href="https://polymorph.dev/demos/landing/"><img src="apps/docs/public/demos/landing.jpg" width="49%" alt="Fennel, a marketing site in deep berry and cream" /></a>
</p>

Read their code to see that a screen is only components and content, with no CSS and no class
names: [Fernlight](apps/fernlight), [Nightjar](apps/ops), [Plumbline](apps/sales) and
[Fennel](apps/landing). The [website](https://polymorph.dev) has every demo app.

### When you need something different

Real products have one-off moments, and Polymorph has a place for each, from small to large:

1. **A variant** the component already offers.
2. **A density or tone scope** for one part of a page.
3. **A small adjustment** to one instance, in your theme's own steps.
4. **A free zone** (`<Bespoke>`) where you can write anything you like, and
   `<ThirdParty>` to host a component from another library.
5. **A new component**, when the same one-off keeps coming up.

Every exception is listed in one inventory, so nothing slips through unnoticed. And if you ever
want to own a component outright, `polymorph add` copies its source into your repository.

## Every platform

<p align="center">
  <img src="apps/docs/public/demos/studio.jpg" width="62%" alt="Fernlight on the web" />
  <img src=".github/readme/fernlight-ios.png" width="17.5%" alt="Fernlight on iPhone" />
  <img src=".github/readme/fernlight-android.png" width="17.5%" alt="Fernlight on Android" />
</p>
<p align="center"><sub>Fernlight on the web, on iPhone in SwiftUI and on Android in Jetpack Compose, from one theme.</sub></p>

| You're building | Start with |
| --- | --- |
| a React app | `npx -y @metamorph-labs/polymorph@latest init my-app` |
| a Vue, Svelte, Solid or Angular app | the same, with `--framework vue`, `svelte`, `solid` or `angular` |
| a plain HTML page (static, server-rendered, htmx, Turbo) | the same, with `--framework elements`: `<poly-button>` and friends, no build needed |
| an iPhone or iPad app | the same, with `--platform ios`, or add this repository as a Swift package (`PolymorphUI`) |
| an Android app | the same, with `--platform android`, or `com.github.metamorph-labs.polymorph:ui` from JitPack |
| an existing web app | add the packages beside what you have, a screen at a time ([how](docs/consuming.md)) |
| a Flutter app | the design tokens only, in `platforms/dart` |

On iOS and Android the components behave like the platform's own controls: real sheets, real
pickers, native gestures. They're styled by the same theme as your web app, not a web view.

## For designers

- **Your decisions live in plain files**, in `design/`: the systems and palettes, the motion
  values, the icon roles, and one written spec per component that the code is tested against.
- **See your system on real screens in Studio.** Studio, the design tool on the website
  (`/studio`, in beta), shows your screens under your system as you change it. Each component's
  page on the website shows that component in every state.
- **Light and dark come from one palette.** You don't design every colour twice.
- **About Figma:** Polymorph doesn't sync with Figma. The theme files are the source of truth, and
  Studio is where you see them.

## Built for AI coding agents

Coding agents are good at writing screens and bad at keeping them consistent. Polymorph gives them
what they need to get it right:

- **A plugin for Claude Code and Codex**, and an **MCP server** for any agent, with tools to find
  components, check a screen and see it rendered at phone and desktop width.
- **One command** sets an existing project up for agents: `npx @metamorph-labs/polymorph agents`.
- **Screens an AI writes while your app runs.** Your product can let a model answer with a real
  form, a choice or a confirmation, drawn with your components as it streams in
  ([how it works](docs/run-time-screens.md)).

## Quality you don't have to check

- Every component's states are rendered and scanned for accessibility in every web framework, on
  Chromium, Firefox and WebKit.
- Every component's written behaviour (what happens on Escape, which element gets focus) is run
  as a test against every web framework.
- The iOS and Android apps are audited for accessibility, with no defect allowed.
- What your users download is measured against size budgets on every release.
- Server rendering is tested in React, with real Next.js and Astro builds, and in Vue, Solid and
  Angular.

Under the hood, the React components stand on React Aria and Radix, and the other frameworks on
Zag state machines.

## How it compares

shadcn/ui, MUI and Chakra UI are good libraries with large communities, and each is a sound choice.
Polymorph is for a product that wants its own look, kept on every screen and every platform.

|                               | Polymorph                                                         | shadcn/ui                                              | MUI                               | Chakra UI                       |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------- | ------------------------------- |
| Where the look comes from     | A theme made from your brief or your brand colours                | A neutral starting point you restyle in your own code  | Material Design, which you theme  | Its own default theme           |
| Styling in your screens       | None: screens use components and your theme only                  | Tailwind classes                                       | The `sx` prop and `styled`        | Style props                     |
| Keeps screens on-brand        | Lint rules stop a stray colour or a hand-made button               | Up to your reviews                                     | Up to your reviews                | Up to your reviews              |
| Web frameworks                | React, Vue, Svelte, Solid, Angular and plain HTML                  | React (community ports exist for others)               | React                             | React                           |
| iPhone and Android            | SwiftUI and Jetpack Compose, from the same theme                   | No                                                     | No                                | No                              |
| Owning the code               | Install the packages, or copy a component in with `polymorph add` | Copy the components in                                 | Install the packages              | Install the packages            |
| Maturity                      | Young, with a small community                                     | Widely used                                            | Mature and widely used            | Mature and widely used          |

## Questions you might have

**Will my app look like every other Polymorph app?**
No. The four products under [Make it yours](#make-it-yours) share every component, and look nothing alike. Your
theme decides the look.

**What if I need a component Polymorph doesn't have?**
Use [the free zone](#when-you-need-something-different) for a one-off, host another library's
component with `<ThirdParty>`, or copy a close match into your repository with `polymorph add` and
change it.

**Can I adopt it gradually?**
Yes. Add the packages beside your existing code and move a screen at a time. The lint rules come
in two stages, and you choose which files each one checks.

**What happens if Polymorph stops being maintained?**
You keep what you built. It's MIT licensed, `polymorph add` copies components into your own
repository, your theme is JSON you hold, and the tokens are ordinary CSS custom properties.

**Is it ready for production?**
It's young. The quality checks above run on every release, and changes that could break an app
only ship in a major version. The community is still small, so answers are more often in the docs
than in a forum. It's a good fit if you want your design kept consistent across screens and
platforms and you're happy to be an early user.

## Learn more

| Read | To learn |
| --- | --- |
| [docs/concepts.md](docs/concepts.md) | How Polymorph thinks: decisions, themes, components, platforms. **Start here.** |
| [docs/theming.md](docs/theming.md) | Systems, palettes, brand pins, fonts, icons and dark mode |
| [docs/consuming.md](docs/consuming.md) | Using Polymorph in your app, for each framework and platform |
| [docs/rules.md](docs/rules.md) | The lint rules and the ways to step outside them |
| [docs/native.md](docs/native.md) | SwiftUI and Jetpack Compose |
| [docs/harnesses.md](docs/harnesses.md) | Claude Code, Codex, Cursor and other coding agents |
| [docs/conversation.md](docs/conversation.md) | Building an AI chat screen |
| [docs/localisation.md](docs/localisation.md) | Other languages, and right-to-left layouts |
| [docs/architecture.md](docs/architecture.md) | Every package and how they fit together |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Working on Polymorph itself |

## Working on Polymorph

You'll need Node 24 and pnpm 11 (`corepack enable` picks up the right version).

```sh
pnpm install
pnpm exec playwright install chromium
pnpm dev          # the website, with Studio and every member's gallery
pnpm dev:samples  # Relay, the sample pages and the hosted components
```

Before a change merges, `pnpm gate:affected` runs the checks it touches.
[CONTRIBUTING.md](CONTRIBUTING.md) covers adding a component and releasing, and
[docs/verification.md](docs/verification.md) covers every check.

The pictures of the showcase screens in this README are drawn by `node scripts/readme-images.mjs`
from the specs in `.github/readme/showcase/`; run it after a change they show.

## License

MIT, see [LICENSE](LICENSE) and [NOTICE](NOTICE). The command line and MCP server collect nothing
([PRIVACY.md](PRIVACY.md), [TERMS.md](TERMS.md)).
