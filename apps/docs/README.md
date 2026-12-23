# @polymorph/docs

The website, a React app. Every page renders with the real vocabulary (the closed set of
components; each one is a _member_), in its React rendering `@polymorph/react-ui`, under the
pairing (a system plus a palette) a visitor chooses. Its facts come from the generated registry
and from `docs/`, so the site cannot drift from the code.

## Running it

From the repository root:

```sh
pnpm dev          # this site, served by Vite (pnpm dev:docs is the same)
pnpm site         # build it and write every page as static HTML into apps/docs/dist
pnpm dev:samples  # the samples app, apps/samples: Relay and the sample pages
```

`predev` first runs the registry generator (`packages/registry/bin/registry.js`, which
`pnpm registry` also runs). It regenerates `registry/registry.json` and `src/fonts.gen.ts` (both
gitignored). Vite prints the local URL. `pnpm build` at the root builds every app under `apps/`,
this site among them.

## The shell

`src/App.tsx` is the shell: an `AppShell` with its navigation in the top bar, the route table, and
the footer. The top bar holds the search button, the theme control (`src/shell/ThemeControl.tsx`:
system, palette and mode, which write attributes on `<html>` and persist in `localStorage`) and a
link to the repository. `src/site.ts` holds the site's name, description and addresses.

`src/pages.ts` names each page as a lazy chunk that can be loaded ahead of the first render.
`src/main.tsx` loads the chunk for the address before it renders, so a page that arrived as
static HTML is replaced by the same page and never by an empty frame. `src/meta.ts` sets the
title, the description and the sharing tags of each page. The title of a guide or of a
component's page also names the index above it (`Motion · Guides · Polymorph`), so a guide and a
page of one name differ. When the build knows the site's address, each page a search engine may
list also carries its schema.org facts as JSON-LD (`src/page-head.ts`): the landing page says what
the site and the project are, every other page lists its breadcrumbs, and a guide says it is an
article.

## Pages

| Route | Page | Code |
| --- | --- | --- |
| `/` | The landing page: a sample screen a visitor re-themes, one spec emitted for each web framework, and what an agent reads | `src/pages/HomePage.tsx`, `src/home/` |
| `/install` | Getting started: the CLI, each framework and platform, vendoring, a theme of your own, the MCP server | `src/pages/InstallPage.tsx` |
| `/guides` | The guides, grouped | `src/pages/GuidesPage.tsx`, `src/guides.ts` |
| `/guides/<slug>` | One guide, which is a file in `docs/`, with its table of contents | `src/pages/GuidePage.tsx` |
| `/components` | Every member, by tier | `src/pages/ComponentsPage.tsx` |
| `/components/<slug>` | One member: its states rendered live, how to write it, its props, tokens and contract | `src/pages/ComponentDetailPage.tsx`, `src/components/` |
| `/systems` | Every house system in its own pairing: axes, fonts, palette, specimen | `src/pages/SystemsPage.tsx` |
| `/tokens` | Colour roles, the type ramp and the scales, painted with the live pairing | `src/pages/TokensPage.tsx` |
| `/motion` | Every motion pattern, re-triggerable, at each temperament | `src/pages/MotionPage.tsx` |
| `/principles` | The exception ladder and the red rules, from the registry | `src/pages/PrinciplesPage.tsx` |
| `/studio` | Studio, the design tool, in beta: New, Open and Save, the preview, the design panel and the history panel ([studio.md](../../docs/studio.md), [studio-internals.md](../../docs/studio-internals.md)) | `src/studio/`, `src/harness/studio/` |
| any other address | A page that says the address has no page | `src/pages/NotFoundPage.tsx` |

`src/router.ts` is the router: it reads the address, and it turns a click on a link to a page of
the site into a navigation. A link to a file the site serves (`/llms.txt`) is left to the browser.

Studio is the one page that is a tool. It fills the shell's content region, which does not scroll
there, and has no footer. It wears the site's default pairing whatever the system switcher says,
so its own interface keeps one look. Its modules are in `src/studio/` and the pieces no member can
be in `src/harness/studio/` ([README](src/harness/studio/README.md)). Only `src/pages.ts` loads
them, by a dynamic import, so no other page's files include them (`src/studio-split.test.ts`), and
the site check holds Studio's files to a size budget (The static site, below).

The guides are the files in `docs/`. `src/guide-catalogue.ts` puts every file there in a group
and an order, and `src/guide-links.ts` rewrites each file's links: a link to another guide becomes its route, a link to a
member's spec becomes the member's page, and a link to any other file in the repository becomes
its address on GitHub. A guide keeps the
plain register its file is written in. The page copy around it speaks to the visitor.

The search (`src/SiteSearch.tsx`, `src/search.ts`) opens from the top bar, with `/`, and with
Cmd+K or Ctrl+K. It finds pages, members, guides and the `##` sections of each guide.

A component page renders the member's states fixture (`*.states.tsx`) live. An entry may reach
outside the page: a modal overlay makes the page inert, an open panel renders outside the page's
root, and a fixed-position element sits over the page. When any entry does one of these, the page
moves every entry into its own iframe. `frame.html` is a second Vite entry, booted by
`src/frame.tsx`. `src/FixtureFrame.tsx` is the iframe. It mirrors the page's theme attributes
into the frame, and it loads a frame only when it is near the screen, two at a time, because a
page of frames loaded at once exhausts the browser's connections. An address that names a member
and no entry, `/frame.html?component=<member>`, draws the member's whole gallery in the frame
document alone (`src/harness/Gallery.tsx`). The layout scan (`pnpm layout`) and `pnpm proof` open
every gallery they measure or shoot there.

