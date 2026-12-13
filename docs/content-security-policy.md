# Content Security Policy

A page built with polymorph runs under a Content Security Policy that allows no inline script and
no inline style. Three things on the page need the policy's attention: the pre-paint script, which
is inline at the top of `<head>`; the theme's stylesheets; and the `data:` images of a system's
texture. This guide lists what each directive needs, the three ways to allow the pre-paint script
and the theme, a complete policy for a Vite app and for a page with no build, and what a strict
policy still refuses.

`packages/engine/csp.test.ts` holds the Vite policies below to a real browser: it builds a page
with the theme plugin both ways, serves it with the policy as a header, and finds that the theme,
a pairing loaded later and the pre-paint script apply with no violation reported. It runs on
Chromium in `pnpm gate`, and on Firefox and WebKit with `PM_BROWSER_MATRIX=1`.

## What each directive needs

| Directive | What polymorph puts under it | What allows it |
| --- | --- | --- |
| `script-src` | the pre-paint script, inline in `<head>`, or `prepaint.js` on a page with no build; the application's module scripts | a nonce, or the script's hash for the inline script; `'self'` for a file |
| `style-src` | the theme's stylesheets, as files; a `<style>` only where the runtime installs a sheet itself (`installThemeCSS`, `appendThemeCSS`) and in Vite's dev server | `'self'` for a file, a nonce for a `<style>` |
| `style-src-attr` | nothing in React, Vue and Svelte; the exceptions are under [What a strict policy refuses](#what-a-strict-policy-refuses) | `'none'` |
| `img-src` | the texture of a system whose `ornament` is `grain` or `grid`, a `data:` SVG image in `--pm-texture-page` | `data:` |
| `font-src` | the web fonts a system names, which the application loads; Vite writes a font file under 4 kB into the CSS as a `data:` URL (its `build.assetsInlineLimit`), and the Cyrillic Extended files of JetBrains Mono and Plus Jakarta Sans are under it | `'self' data:`, or `'self'` with `assetsInlineLimit` keeping fonts as files |

`style-src-attr` governs the `style` attribute: markup that carries `style="…"`, and a script that
calls `setAttribute('style', …)`. It does not govern a style a script sets through the CSSOM
(`element.style.width = …`, `style.setProperty(…)`, `style.cssText = …`), and every member, the
motion engine and the conventions set their styles that way. The motion engine animates with the
Web Animations API, which no directive governs. A browser that does not know `style-src-attr` reads
`style-src` in its place.

## The pre-paint script

The pre-paint script applies the reader's stored system, palette and mode before the first paint
([theming.md](theming.md#switching)), so it runs before any stylesheet, inline or as a classic
script in `<head>`. A policy allows it in one of three ways.

**A nonce.** A server that writes each response can send a fresh nonce in the policy and on the
script. With Vite, set `html.cspNonce` to a placeholder. Vite then writes `nonce="…"` on every
`<script>`, `<style>` and stylesheet `<link>` in `index.html`, the theme plugin's pre-paint script
included, and adds `<meta property="csp-nonce" nonce="…">`. The server replaces the placeholder
with the request's nonce in the page and in the header. Vite's client, Vite's preload helper and
polymorph's runtime read the nonce from that meta when they add a `<style>` or a `<link>`. A server
that renders the page itself writes the request's nonce on the pre-paint `<script>` it inlines.

**A hash.** A host that sends one header for every request, such as a static host's headers file,
cannot send a nonce, so the policy lists the script's hash. The hash is computed from the same
options that build the script, never copied by hand, because the script changes with a system's
`defaultMode`, a `storage` name and a release:

- `prepaintHash(options, root)` from `@polymorph/engine/vite` returns the hash source of the
  script the theme plugin inlines for the same plugin options, `'sha256-…'` with its quotes.
- `prepaintScriptHash(options)` from `@polymorph/engine/runtime` returns the hash source of the
  script `prepaintScript(options)` builds, and `prepaintScriptHash()` that of `PREPAINT_SCRIPT`.
- An application that vendors the members (`polymorph add`, `polymorph init`) reads
  `PREPAINT_HASH` from the same generated module as `PREPAINT_SCRIPT`
  (`src/polymorph/themes/prepaint`). `polymorph update` rewrites both together.

**A file.** A page with no build loads `prepaint.js` with `<script src>`, which `'self'` allows.
A classic script in `<head>` blocks parsing as an inline one does, so it still runs before the
first paint, at the cost of one request.

## The theme's stylesheets

The **stylesheet-file route** needs no nonce and no inline style: every sheet is a file the page
links, which `style-src 'self'` allows. The routes that produce files:

- **The Vite plugin's build.** The main stylesheet is extracted into a CSS file the page links,
  and each other pairing into a file Vite's preload helper links when `ensurePairing` loads it.
- **`polymorph add theme:<system>` and `polymorph init`.** The compiled sheets are files in the
  repository, which the application links or imports.
- **A page with no build.** `polymorph.css` and the theme sheet are files the page links.

Two places write a `<style>` instead, and each takes a nonce:

- **A theme admitted at run time.** `installThemeCSS(css, { nonce })` and
  `appendThemeCSS(css, pairId, { nonce })` write the nonce on the `<style>` they add. With no
  `nonce`, they take the one of `<meta property="csp-nonce">`, the element Vite writes for
  `html.cspNonce`. With neither, the `<style>` has none, and a policy without `'unsafe-inline'`
  for styles refuses it. A page under such a policy with no nonce admits its themes at build time.
- **Vite's dev server**, which serves every stylesheet as a `<style>`. With `html.cspNonce` set,
  its client writes the nonce on each.

## A Vite app

With a server that sends a nonce:

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { polymorphTheme } from '@polymorph/engine/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // A placeholder the server replaces with each response's nonce.
  html: { cspNonce: 'CSP_NONCE' },
  plugins: [
    react(),
    polymorphTheme({
      systems: ['design/system.json'],
      palettes: ['design/palette.json'],
    }),
  ],
})
```

The server replaces every `CSP_NONCE` in `index.html` with a fresh random value, base64, for each
response, and sends the same value in the header:

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{nonce}'; style-src 'self' 'nonce-{nonce}'; style-src-attr 'none'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'
```

On a static host, the theme plugin's options are kept in a module of their own, so the
configuration and the script that writes the header read the same ones:

```ts
// theme.config.ts
import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

export const theme: PolymorphThemeOptions = {
  systems: ['design/system.json'],
  palettes: ['design/palette.json'],
}
```

```ts
// scripts/headers.ts, run after `vite build`
import { writeFileSync } from 'node:fs'

import { prepaintHash } from '@polymorph/engine/vite'

import { theme } from '../theme.config'

const policy = [
  "default-src 'self'",
  `script-src 'self' ${prepaintHash(theme)}`,
  "style-src 'self'",
  "style-src-attr 'none'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ')
writeFileSync('dist/_headers', `/*\n  Content-Security-Policy: ${policy}\n`)
```

`prepaintHash` reads the documents' paths from the working directory, the Vite root of a project
whose configuration is at its root; its second argument names another root.

## A page with no build

The page loads the pre-paint script as a file:

```html
<!doctype html>
<html lang="en" data-system="plain" data-palette="neutral">
  <head>
    <script src="polymorph/prepaint.js"></script>
    <link rel="stylesheet" href="polymorph/polymorph.css" />
    <link rel="stylesheet" href="polymorph/theme.css" />
    <script type="module" src="polymorph/polymorph.js"></script>
  </head>
  <body>
    …
  </body>
</html>
```

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'
```

A page that keeps the pre-paint script inline, as `polymorph init` writes it, lists its hash in
`script-src`: the SHA-256 of the text between the tags, as the page holds it, in base64. A font the
page loads from another origin adds that origin to `style-src` for its stylesheet and to
`font-src` for its files. The page `polymorph init` writes links its system's fonts from
jsDelivr, so its policy adds `https://cdn.jsdelivr.net` to both, or the page serves the font
files itself.

## What a strict policy refuses

- **A page rendered on a server.** A member a server renders writes each inline style into the
  HTML as a `style` attribute, and `style-src-attr 'none'` refuses every one. Hydration adopts the
  server's elements as they are, so the styles stay missing. Such a page allows
  `style-src-attr 'unsafe-inline'`, which lets attributes in and still refuses a `<style>` without
  a nonce.
- **Angular.** Each Angular member's host is `display: contents`, a static host style, and Angular
  writes a static host style with `setAttribute('style', …)`. `style-src-attr 'none'` refuses it,
  and the host, a custom element, then lays out as an inline box around the element the member
  draws. An Angular application allows `style-src-attr 'unsafe-inline'`. Angular's own nonce
  (`ngCspNonce`) covers the `<style>` elements it adds, not attributes.
- **Solid and the elements on Firefox.** Solid's compiler writes a style whose values are all fixed
  into the member's HTML template, which the browser parses from a string. Firefox refuses that
  style under `style-src-attr 'none'`; Chromium reports a violation and applies it; WebKit applies
  it. The open panels of Combobox, MultiSelect and TreeSelect carry one: the width of the trigger
  as the panel's least width. On Firefox under this policy, a panel can be narrower than its
  trigger. Tree and TreeSelect carry another, a row's level of 0, which the recipe also sets, so
  it changes nothing.

Mounting every states fixture with `style-src-attr` reporting finds the same: React, Vue and Svelte
report nothing, Solid and the elements report the two styles above, and Angular reports every host.
