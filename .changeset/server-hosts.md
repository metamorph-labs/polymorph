---
'@polymorph/tools': patch
'@polymorph/cli': patch
---

`polymorph init` reads the project it writes into. Inside an Astro, Next.js, Nuxt, SolidStart,
Angular SSR or SvelteKit project it writes that project's framework when `--framework` is not
given (on Astro, the first integration it finds), and refuses `--framework elements` with the
package to use instead: such a host renders that framework's members on the server, and an
element renders only once `polymorph.js` has loaded. `--force` writes the page with no build all
the same, with a warning that points at `polymorph prerender`. The setup skill and the AGENTS.md
block say which package each host uses and what shows before script runs, and the consumer guide
has an Astro section: the server build bundles the `@polymorph` packages, so a member with no
client directive brings its stylesheet.