`src/components/` holds what the two component pages share: the catalogue the index lists and
filters (`catalogue.ts`), the words the site uses for each tier and each component (`tiers.ts`,
`blurbs.ts`), and the sections of a component's page.

## The static site

`pnpm site` (`scripts/site.mjs`) builds the app, serves `dist/`, and opens every page in Chromium,
starting at `/` and following each link to a page of the site. It saves what each page rendered
as `dist/<route>.html`, so a visitor and a search engine receive the page's words before any
script runs. It also writes `404.html`, `og.png` (the picture a shared link shows) and
`robots.txt`. The themes' stylesheet, which the engine computes when the app starts, is written
once as a hashed file that every page links.

The step fails when a page logs an error, when a page asks for a file the build lacks, when a
page links to an address of the site that has no page, or when two pages have one title. A link inside a state that a component's
page draws live is not followed: it is the fixture's sample content, and the page marks the box
it is drawn in (`data-specimen`). The step also refuses a `dist/` it has already written, because
the application's own document is gone from it: run it without `--no-build`.

`dist/` is then a folder of plain files for a static host. The host must do three things: serve
the site from the root of its address, serve `<route>.html` for `/<route>`, and serve `404.html`
for an address with no file. GitHub Pages, Cloudflare Pages and Netlify do all three as they
come. A server that maps an address to a file only by its exact name, such as nginx or an object
store, needs a rule for the second: in nginx, `try_files $uri $uri.html =404`.

The step also builds each demo application into `dist/demos/<app>/` (`--no-demos` leaves them
out). `pnpm site --dev-demos` builds only the demos, into `node_modules/.demos/`, which the development
server serves at the same addresses, so `pnpm dev:docs` runs them too; without that folder the
development server shows their pictures. The landing page shows the chosen demo running in a frame over its picture
(`src/harness/DemoFrame.tsx`) and links to it. A demo is an application with its own router, so
only its `index.html` exists as a file. A reader who moves about inside a demo stays on that
document. A reader who reloads on an address inside a demo, or opens such an address from a
link, gets the site's `404.html` unless the host serves `/demos/<app>/index.html` for every
address under `/demos/<app>/`: in nginx, a `location /demos/<app>/` block with
`try_files $uri /demos/<app>/index.html`. The landing page links only to each demo's root.

Set `VITE_SITE_URL` to the site's public address when building: the canonical links, the absolute
address of the sharing picture, the structured data and `sitemap.xml` are written only when it is
set, and the links in the files for agents are then written in full.

A guide's markdown file holds the same words as the guide's page, and a search engine may list
the file beside the page. The page names the file as its alternate, and a file cannot name its
page. A host that sets response headers can send `X-Robots-Tag: noindex` for `/guides/*.md`,
which keeps the files out of a search engine's results and leaves them open to any reader.

## What it reads and writes

It reads:

- `registry/registry.json`: every fact about the members, tokens, systems and rules
  (`src/registry.ts`).
- `design/systems/*.json`, `design/palettes/*.json` and `design/defaults.json`: the pairing
  catalogue, discovered by glob in `src/themes.ts`.
- `registry/system-card.md`: the system card among the files for agents, below.
- `docs/*.md`: the guides, and each guide's markdown file among the files for agents.

It writes nothing to the repository, and there are no save endpoints here. Studio writes a project
to a folder or a file the person picks, through the browser ([studio-internals.md](../../docs/studio-internals.md)).

## Files for agents

The site serves these plain-text files, in the [llms.txt](https://llmstxt.org) convention, so an
agent finds the contract in one fetch and reads a guide without the page around it:

| Path | What it is |
| --- | --- |
| `/llms.txt` | What the system is, links to the full text and the system card, the MCP server and `init` commands, each guide's markdown file, the rules on application code and the exception ladder |
| `/llms-full.txt` | The system card, then the rules guide as `/guides/rules.md` serves it |
| `/system-card.md` | `registry/system-card.md` as the registry generator wrote it |
| `/guides/<slug>.md` | `docs/<slug>.md` with its links rewritten: another guide by its markdown file, any other file of the repository on GitHub. The guide's page names it in a `<link rel="alternate" type="text/markdown">` |

`src/llms.ts` builds them, and a plugin in `vite.config.ts` serves them. The dev server builds each
one when it is requested, and the build writes them into `dist/`. They are never written to the
source tree, so they cannot go stale.

## Red rules and the harness exemption

The red rules (the ESLint and Stylelint rules that fail `pnpm lint`) treat this app as
application code: no stylesheets, no `style` or `className`, no raw interactive elements.
`src/harness/` is the one declared exemption, through the `HARNESS` glob in the root
`eslint.config.ts`, which exempts `apps/*/src/harness/**`. It holds what no member draws: the site's
mark, the framed stage a nested pairing renders in, the route announcer, and the swatches, the type ramp and the scales
on the tokens page. Each has its own CSS module, takes its colours, spacing and type from `--pm-*` tokens, and sets `--pm-*`
custom properties from a `style` prop where it needs a value per instance. Everything else here
uses only the vocabulary. [docs/rules.md](../../docs/rules.md) has the rules.

## Tests

`src/**/*.test.{ts,tsx}` run in the `logic` Vitest project: `pnpm exec vitest run apps/docs`.
`src/llms.test.ts` checks the files for agents against the generated registry and the guides'
catalogue. `src/page-head.test.ts` states each kind of page's title and structured data.
`src/guides.test.ts` checks that every file in `docs/` is a guide and that each guide's links
resolve. `src/reference/facts.test.ts` and `src/reference/install.test.ts` check the names,
commands and files the install page states against their sources.

The full reference for the site and the rest of the tooling is
[docs/tooling.md](../../docs/tooling.md).
